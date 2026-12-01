'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc, collection, increment, onSnapshot, serverTimestamp, writeBatch } from 'firebase/firestore';
import { QRCodeSVG } from 'qrcode.react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2, CheckCircle2, User, Calendar, ShieldCheck, AlertCircle, Plus, X, Lock, QrCode, Share2, Timer, Cake, Check, Gift } from 'lucide-react';
import type { Event, GuestList } from '@/types';
import { buildGuestQrValue } from '@/types';
import { useClubBySlug } from '@/hooks/use-club-by-slug';
import { formatCountdown, getGuestQrPath, getListClosesAt, isListOpen, useNow } from '@/lib/guest-list';
import { ManagedImage } from '@/components/managed-image';
import { getSafeDate, formatInBRT, getClubUrl } from '@/lib/utils';
import { Header } from '@/components/header';
import { BackToClubCard } from '@/components/club/back-to-club-card';
import { useToast } from '@/hooks/use-toast';

// Um lote do Firestore aceita até 500 gravações; separamos envios grandes em vários lotes.
const NAMES_PER_BATCH = 400;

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
    const [showForm, setShowForm] = useState(true);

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
                    setShowForm(false);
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

    // Acompanha a entrada (check-in) de cada nome enviado deste aparelho
    const [checkedInIds, setCheckedInIds] = useState<Set<string>>(new Set());
    const submittedKey = submitted.map(g => g.id).join(',');
    useEffect(() => {
        if (!listRef || !submittedKey) return;
        const unsubs = submittedKey.split(',').map(id =>
            onSnapshot(
                doc(listRef, 'guests', id),
                snap => setCheckedInIds(prev => {
                    const next = new Set(prev);
                    if (snap.exists() && snap.data()?.checkedIn) next.add(id); else next.delete(id);
                    return next;
                }),
                () => {},
            ),
        );
        return () => unsubs.forEach(u => u());
    }, [listRef, submittedKey]);

    const guestCount = list?.guestCount || 0;
    const maxGuests = list?.maxGuests ?? null;
    const spotsLeft = maxGuests != null ? Math.max(0, maxGuests - guestCount) : null;
    const isFull = spotsLeft !== null && spotsLeft <= 0;
    const now = useNow(1000);
    const closesAt = list ? getListClosesAt(list) : null;
    const isClosed = !!list && !isListOpen(list, now);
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
        try {
            if (navigator.share) {
                await navigator.share({
                    title: `Aniversário de ${bdName}`,
                    text: `Coloque seu nome na lista do meu aniversário em ${event?.title ?? 'o evento'}! 🎂`,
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

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!firestore || !club?.id || !eventId || !listId || !listRef) return;

        // Remove nomes repetidos dentro do mesmo envio
        const uniqueNames = Array.from(new Set(validNames));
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

            // Cada lote grava os nomes + aumenta o contador da lista (as regras exigem os dois juntos).
            for (let i = 0; i < uniqueNames.length; i += NAMES_PER_BATCH) {
                const chunk = uniqueNames.slice(i, i + NAMES_PER_BATCH);
                const batch = writeBatch(firestore);
                const chunkCreated: SubmittedGuest[] = [];
                for (const name of chunk) {
                    const guestRef = doc(guestsColRef);
                    batch.set(guestRef, {
                        name,
                        createdAt: serverTimestamp(),
                        checkedIn: false,
                        submissionId,
                    });
                    chunkCreated.push({ id: guestRef.id, name });
                }
                batch.update(listRef, { guestCount: increment(chunk.length) });
                await batch.commit();
                created.push(...chunkCreated);
            }

            const all = [...submitted, ...created];
            setSubmitted(all);
            try {
                localStorage.setItem(storageKey(eventId as string, listId as string), JSON.stringify(all));
            } catch {}
            setNames(['']);
            setShowForm(false);
            toast({ title: uniqueNames.length > 1 ? 'Nomes enviados!' : 'Nome enviado!', description: 'Apresente o QR code na portaria.' });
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
    const canSubmit = !isClosed && !isFull;
    const birthday = list.type === 'birthday' ? list.birthday : null;

    return (
        <div className="flex flex-col min-h-screen bg-black text-white font-sans">
            <Header
                title={club.name.toUpperCase()}
                backUrl={getClubUrl({ slug: club.slug, customDomain: club.customDomain }, hostname)}
                clubSlug={club.slug}
                clubCustomDomain={club.customDomain}
            />

            <main className="flex-1 flex justify-center p-4">
                <div className="w-full max-w-md space-y-8 animate-in fade-in zoom-in-95 duration-500">
                    <BackToClubCard club={club} hostname={hostname} />

                    <Card className="bg-[#121212] border-zinc-800 overflow-hidden rounded-[2.5rem]">
                        <div className="relative aspect-[16/9] w-full">
                            <ManagedImage
                                src={event.flyerUrl || club.coverPhotoUrl || ''}
                                alt={event.title}
                                fill
                                className="object-cover opacity-60"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#121212] to-transparent" />
                            <div className="absolute bottom-4 left-6">
                                <h1 className="text-2xl font-black uppercase tracking-tighter leading-none">{event.title}</h1>
                                <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest mt-2 flex items-center gap-2">
                                    <Calendar className="w-3 h-3" />
                                    {eventDate ? formatInBRT(eventDate, { day: '2-digit', month: 'long', year: 'numeric' }) : ''}
                                </p>
                            </div>
                        </div>

                        <CardContent className="p-8 space-y-8">
                            {birthday && (
                                <div className="flex flex-col items-center gap-3 -mt-2 text-center">
                                    {birthday.photo && (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={birthday.photo} alt={birthday.name} className="h-28 w-28 rounded-full object-cover border-4 border-pink-400 shadow-2xl" />
                                    )}
                                    <p className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-pink-400">
                                        <Cake className="w-4 h-4" /> Aniversário
                                    </p>
                                    <p className="text-2xl font-black uppercase tracking-tighter leading-none">{birthday.name}</p>
                                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
                                        {guestCount} {guestCount === 1 ? 'nome' : 'nomes'} na lista
                                    </p>
                                </div>
                            )}

                            {birthday && event.birthdayRules && (
                                <div className="rounded-2xl border border-pink-400/40 bg-pink-500/10 p-4 space-y-1 text-left">
                                    <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.25em] text-pink-400">
                                        <Gift className="w-3.5 h-3.5" /> Vantagem do aniversariante
                                    </p>
                                    <p className="text-sm text-white whitespace-pre-wrap">{event.birthdayRules}</p>
                                </div>
                            )}

                            {birthday && isBirthdayOwner && (
                                <div className="rounded-2xl border border-pink-400/40 bg-pink-500/10 p-4 space-y-3 text-center">
                                    <p className="text-sm font-bold">Sua lista está pronta! Mande este link para os amigos colocarem o nome:</p>
                                    <Button type="button" onClick={shareListLink} className="w-full h-12 rounded-full bg-pink-500 hover:bg-pink-500/90 text-white font-black uppercase tracking-widest text-[11px]">
                                        <Share2 className="mr-2 h-4 w-4" /> Compartilhar meu link
                                    </Button>
                                </div>
                            )}

                            <div className="text-center space-y-2">
                                {!birthday && <h2 className="text-xs font-black uppercase tracking-[0.4em] text-primary">{list.title}</h2>}
                                {canSubmit && showForm && (
                                    <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">
                                        Coloque um ou mais nomes na lista
                                    </p>
                                )}
                                {spotsLeft !== null && canSubmit && (
                                    <p className="text-[10px] text-zinc-400 font-black uppercase tracking-widest">
                                        {spotsLeft} vaga(s) restante(s)
                                    </p>
                                )}
                                {closesAt && canSubmit && (
                                    <div className="mx-auto mt-3 inline-flex flex-col items-center rounded-2xl border border-primary/30 bg-primary/10 px-5 py-2">
                                        <span className="text-[9px] font-black uppercase tracking-[0.3em] text-zinc-400 flex items-center gap-1.5">
                                            <Timer className="w-3 h-3" /> A lista encerra em
                                        </span>
                                        <span className="text-2xl font-black tabular-nums tracking-tight text-white">
                                            {formatCountdown(closesAt.getTime() - now)}
                                        </span>
                                        <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">
                                            {formatInBRT(closesAt, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    </div>
                                )}
                            </div>

                            {submitted.length > 0 && !showForm && (
                                <div className="space-y-6 animate-in zoom-in-90 duration-300">
                                    <div className="text-center space-y-2">
                                        <div className="flex justify-center"><CheckCircle2 className="w-12 h-12 text-green-500" /></div>
                                        <h3 className="text-xl font-black uppercase tracking-tighter">
                                            {submitted.length > 1 ? 'Nomes confirmados!' : 'Nome confirmado!'}
                                        </h3>
                                        <p className="text-zinc-400 text-sm">
                                            Cada nome tem o seu QR code. Envie o link para cada pessoa apresentar na portaria.
                                        </p>
                                    </div>
                                    <div className="space-y-3">
                                        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500">
                                            Nomes que você colocou ({submitted.length})
                                        </p>
                                        {submitted.map(g => {
                                            const qrPath = getGuestQrPath(club.slug, eventId as string, listId as string, g.id, hostname);
                                            return (
                                                <div key={g.id} className="flex items-center gap-3 rounded-2xl border border-zinc-800 bg-black p-3">
                                                    <a href={qrPath} target="_blank" rel="noopener noreferrer" className="relative shrink-0 rounded-lg bg-white p-1.5" aria-label={`Abrir QR code de ${g.name}`}>
                                                        <QRCodeSVG
                                                            value={buildGuestQrValue(eventId as string, listId as string, g.id)}
                                                            size={56}
                                                            level="M"
                                                            className={checkedInIds.has(g.id) ? 'opacity-20' : ''}
                                                        />
                                                        {checkedInIds.has(g.id) && (
                                                            <span className="absolute inset-0 flex items-center justify-center">
                                                                <span className="h-9 w-9 rounded-full bg-green-500 flex items-center justify-center shadow-lg">
                                                                    <Check className="h-6 w-6 text-white" strokeWidth={4} />
                                                                </span>
                                                            </span>
                                                        )}
                                                    </a>
                                                    <div className="flex-1 min-w-0 text-left">
                                                        <p className="font-black uppercase tracking-tight text-sm truncate">{g.name}</p>
                                                        {checkedInIds.has(g.id) && (
                                                            <p className="text-[10px] font-black uppercase tracking-widest text-green-400">Check-in feito</p>
                                                        )}
                                                        <a href={qrPath} target="_blank" rel="noopener noreferrer" className="text-[10px] font-bold uppercase tracking-widest text-primary hover:underline">
                                                            Abrir QR code
                                                        </a>
                                                    </div>
                                                    <Button
                                                        type="button"
                                                        size="icon"
                                                        variant="ghost"
                                                        onClick={() => shareQrLink(g, qrPath)}
                                                        className="rounded-full h-10 w-10 shrink-0"
                                                        aria-label={`Enviar link do QR de ${g.name}`}
                                                    >
                                                        <Share2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                    {canSubmit && (
                                        <Button variant="outline" className="w-full rounded-full h-12" onClick={() => setShowForm(true)}>
                                            <Plus className="mr-2 h-4 w-4" /> Adicionar mais nomes
                                        </Button>
                                    )}
                                </div>
                            )}

                            {!canSubmit && (submitted.length === 0 || showForm) && (
                                <div className="text-center py-8 space-y-3">
                                    <div className="flex justify-center"><Lock className="w-12 h-12 text-zinc-500" /></div>
                                    <h3 className="text-lg font-black uppercase tracking-tighter">
                                        {isClosed ? 'Lista encerrada' : 'Lista lotada'}
                                    </h3>
                                    <p className="text-zinc-500 text-sm">
                                        {isClosed && list.isActive && closesAt
                                            ? `O prazo para colocar nomes terminou às ${formatInBRT(closesAt, { hour: '2-digit', minute: '2-digit' })} de ${formatInBRT(closesAt, { day: '2-digit', month: '2-digit' })}.`
                                            : 'Esta lista não está mais recebendo nomes.'}
                                    </p>
                                </div>
                            )}

                            {canSubmit && showForm && (
                                <form onSubmit={handleSubmit} className="space-y-4">
                                    {names.map((value, index) => (
                                        <div key={index} className="relative">
                                            <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-600" />
                                            <Input
                                                placeholder={index === 0 ? 'NOME COMPLETO' : `NOME ${index + 1}`}
                                                value={value}
                                                onChange={(e) => updateName(index, e.target.value)}
                                                maxLength={80}
                                                autoFocus={index > 0 && index === names.length - 1}
                                                className="h-14 pl-12 pr-12 bg-black border-zinc-800 rounded-2xl font-bold uppercase tracking-widest text-sm focus:ring-primary"
                                            />
                                            {names.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => removeField(index)}
                                                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-zinc-500 hover:text-white"
                                                    aria-label="Remover nome"
                                                >
                                                    <X className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>
                                    ))}

                                    {names.length < maxFields && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            onClick={addField}
                                            className="w-full h-12 rounded-full border border-dashed border-zinc-800 text-[10px] font-black uppercase tracking-widest text-zinc-400"
                                        >
                                            <Plus className="mr-2 h-4 w-4" /> Adicionar outro nome
                                        </Button>
                                    )}

                                    <Button
                                        type="submit"
                                        className="w-full h-16 rounded-full font-black uppercase tracking-widest text-xs shadow-2xl"
                                        disabled={isSubmitting || validNames.length === 0}
                                    >
                                        {isSubmitting ? (
                                            <Loader2 className="animate-spin" />
                                        ) : validNames.length > 1 ? (
                                            `Confirmar ${validNames.length} nomes`
                                        ) : (
                                            'Confirmar presença'
                                        )}
                                    </Button>

                                    {submitted.length > 0 && (
                                        <Button type="button" variant="ghost" className="w-full text-xs text-zinc-400" onClick={() => setShowForm(false)}>
                                            <QrCode className="mr-2 h-4 w-4" /> Ver meus QR codes ({submitted.length})
                                        </Button>
                                    )}
                                </form>
                            )}

                            <div className="pt-4 flex items-center justify-center gap-2">
                                <ShieldCheck className="w-4 h-4 text-zinc-500" />
                                <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">LISTA SEGURA & OFICIAL</span>
                            </div>
                        </CardContent>
                    </Card>

                    <div className="text-center">
                        <p className="text-[9px] font-black text-zinc-700 uppercase tracking-[0.3em]">Plataforma por CLUB BY WABES</p>
                    </div>
                </div>
            </main>
        </div>
    );
}
