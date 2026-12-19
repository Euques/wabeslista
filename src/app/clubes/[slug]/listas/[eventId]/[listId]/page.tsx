'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc, collection, getDocs, where, increment, onSnapshot, orderBy, query, serverTimestamp, writeBatch } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2, CheckCircle2, AlertCircle, Plus, X, Lock, Share2, Timer, Cake, Check, Crown, Gift, Send, ShieldCheck, UserRound, QrCode, Ticket, UserPlus, ChevronDown } from 'lucide-react';
import { isHostessAccount } from '@/lib/staff';
import type { Event, GuestList } from '@/types';
import { useClubBySlug } from '@/hooks/use-club-by-slug';
import { useAccount } from '@/lib/roles';
import { formatCountdown, getBirthdayPath, getClubPagePath, getGuestQrPath, getListClosesAt, isListOpen, publicNameId, useNow } from '@/lib/guest-list';
import { currentPromoterCode } from '@/lib/promoter';
import { usePromoterCard } from '@/hooks/use-promoter-card';
import { ExpandableFlyer } from '@/components/club/expandable-flyer';
import { cn, getSafeDate, formatInBRT, getClubUrl, bdayLabel, isEventOver } from '@/lib/utils';
import { EventDateLine } from '@/components/club/event-date-line';
import { Header } from '@/components/header';
import { BackToClubCard } from '@/components/club/back-to-club-card';
import { DashedDivider, MenuButton, SectionTitle } from '@/components/club/menu-button';
import { useToast } from '@/hooks/use-toast';
import { ClubFooter } from '@/components/club/club-footer';
import { EndedNotice, SignupInvite } from '@/components/club/ended-event';
import { EventList } from '@/components/club/event-section';
import { useClubEvents } from '@/hooks/use-club-events';
import { notifyServer } from '@/lib/notify-client';

// Um lote do Firestore aceita até 500 gravações; separamos envios grandes em vários lotes.
// Cada nome pode gerar 2 gravações (nome + cópia para a aniversariante): lote abaixo do limite de 500
const NAMES_PER_BATCH = 200;

interface SubmittedGuest {
    id: string;
    name: string;
}

function storageKey(eventId: string, listId: string) {
    return `vip-list:${eventId}:${listId}`;
}

function normalizeName(name: string) {
    return name.replace(/\s+/g, ' ').trim().toUpperCase();
}

export default function PublicGuestListPage() {
    const { slug, eventId, listId } = useParams();
    const firestore = useFirestore();
    const { toast } = useToast();

    const [names, setNames] = useState<string[]>(['']);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState<SubmittedGuest[]>([]);

    // Logado (qualquer conta pessoal): o nome dele entra com um toque, ligado à conta; os outros nomes
    // entram sem conta. Todos os ingressos vão para "Minhas listas".
    const { user, role, account, isLoading: isAccountLoading } = useAccount();
    // Accordion "Colocar outros nomes" (logado): começa fechado
    const [friendsOpen, setFriendsOpen] = useState(false);
    // Foto da conta guardada no aparelho: os nomes enviados já aparecem com a foto antes de a conta carregar
    const [savedPhoto, setSavedPhoto] = useState<string | null>(null);
    useEffect(() => {
        try {
            if (account?.photo) { localStorage.setItem('club-account-photo', account.photo); setSavedPhoto(account.photo); }
            else if (!isAccountLoading && !user) { localStorage.removeItem('club-account-photo'); setSavedPhoto(null); }
            else setSavedPhoto(localStorage.getItem('club-account-photo'));
        } catch { /* sem localStorage */ }
    }, [account?.photo, user, isAccountLoading]);
    const clientUid = user && role && role !== 'staff' && !isHostessAccount(user.email) ? user.uid : null;
    // Nome do próprio cliente (nome e sobrenome da conta); sem nome na conta, ele digita
    const accountName = normalizeName(account?.name || user?.displayName || '');
    const [selfName, setSelfName] = useState('');
    useEffect(() => { if (accountName) setSelfName(accountName); }, [accountName]);
    // Nome dele que já está nesta lista (ligado à conta)
    const [selfGuestId, setSelfGuestId] = useState<string | null>(null);
    // Quem adiciona os amigos: o apelido ou o primeiro nome ("MARIA SILVA" → "Maria")
    const adderFirst = accountName.split(' ')[0] || '';
    const adderName = (account?.nickname?.trim() || (adderFirst ? adderFirst.charAt(0) + adderFirst.slice(1).toLowerCase() : '')).slice(0, 40);

    // Clube pelo slug (ou domínio personalizado) para obter o UID real
    const { club, isLoading: isLoadingProfile } = useClubBySlug(slug);
    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);

    // Quem criou a lista de aniversário neste aparelho vê a caixa "compartilhe seu link"
    const [isBirthdayOwner, setIsBirthdayOwner] = useState(false);

    // Nomes já enviados deste aparelho (para mostrar os QR codes de novo)
    useEffect(() => {
        if (!eventId || !listId) return;
        try {
            setIsBirthdayOwner(localStorage.getItem(`birthday-owner:${listId}`) === '1');
        } catch {}
        try {
            const saved = localStorage.getItem(storageKey(eventId as string, listId as string));
            if (saved) {
                const parsed = JSON.parse(saved) as SubmittedGuest[];
                if (Array.isArray(parsed) && parsed.length > 0) {
                    setSubmitted(parsed);
                }
            }
        } catch {}
    }, [eventId, listId]);

    const eventRef = useMemoFirebase(() => {
        if (!club?.id || !firestore || !eventId) return null;
        return doc(firestore, 'nightclubProfiles', club.id, 'agenda', eventId as string);
    }, [club?.id, firestore, eventId]);

    const { data: event, isLoading: isEventLoading } = useDoc<Event>(eventRef);

    const listRef = useMemoFirebase(() => {
        if (!club?.id || !firestore || !eventId || !listId) return null;
        return doc(firestore, 'nightclubProfiles', club.id, 'agenda', eventId as string, 'guestLists', listId as string);
    }, [club?.id, firestore, eventId, listId]);

    const { data: list, isLoading: isListLoading } = useDoc<GuestList>(listRef);


    // Veio pelo link de um promoter: nos nomes enviados, a foto dele e "Adicionado por"

    const [promoterCode, setPromoterCode] = useState<string | null>(null);

    useEffect(() => setPromoterCode(currentPromoterCode()), []);

    const promoterCard = usePromoterCard(firestore, club?.id, promoterCode);

    // Aniversariante (no aparelho que criou a lista): todos os convidados com o check-in em tempo real.
    // Vem da cópia pública (só nome e check-in), sem o ID que vai no QR code.
    const [allGuests, setAllGuests] = useState<{ id: string; name: string; checkedIn: boolean }[] | null>(null);
    // Lista criada com login: a conta do aniversariante é a dona em qualquer aparelho
    const isOwnerAccount = !!user && !!list?.ownerUid && list.ownerUid === user.uid;
    const showAllGuests = (isBirthdayOwner || isOwnerAccount) && list?.type === 'birthday';

    // Logado: os nomes desta lista que estão na conta (QR codes em qualquer aparelho)
    useEffect(() => {
        if (!firestore || !user || !listId || role === 'staff') return;
        getDocs(query(collection(firestore, 'accounts', user.uid, 'tickets'), where('listId', '==', listId as string)))
            .then(snap => {
                if (snap.empty) return;
                setSubmitted(prev => {
                    const known = new Set(prev.map(g => g.id));
                    const extra = snap.docs.map(d => d.data() as { guestId: string; name: string }).filter(t => !known.has(t.guestId)).map(t => ({ id: t.guestId, name: t.name }));
                    return extra.length ? [...prev, ...extra] : prev;
                });
            })
            .catch(() => {});
    }, [firestore, user, listId, role]);
    useEffect(() => {
        if (!listRef || !showAllGuests) return;
        return onSnapshot(
            query(collection(listRef, 'guestNames'), orderBy('createdAt', 'asc')),
            snap => setAllGuests(snap.docs.map(d => ({
                id: d.id,
                name: String(d.data().name ?? ''),
                checkedIn: d.data().checkedIn === true,
            }))),
            () => setAllGuests([]),
        );
    }, [listRef, showAllGuests]);

    // IDs públicos dos nomes deste aparelho, para não repetir na lista completa
    const [ownPublicIds, setOwnPublicIds] = useState<Set<string>>(new Set());
    useEffect(() => {
        if (!showAllGuests || submitted.length === 0) { setOwnPublicIds(new Set()); return; }
        let cancelled = false;
        Promise.all(submitted.map(g => publicNameId(g.id))).then(ids => { if (!cancelled) setOwnPublicIds(new Set(ids)); });
        return () => { cancelled = true; };
    }, [showAllGuests, submitted]);

    // Acompanha a entrada (check-in) de cada nome enviado deste aparelho
    const [checkedInIds, setCheckedInIds] = useState<Set<string>>(new Set());
    const submittedKey = submitted.map(g => g.id).join(',');
    useEffect(() => {
        if (!listRef || !submittedKey) return;
        const unsubs = submittedKey.split(',').map(id =>
            onSnapshot(
                doc(listRef, 'guests', id),
                snap => {
                    if (snap.exists() && clientUid && snap.data()?.uid === clientUid) setSelfGuestId(id);
                    setCheckedInIds(prev => {
                        const next = new Set(prev);
                        if (snap.exists() && snap.data()?.checkedIn) next.add(id); else next.delete(id);
                        return next;
                    });
                },
                () => {},
            ),
        );
        return () => unsubs.forEach(u => u());
    }, [listRef, submittedKey, clientUid]);

    const guestCount = list?.guestCount || 0;
    const maxGuests = list?.maxGuests ?? null;
    const spotsLeft = maxGuests != null ? Math.max(0, maxGuests - guestCount) : null;
    const isFull = spotsLeft !== null && spotsLeft <= 0;
    const now = useNow(1000);
    const closesAt = list ? getListClosesAt(list) : null;
    const isClosed = !!list && !isListOpen(list, now);
    // Festa que já terminou: a página vira aviso + próximas festas da casa (o link antigo continua útil)
    const ended = !!event && isEventOver(event, new Date(now));
    const upcoming = useClubEvents(ended ? club?.id : null);
    // Sem limite na lista = campos ilimitados; com limite = até as vagas restantes.
    const maxFields = spotsLeft ?? Infinity;

    const validNames = names.map(normalizeName).filter(n => n.length >= 2);

    const updateName = (index: number, value: string) => {
        setNames(prev => prev.map((n, i) => (i === index ? value : n)));
    };

    const addField = () => {
        if (names.length >= maxFields) return;
        setNames(prev => [...prev, '']);
    };

    const removeField = (index: number) => {
        setNames(prev => (prev.length <= 1 ? [''] : prev.filter((_, i) => i !== index)));
    };

    const shareQrLink = async (guest: SubmittedGuest, qrPath: string) => {
        const url = `${window.location.origin}${qrPath}`;
        try {
            if (navigator.share) {
                await navigator.share({ title: `QR code · ${guest.name}`, text: `Seu QR code para ${event?.title ?? 'o evento'}:`, url });
                return;
            }
        } catch {
            // compartilhamento cancelado: tenta copiar
        }
        try {
            await navigator.clipboard.writeText(url);
            toast({ title: 'Link copiado!', description: `Envie para ${guest.name}.` });
        } catch {}
    };

    const shareListLink = async () => {
        const url = window.location.href.split('?')[0];
        const bdName = list?.birthday?.name ?? '';
        const isMine = isBirthdayOwner || isOwnerAccount;
        try {
            if (navigator.share) {
                await navigator.share({
                    title: bdayLabel(bdName),
                    text: isMine
                        ? `Coloque seu nome na lista do meu aniversário em ${event?.title ?? 'o evento'}!`
                        : `Coloque seu nome na lista do aniversário de ${bdName} em ${event?.title ?? 'o evento'}!`,
                    url,
                });
                return;
            }
        } catch {
            // cancelado: tenta copiar
        }
        try {
            await navigator.clipboard.writeText(url);
            toast({ title: 'Link copiado!', description: 'Mande para os seus amigos.' });
        } catch {}
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        submitNames(validNames, false);
    };

    // Logado: o próprio nome com um toque (fica ligado à conta)
    const handleSelf = () => {
        const name = normalizeName(selfName);
        if (name.length < 2 || !name.includes(' ')) {
            toast({ variant: 'destructive', title: 'Coloque nome e sobrenome' });
            return;
        }
        submitNames([name], true);
    };

    const submitNames = async (input: string[], linkSelf: boolean) => {
        if (!firestore || !club?.id || !eventId || !listId || !listRef) return;

        // Remove nomes repetidos dentro do mesmo envio
        const uniqueNames = Array.from(new Set(input));
        if (uniqueNames.length === 0) return;

        if (spotsLeft !== null && uniqueNames.length > spotsLeft) {
            toast({ variant: 'destructive', title: 'Lista quase cheia', description: `Só restam ${spotsLeft} vaga(s) nesta lista.` });
            return;
        }

        setIsSubmitting(true);
        try {
            const guestsColRef = collection(listRef, 'guests');
            const submissionId = doc(guestsColRef).id;
            const created: SubmittedGuest[] = [];
            // Veio pelo link de um promoter: os nomes contam para ele
            let promoterId = currentPromoterCode();
            // Só o nome do próprio cliente fica ligado à conta; os outros entram sem conta
            let linkUid = linkSelf ? clientUid : null;

            // Cada lote grava os nomes + aumenta o contador da lista (as regras exigem os dois juntos).
            for (let i = 0; i < uniqueNames.length; i += NAMES_PER_BATCH) {
                const chunk = uniqueNames.slice(i, i + NAMES_PER_BATCH);
                const batch = writeBatch(firestore);
                const chunkCreated: SubmittedGuest[] = [];
                const chunkNames: { ref: ReturnType<typeof doc>; name: string }[] = [];
                for (const name of chunk) {
                    const guestRef = doc(guestsColRef);
                    chunkNames.push({ ref: guestRef, name });
                    batch.set(guestRef, {
                        name,
                        createdAt: serverTimestamp(),
                        checkedIn: false,
                        submissionId,
                        ...(promoterId ? { promoterId } : {}),
                        ...(linkUid && i === 0 && name === chunk[0] ? { uid: linkUid, ...(account?.photo ? { photo: account.photo } : {}) } : {}),
                        // Amigos colocados por um cliente logado: quem adicionou (aparece no ingresso deles)
                        ...(clientUid && !(linkUid && i === 0 && name === chunk[0]) ? {
                            addedByUid: clientUid,
                            ...(adderName ? { addedByName: adderName } : {}),
                            ...(account?.photo ? { addedByPhoto: account.photo } : {}),
                        } : {}),
                    });
                    // Lista de aniversário: cópia só com o nome, que a aniversariante acompanha
                    if (list?.type === 'birthday') {
                        batch.set(doc(listRef, 'guestNames', await publicNameId(guestRef.id)), {
                            name,
                            createdAt: serverTimestamp(),
                        });
                    }
                    chunkCreated.push({ id: guestRef.id, name });
                }
                batch.update(listRef, { guestCount: increment(chunk.length) });
                try {
                    await batch.commit();
                } catch (err) {
                    // Código de promoter inválido/desativado (ou regras antigas sem a conta): envia os nomes sem eles
                    if ((!promoterId && !linkUid) || (err as { code?: string })?.code !== 'permission-denied') throw err;
                    promoterId = null;
                    linkUid = null;
                    const retry = writeBatch(firestore);
                    for (const { ref, name } of chunkNames) {
                        retry.set(ref, { name, createdAt: serverTimestamp(), checkedIn: false, submissionId });
                        if (list?.type === 'birthday') {
                            retry.set(doc(listRef, 'guestNames', await publicNameId(ref.id)), { name, createdAt: serverTimestamp() });
                        }
                    }
                    retry.update(listRef, { guestCount: increment(chunk.length) });
                    await retry.commit();
                }
                created.push(...chunkCreated);
            }

            // Minhas listas: um ingresso por nome na conta do cliente (se falhar, os nomes já estão na lista)
            if (clientUid && created.length) {
                const tickets = writeBatch(firestore);
                for (const g of created) {
                    tickets.set(doc(firestore, 'accounts', clientUid, 'tickets', g.id), {
                        clubId: club.id,
                        clubSlug: club.slug,
                        clubName: club.name,
                        eventId: eventId as string,
                        eventTitle: event?.title || '',
                        eventDate: event?.date ?? null,
                        listId: listId as string,
                        listTitle: list?.title || '',
                        guestId: g.id,
                        name: g.name,
                        createdAt: serverTimestamp(),
                    });
                }
                await tickets.commit().catch(err => console.warn('Ingressos não salvos na conta:', err));
            }

            // Aniversariante (cada leva de nomes) e equipe da casa (agrupado): o servidor confere e avisa
            if (created.length) notifyServer({ type: 'convidados', clubId: club.id, eventId: eventId as string, listId: listId as string, guestIds: created.map(g => g.id) });
            if (linkSelf && linkUid && created[0]) setSelfGuestId(created[0].id);
            const all = [...submitted, ...created];
            setSubmitted(all);
            try {
                localStorage.setItem(storageKey(eventId as string, listId as string), JSON.stringify(all));
            } catch {}
            if (!linkSelf) setNames(['']);
            toast({ title: linkSelf ? 'Seu nome está na lista!' : uniqueNames.length > 1 ? 'Nomes enviados!' : 'Nome enviado!', description: 'Apresente o QR code na portaria.' });
        } catch (err) {
            console.error('Erro ao enviar nomes:', err);
            const code = (err as { code?: string })?.code;
            toast({
                variant: 'destructive',
                title: 'Não foi possível enviar',
                description: code === 'permission-denied'
                    ? 'A lista foi encerrada, atingiu o limite ou não está aceitando nomes agora.'
                    : `Verifique sua conexão e tente novamente.${code ? ` (código: ${code})` : ''}`,
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isLoadingProfile || isEventLoading || isListLoading) {
        return (
            <div className="flex flex-col min-h-screen bg-black items-center justify-center">
                <Loader2 className="w-10 h-10 animate-spin text-primary" />
            </div>
        );
    }

    if (!club || !event || !list) {
        return (
            <div className="flex flex-col min-h-screen bg-black items-center justify-center p-6 text-center space-y-6">
                <AlertCircle className="w-16 h-16 text-red-500" />
                <h1 className="text-2xl font-black uppercase tracking-tighter text-white">Lista não encontrada</h1>
                <p className="text-zinc-500 text-sm">Este link pode estar expirado ou incorreto.</p>
                <Button variant="outline" onClick={() => window.location.href = '/'}>Voltar para o Início</Button>
            </div>
        );
    }

    const eventDate = getSafeDate(event.date);

    if (ended) {
        return (
            <div className="flex flex-col min-h-screen bg-black text-white font-sans">
                <Header
                    title={club.name.toUpperCase()} titleImage={club.headerLogoUrl}
                    backUrl={getClubUrl({ slug: club.slug, customDomain: club.customDomain }, hostname)}
                    clubSlug={club.slug}
                    clubCustomDomain={club.customDomain}
                />
                <main className="flex-1 flex justify-center px-4 pb-4">
                    <div className="w-full max-w-md space-y-5 animate-in fade-in duration-500">
                        <BackToClubCard club={club} hostname={hostname} />
                        {/* Flyer baixo (lembrança da festa) com a lista, a data e o título */}
                        <div className="relative aspect-[2/1] w-full overflow-hidden rounded-[2rem] bg-card">
                            {(event.flyerUrl || club.coverPhotoUrl) && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={event.flyerUrl || club.coverPhotoUrl || ''} alt={event.title} className="absolute inset-0 h-full w-full object-cover object-top opacity-60 grayscale" />
                            )}
                            <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black via-black/70 to-transparent" />
                            <div className="absolute inset-x-0 bottom-0 p-5">
                                <p className="truncate text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-300">
                                    {list.type === 'birthday' && list.birthday?.name ? `Bday ${list.birthday.name}` : list.title}
                                </p>
                                {eventDate && <EventDateLine date={eventDate} className="text-xs text-zinc-300" />}
                                <h1 className="mt-1 truncate text-2xl font-black uppercase leading-none tracking-tighter">{event.title}</h1>
                            </div>
                        </div>
                        <EndedNotice clubName={club.name} upcomingCount={upcoming.events.length} loading={upcoming.isLoading} />
                        {upcoming.events.length > 0 && (
                            <section className="space-y-3 pt-2">
                                <h2 className="px-1 text-lg font-black uppercase leading-none tracking-[0.04em]">Próximos eventos</h2>
                                <EventList events={upcoming.events.slice(0, 3)} hostname={hostname} clubSlug={club.slug} clubId={club.id} clubCustomDomain={club.customDomain} clubAddress={club.address || ''} />
                            </section>
                        )}
                        <SignupInvite clubSlug={club.slug} hostname={hostname} />
                    </div>
                </main>
                <ClubFooter club={club} className="mt-4" />
            </div>
        );
    }

    const canSubmit = !isClosed && !isFull;
    const birthday = list.type === 'birthday' ? list.birthday : null;
    const showBirthdayCta = event.birthdaysEnabled !== false && !(birthday && (isBirthdayOwner || isOwnerAccount));

    return (
        <div className="flex flex-col min-h-screen bg-black text-white font-sans">
            <Header
                title={club.name.toUpperCase()} titleImage={club.headerLogoUrl}
                backUrl={getClubUrl({ slug: club.slug, customDomain: club.customDomain }, hostname)}
                clubSlug={club.slug}
                clubCustomDomain={club.customDomain}
            />

            <main className="flex-1 flex justify-center px-4 pb-4">
                <div className="w-full max-w-md space-y-6 animate-in fade-in duration-500">
                    <BackToClubCard club={club} hostname={hostname} />

                    {/* Evento */}
                    <div className="space-y-1 pt-2 text-center">
                        <h1 className="text-2xl font-semibold uppercase tracking-[0.06em]">{event.title}</h1>
                        {eventDate && <EventDateLine date={eventDate} />}
                    </div>

                    {(event.flyerUrl || club.coverPhotoUrl) && (
                        <ExpandableFlyer src={event.flyerUrl || club.coverPhotoUrl || ''} alt={event.title} fade="black" />
                    )}

                    {/* Aniversariante / lista, regra e prazo: direto no fundo preto */}
                    <div className="space-y-6 px-5">
                        {/* Mesmo estilo para aniversário e demais listas: título, foto, nome e total de nomes */}
                        {(() => {
                            const photo = birthday ? birthday.photo : (list.photo || club.profilePictureUrl);
                            const name = birthday ? birthday.name : list.title;
                            return (
                                <div className="flex flex-col items-center gap-3 text-center">
                                    <p className="text-base font-semibold uppercase tracking-[0.12em] text-zinc-400">{birthday ? 'Bday' : 'Lista'}</p>
                                    {photo ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={photo} alt={name} className="h-32 w-32 rounded-full object-cover ring-4 ring-zinc-700" />
                                    ) : !birthday && (
                                        <div className="flex h-32 w-32 items-center justify-center rounded-full bg-card ring-4 ring-zinc-700">
                                            <Crown className="h-12 w-12 text-zinc-300" strokeWidth={1.5} />
                                        </div>
                                    )}
                                    <p className="text-lg uppercase tracking-[0.06em]">{name}</p>
                                    <p className="text-[11px] uppercase tracking-[0.06em] text-zinc-500">
                                        {guestCount} {guestCount === 1 ? 'nome' : 'nomes'} na lista
                                    </p>
                                </div>
                            );
                        })()}

                        {!birthday && list.rules && (
                            <>
                                <DashedDivider />
                                <p className="flex items-start justify-center gap-2 text-center text-sm uppercase leading-relaxed tracking-[0.08em] text-zinc-200">
                                    <Gift className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.75} />
                                    <span className="whitespace-pre-wrap">{list.rules}</span>
                                </p>
                            </>
                        )}

                        {birthday && event.birthdayRules && (
                            <>
                                <DashedDivider />
                                <p className="flex items-start justify-center gap-2 text-center text-sm uppercase leading-relaxed tracking-[0.08em] text-zinc-200">
                                    <Gift className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.75} />
                                    <span className="whitespace-pre-wrap">{event.birthdayRules}</span>
                                </p>
                            </>
                        )}

                        {/* Prazo e vagas */}
                        {canSubmit && (closesAt || spotsLeft !== null) && (
                            <div className="flex flex-col items-center gap-1 text-center">
                                {closesAt && (
                                    <>
                                        <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.06em] text-zinc-500">
                                            <Timer className="h-3.5 w-3.5" strokeWidth={1.75} /> A lista encerra em
                                        </span>
                                        <span className="text-3xl font-semibold tabular-nums tracking-tight">{formatCountdown(closesAt.getTime() - now)}</span>
                                        <span className="text-[11px] uppercase tracking-[0.06em] text-zinc-500">
                                            {formatInBRT(closesAt, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    </>
                                )}
                                {spotsLeft !== null && (
                                    <span className="text-[11px] uppercase tracking-[0.06em] text-zinc-400">{spotsLeft} vaga(s) restante(s)</span>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Logado: o card dele, separado do formulário dos outros nomes */}
                    {canSubmit && clientUid && (
                    <section className="rounded-2xl bg-card p-5">
                        {(() => {
                            const needsName = !accountName.includes(' ');
                            const shownName = normalizeName(selfName) || 'Seu nome';
                            const selfQr = selfGuestId ? getGuestQrPath(club.slug, eventId as string, listId as string, selfGuestId, hostname) : null;
                            const selfIn = !!selfGuestId && checkedInIds.has(selfGuestId);
                            return (
                                <div className="space-y-3">
                                    <div className="flex items-center gap-3 rounded-full bg-black/40 py-2 pl-2 pr-4">
                                        {account?.photo ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={account.photo} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
                                        ) : (
                                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-zinc-300"><UserRound className="h-6 w-6" strokeWidth={1.75} /></span>
                                        )}
                                        <div className="min-w-0 flex-1">
                                            <p className="text-[10px] uppercase tracking-[0.08em] text-zinc-500">Você</p>
                                            <p className="truncate text-sm uppercase tracking-[0.08em]">{shownName}</p>
                                        </div>
                                        {selfGuestId && (
                                            <span className={`flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-[10px] font-bold uppercase tracking-[0.06em] ${selfIn ? 'bg-green-500 text-white' : 'bg-white/10 text-zinc-200'}`}>
                                                <Check className="h-3.5 w-3.5" strokeWidth={3} /> {selfIn ? 'Entrou' : 'Na lista'}
                                            </span>
                                        )}
                                    </div>
                                    {selfQr ? (
                                        <MenuButton label="Abrir meu QR code" icon={QrCode} href={selfQr} variant="outline" />
                                    ) : (
                                        <>
                                            {needsName && (
                                                <Input
                                                    placeholder="Seu nome e sobrenome"
                                                    value={selfName}
                                                    onChange={e => setSelfName(e.target.value)}
                                                    maxLength={80}
                                                    className="h-14 rounded-full px-6 text-base"
                                                />
                                            )}
                                            <MenuButton
                                                label="Colocar meu nome na lista"
                                                icon={isSubmitting ? Loader2 : Ticket}
                                                onClick={handleSelf}
                                                disabled={isSubmitting}
                                                variant="solid"
                                                className={cn(isSubmitting && '[&_svg]:animate-spin')}
                                            />
                                        </>
                                    )}
                                </div>
                            );
                        })()}
                    </section>
                    )}

                    {/* Caixa da lista: o fundo cinza começa no campo de inserir nome */}
                    <section className={cn('rounded-2xl bg-card p-5', !(canSubmit && clientUid) && 'space-y-6')}>
                        {/* Logado: "Colocar outros nomes" é um accordion, fechado de início */}
                        {canSubmit && clientUid && (
                            <button
                                type="button"
                                onClick={() => setFriendsOpen(o => !o)}
                                aria-expanded={friendsOpen}
                                className="flex w-full items-center gap-4 text-left"
                            >
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-zinc-600 text-white">
                                    <Plus className="h-5 w-5" strokeWidth={1.75} />
                                </span>
                                <span className="min-w-0 flex-1 space-y-1">
                                    <span className="block text-sm uppercase tracking-[0.08em]">Colocar outros nomes</span>
                                    <span className="block text-xs text-zinc-500">Seus amigos entram sem precisar de conta. Os QR codes ficam com você em Minhas listas.</span>
                                </span>
                                <ChevronDown className={cn('h-5 w-5 shrink-0 text-zinc-400 transition-transform duration-300', friendsOpen && 'rotate-180')} />
                            </button>
                        )}

                        {/* Formulário (logado: os nomes dos amigos, dentro do accordion) */}
                        {canSubmit && (
                            <div className={cn('grid transition-[grid-template-rows] duration-300 ease-out', !clientUid || friendsOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                            <div className="min-h-0 overflow-hidden">
                            <form onSubmit={handleSubmit} className={cn('space-y-3', clientUid && 'pt-6')}>
                                {names.map((value, index) => (
                                    <div key={index} className="relative">
                                        <Input
                                            placeholder={clientUid ? (index === 0 ? 'Nome e sobrenome do amigo' : `Amigo ${index + 1}`) : index === 0 ? 'Coloque nome e sobrenome' : `Nome ${index + 1}`}
                                            value={value}
                                            onChange={(e) => updateName(index, e.target.value)}
                                            maxLength={80}
                                            autoFocus={index > 0 && index === names.length - 1}
                                            className="h-14 rounded-full px-6 pr-12 text-base"
                                        />
                                        {names.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => removeField(index)}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-2 text-zinc-500 hover:bg-white/10 hover:text-white"
                                                aria-label="Remover nome"
                                            >
                                                <X className="h-4 w-4" />
                                            </button>
                                        )}
                                    </div>
                                ))}

                                {names.length < maxFields && (
                                    <button
                                        type="button"
                                        onClick={addField}
                                        className="flex w-full items-center justify-center gap-2 rounded-full py-2 text-[11px] uppercase tracking-[0.06em] text-zinc-400 transition hover:text-white"
                                    >
                                        <Plus className="h-4 w-4" /> Adicionar outro nome
                                    </button>
                                )}

                                {/* Sem nome: só a linha cinza (sem transparência). Com nome: botão branco. */}
                                <MenuButton
                                    type="submit"
                                    variant={validNames.length === 0 ? 'outline' : 'solid'}
                                    icon={isSubmitting ? Loader2 : Send}
                                    disabled={isSubmitting || validNames.length === 0}
                                    label={validNames.length > 1 ? `Enviar ${validNames.length} nomes` : 'Enviar nome pra lista'}
                                    className={cn(
                                        'opacity-100',
                                        validNames.length === 0 && 'border-zinc-600 text-zinc-500 [&_svg]:text-zinc-500',
                                        isSubmitting && '[&_svg]:animate-spin',
                                    )}
                                />


                            </form>
                            </div>
                            </div>
                        )}

                        {/* Encerrada / lotada */}
                        {!canSubmit && (
                            <div className="flex flex-col items-center gap-2 py-4 text-center">
                                <Lock className="h-8 w-8 text-zinc-500" strokeWidth={1.75} />
                                <p className="text-sm uppercase tracking-[0.06em]">{isClosed ? 'Lista encerrada' : 'Lista lotada'}</p>
                                <p className="text-xs text-zinc-500">
                                    {isClosed && list.isActive && closesAt
                                        ? `O prazo para colocar nomes terminou às ${formatInBRT(closesAt, { hour: '2-digit', minute: '2-digit' })} de ${formatInBRT(closesAt, { day: '2-digit', month: '2-digit' })}.`
                                        : 'Esta lista não está mais recebendo nomes.'}
                                </p>
                            </div>
                        )}
                    </section>

                    <p className="flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-[0.06em] text-zinc-600">
                        <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} /> Lista oficial do clube
                    </p>

                    {/* Nomes enviados deste aparelho (abaixo do card de inserir nomes) */}
                    {submitted.length > 0 && (
                        <section className="space-y-3">
                            {(() => {
                                // O nome da pessoa primeiro; os que ela colocou logo abaixo, com título próprio
                                const selfRows = submitted.filter(g => g.id === selfGuestId);
                                const otherRows = submitted.filter(g => g.id !== selfGuestId);
                                const renderRow = (g: typeof submitted[number]) => {
                                    const qrPath = getGuestQrPath(club.slug, eventId as string, listId as string, g.id, hostname);
                                    const checked = checkedInIds.has(g.id);
                                    // Nome ligado à conta: usa a foto do perfil
                                    // Só o nome da própria pessoa leva a foto dela; os amigos ficam com o ícone e "Adicionado por"
                                    const isSelf = g.id === selfGuestId;
                                    const ownPhoto = account?.photo || savedPhoto || undefined;
                                    const gPhoto = isSelf && (clientUid || (isAccountLoading && savedPhoto)) ? ownPhoto : undefined;
                                    const addedBy = clientUid ? (!isSelf && adderName ? adderName : '') : promoterCard?.name || '';
                                    return (
                                        <div key={g.id} className="flex items-center gap-3 rounded-full bg-card py-1.5 pl-1.5 pr-2">
                                            {/* Ícone da pessoa: fica verde quando a portaria faz o check-in */}
                                            <a
                                                href={qrPath}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${checked ? 'bg-green-500 text-white' : 'bg-zinc-800 text-zinc-300'} ${gPhoto && checked ? 'ring-2 ring-green-500' : ''}`}
                                                aria-label={`Abrir QR code de ${g.name}`}
                                            >
                                                {gPhoto ? (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img src={gPhoto} alt="" className="h-10 w-10 rounded-full object-cover" />
                                                ) : checked ? <Check className="h-5 w-5" strokeWidth={3} /> : <UserRound className="h-5 w-5" strokeWidth={1.75} />}
                                                {gPhoto && checked && <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-green-500 text-white"><Check className="h-3 w-3" strokeWidth={3} /></span>}
                                            </a>
                                            <a href={qrPath} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1">
                                                <p className="truncate text-sm uppercase tracking-[0.08em]">{g.name}</p>
                                                <p className={`text-[11px] uppercase tracking-[0.06em] ${checked ? 'text-green-400' : 'text-zinc-500'}`}>
                                                    {checked ? 'Check-in feito' : addedBy ? `Adicionado por ${addedBy}` : 'Abrir QR code'}
                                                </p>
                                            </a>
                                            <button
                                                type="button"
                                                onClick={() => shareQrLink(g, qrPath)}
                                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-300 transition hover:bg-white/10 active:scale-95"
                                                aria-label={`Enviar link do QR de ${g.name}`}
                                            >
                                                <Share2 className="h-4 w-4" strokeWidth={1.75} />
                                            </button>
                                        </div>
                                    );
                                };
                                const groupTitle = (text: string) => (
                                    <p className="flex items-center gap-2 px-1 text-sm uppercase tracking-[0.06em]">
                                        <CheckCircle2 className="h-5 w-5 shrink-0 text-green-500" strokeWidth={1.75} />
                                        {text}
                                    </p>
                                );
                                return (
                                    <>
                                        {selfRows.length > 0 && (
                                            <div className="space-y-2">
                                                {groupTitle('Seu nome está na lista')}
                                                {selfRows.map(renderRow)}
                                            </div>
                                        )}
                                        {otherRows.length > 0 && (
                                            <div className={cn('space-y-2', selfRows.length > 0 && 'pt-3')}>
                                                {groupTitle(selfRows.length > 0
                                                    ? 'Outros nomes na sua lista'
                                                    : otherRows.length > 1 ? 'Nomes confirmados' : 'Nome confirmado')}
                                                {otherRows.map(renderRow)}
                                            </div>
                                        )}
                                        <p className="px-1 pt-1 text-xs leading-relaxed text-zinc-400">
                                            {otherRows.length > 0
                                                ? 'Envie o ingresso para seus amigos apresentarem na portaria. Se preferir, também vale dizer na entrada o seu nome ou o nome deles.'
                                                : 'Apresente seu ingresso na portaria. Se preferir, também vale dizer seu nome na entrada.'}
                                        </p>
                                    </>
                                );
                            })()}
                        </section>
                    )}

                    {/* Visitante (veio pelo link de alguém): convite para criar a conta e cuidar das listas */}
                    {!user && club.slug && (
                        <section className="space-y-3 rounded-2xl border border-white/10 p-5 text-center">
                            <UserPlus className="mx-auto h-7 w-7 text-zinc-300" strokeWidth={1.75} />
                            <p className="text-sm uppercase tracking-[0.08em]">{submitted.length > 0 ? 'Guarde seus QR codes' : 'Tenha a sua conta'}</p>
                            <p className="text-xs leading-relaxed text-zinc-400">
                                Com a conta você coloca seu nome com um toque, acompanha suas listas e QR codes em qualquer celular e cria a lista do seu aniversário.
                            </p>
                            <MenuButton label="Criar conta ou entrar" icon={UserPlus} href={`${getClubPagePath(club.slug, '/conta', hostname)}?volta=${encodeURIComponent(typeof window !== 'undefined' ? window.location.pathname : '')}`} variant="solid" />
                        </section>
                    )}

                    {/* Aniversariante: todos os convidados e quem já entrou */}
                    {showAllGuests && allGuests && allGuests.length > 0 && (() => {
                        const others = allGuests.filter(g => !ownPublicIds.has(g.id));
                        const inCount = allGuests.filter(g => g.checkedIn).length;
                        return (
                            <section className="space-y-3">
                                <div className="flex flex-col items-center gap-1 text-center">
                                    <p className="text-sm uppercase tracking-[0.06em]">Seus convidados</p>
                                    <p className="text-xs text-zinc-400">
                                        {inCount} de {allGuests.length} já {inCount === 1 ? 'entrou' : 'entraram'} · atualiza em tempo real
                                    </p>
                                </div>
                                {others.length > 0 && <div className="space-y-2">
                                    {others.map(g => (
                                        <div key={g.id} className="flex items-center gap-3 rounded-full bg-card py-1.5 pl-1.5 pr-4">
                                            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${g.checkedIn ? 'bg-green-500 text-white' : 'bg-zinc-800 text-zinc-300'}`}>
                                                {g.checkedIn ? <Check className="h-5 w-5" strokeWidth={3} /> : <UserRound className="h-5 w-5" strokeWidth={1.75} />}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-sm uppercase tracking-[0.08em]">{g.name}</p>
                                                <p className={`text-[11px] uppercase tracking-[0.06em] ${g.checkedIn ? 'text-green-400' : 'text-zinc-500'}`}>
                                                    {g.checkedIn ? 'Check-in feito' : 'Aguardando'}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>}
                            </section>
                        );
                    })()}

                    {/* Lista de aniversário: o aniversariante e os convidados chamam os amigos pelo link dele */}
                    {birthday && (
                        <section className="space-y-3">
                            <DashedDivider />
                            <SectionTitle className="pt-3">{isBirthdayOwner || isOwnerAccount ? 'Não esqueça de chamar os amigos' : `Chame mais gente para o aniversário de ${birthday.name}`}</SectionTitle>
                            <MenuButton label={isBirthdayOwner || isOwnerAccount ? 'Convidar seus amigos' : 'Convidar amigos'} icon={Share2} onClick={shareListLink} variant="solid" />
                        </section>
                    )}

                    {/* Convite para quem também faz aniversário */}
                    {showBirthdayCta && (
                        <section className="space-y-3">
                            <DashedDivider />
                            <SectionTitle className="pt-3">É aniversariante do mês?</SectionTitle>
                            <MenuButton
                                label="Comemore seu aniversário"
                                icon={Cake}
                                href={`${getBirthdayPath(club.slug, hostname)}?evento=${encodeURIComponent(event.id)}`}
                                variant="outline"
                            />
                        </section>
                    )}

                </div>
            </main>
            {/* Rodapé da casa (foto, nome, endereço e Como chegar), como nas outras páginas */}
            <ClubFooter club={club} className="mt-4" />
        </div>
    );
}
