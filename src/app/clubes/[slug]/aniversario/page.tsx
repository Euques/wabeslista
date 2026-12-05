'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { collection, doc, getDocs, increment, limit, orderBy, query, serverTimestamp, setDoc, Timestamp, where, writeBatch } from 'firebase/firestore';
import { AlertCircle, Cake, Calendar, Camera, ChevronRight, Gift, Loader2 } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { useClubBySlug } from '@/hooks/use-club-by-slug';
import type { Event } from '@/types';
import { Header } from '@/components/header';
import { BackToClubCard } from '@/components/club/back-to-club-card';
import { DashedDivider, MenuButton, SectionTitle } from '@/components/club/menu-button';
import { ManagedImage } from '@/components/managed-image';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { bdayLabel, cn, formatInBRT, getClubUrl } from '@/lib/utils';
import { compressPhotoToDataUrl, getGuestListPath, publicNameId } from '@/lib/guest-list';
import { ClubFooter } from '@/components/club/club-footer';
import { SharePageButton } from '@/components/club/share-page-button';

/** "Qui, 03 dez · 23h": a data em destaque nos cards de festa. */
function eventDateLabel(date: Event['date']) {
    const day = formatInBRT(date, { weekday: 'short', day: '2-digit', month: 'short' }).replace(/\./g, '');
    const time = formatInBRT(date, { hour: '2-digit', minute: '2-digit', hour12: false }).replace(':00', 'h').replace(':', 'h');
    return `${day} · ${time}`;
}

function normalizeName(name: string) {
    return name.replace(/\s+/g, ' ').trim().toUpperCase();
}

/** Mesma chave usada pela página da lista para lembrar os QR codes deste aparelho. */
function listStorageKey(eventId: string, listId: string) {
    return `vip-list:${eventId}:${listId}`;
}

/** Cliente cria a própria lista de aniversário: escolhe o evento, preenche os dados e manda a foto. */
export default function BirthdayPage() {
    const { slug } = useParams();
    const router = useRouter();
    const firestore = useFirestore();
    const { toast } = useToast();
    const { club, isLoading: isClubLoading } = useClubBySlug(slug);

    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);

    const [events, setEvents] = useState<Event[] | null>(null);
    const [selected, setSelected] = useState<Event | null>(null);
    const [name, setName] = useState('');
    const [birthDate, setBirthDate] = useState('');
    const [phone, setPhone] = useState('');
    const [photo, setPhoto] = useState<string | null>(null);
    const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);

    // Próximos eventos do clube
    useEffect(() => {
        if (!firestore || !club?.id) return;
        const since = Timestamp.fromMillis(Date.now() - 6 * 60 * 60 * 1000);
        getDocs(query(collection(firestore, 'nightclubProfiles', club.id, 'agenda'), where('date', '>=', since), orderBy('date', 'asc'), limit(30)))
            .then(snap => {
                // Só as festas com aniversariantes habilitado (ausente = habilitado)
                const list = snap.docs.map(d => ({ ...(d.data() as Event), id: d.id })).filter(ev => ev.birthdaysEnabled !== false);
                setEvents(list);
                // Veio do botão da página do evento (?evento=<id>): já deixa o evento escolhido
                const wanted = new URLSearchParams(window.location.search).get('evento');
                const match = wanted ? list.find(ev => ev.id === wanted) : undefined;
                if (match) setSelected(match);
            })
            .catch(err => {
                console.error('Erro ao carregar eventos:', err);
                setEvents([]);
            });
    }, [firestore, club?.id]);

    const handlePhoto = async (file?: File) => {
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            toast({ variant: 'destructive', title: 'Escolha uma imagem' });
            return;
        }
        setIsProcessingPhoto(true);
        try {
            setPhoto(await compressPhotoToDataUrl(file));
        } catch (e: any) {
            toast({ variant: 'destructive', title: 'Não foi possível usar esta foto', description: e?.message });
        } finally {
            setIsProcessingPhoto(false);
        }
    };

    const cleanName = normalizeName(name);
    const canSubmit = !!selected && cleanName.length >= 2 && !!photo && !isSubmitting && !isProcessingPhoto;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!firestore || !club || !selected || !photo || cleanName.length < 2) return;
        setIsSubmitting(true);
        try {
            const listsCol = collection(firestore, 'nightclubProfiles', club.id, 'agenda', selected.id, 'guestLists');
            const listRef = doc(listsCol);

            // 1) A lista de aniversário
            await setDoc(listRef, {
                title: bdayLabel(cleanName),
                type: 'birthday',
                isActive: true,
                isPublic: false,
                guestCount: 0,
                maxGuests: null,
                closesAt: null,
                createdAt: serverTimestamp(),
                birthday: { name: cleanName, photo },
            });

            // 2) O próprio aniversariante como primeiro nome (com o QR dele)
            const guestRef = doc(collection(listRef, 'guests'));
            const guestData: Record<string, unknown> = {
                name: cleanName,
                createdAt: serverTimestamp(),
                checkedIn: false,
                submissionId: guestRef.id,
                isBirthdayPerson: true,
            };
            const cleanPhone = phone.replace(/[^\d+]/g, '').slice(0, 20);
            if (cleanPhone) guestData.phone = cleanPhone;
            if (birthDate) guestData.birthDate = birthDate;
            const batch = writeBatch(firestore);
            batch.set(guestRef, guestData);
            // Cópia só com o nome, para a aniversariante acompanhar o check-in de todos
            batch.set(doc(listRef, 'guestNames', await publicNameId(guestRef.id)), {
                name: cleanName,
                createdAt: serverTimestamp(),
            });
            batch.update(listRef, { guestCount: increment(1) });
            await batch.commit();

            try {
                localStorage.setItem(listStorageKey(selected.id, listRef.id), JSON.stringify([{ id: guestRef.id, name: cleanName }]));
                localStorage.setItem(`birthday-owner:${listRef.id}`, '1');
            } catch {}

            toast({ title: 'Sua lista de aniversário está pronta! 🎂', description: 'Agora é só compartilhar o link com os amigos.' });
            router.push(getGuestListPath(club.slug, selected.id, listRef.id, hostname));
        } catch (err) {
            console.error('Erro ao criar lista de aniversário:', err);
            toast({ variant: 'destructive', title: 'Não foi possível criar a lista', description: 'Tente novamente em instantes.' });
            setIsSubmitting(false);
        }
    };

    if (isClubLoading) {
        return <div className="flex min-h-screen bg-black items-center justify-center"><Loader2 className="w-10 h-10 animate-spin text-primary" /></div>;
    }

    if (!club) {
        return (
            <div className="flex flex-col min-h-screen bg-black items-center justify-center p-6 text-center space-y-4 text-white">
                <AlertCircle className="w-14 h-14 text-red-500" />
                <h1 className="text-2xl font-black uppercase tracking-tighter">Clube não encontrado</h1>
            </div>
        );
    }

    return (
        <div className="flex flex-col min-h-screen bg-black text-white font-sans">
            <Header
                title={club.name.toUpperCase()}
                backUrl={getClubUrl({ slug: club.slug, customDomain: club.customDomain }, hostname)}
                clubSlug={club.slug}
                clubCustomDomain={club.customDomain}
            />

            <main className="flex-1 flex justify-center px-4 pb-10">
                <div className="w-full max-w-md space-y-6">
                    <BackToClubCard club={club} hostname={hostname} />

                    <div className="space-y-2 pt-2 text-center">
                        <p className="text-xs uppercase tracking-[0.06em] text-zinc-500">É aniversariante?</p>
                        <h1 className="text-2xl font-semibold uppercase tracking-[0.06em]">Comemore seu aniversário</h1>
                        <p className="text-sm text-zinc-400">
                            Escolha a festa, mande sua foto e ganhe um link para os amigos colocarem o nome na sua lista.
                        </p>
                    </div>

                    <DashedDivider />

                    {!selected ? (
                        // Passo 1: escolher a festa
                        <section className="space-y-3">
                            <SectionTitle>1 · Escolha a festa</SectionTitle>
                            {events === null ? (
                                <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-zinc-500" /></div>
                            ) : events.length === 0 ? (
                                <p className="py-10 text-center text-sm text-zinc-500">Nenhuma festa com aniversário disponível no momento.</p>
                            ) : (
                                events.map(ev => (
                                    <button
                                        key={ev.id}
                                        type="button"
                                        onClick={() => setSelected(ev)}
                                        className="group flex w-full items-center gap-4 rounded-2xl bg-card p-2.5 pr-5 text-left transition hover:bg-zinc-800 active:scale-[0.98]"
                                    >
                                        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-zinc-800">
                                            {ev.flyerUrl
                                                ? <ManagedImage src={ev.flyerUrl} alt={ev.title} fill className="object-cover object-top" />
                                                : <Calendar className="m-5 h-6 w-6 text-zinc-600" />}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-[15px] font-bold uppercase leading-tight">{eventDateLabel(ev.date)}</p>
                                            <p className="mt-1 truncate text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-400">{ev.title}</p>
                                        </div>
                                        <ChevronRight className="h-5 w-5 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} />
                                    </button>
                                ))
                            )}
                        </section>
                    ) : (
                        // Passo 2: dados e foto
                        <form onSubmit={handleSubmit} className="space-y-6">
                            <section className="space-y-3">
                                <SectionTitle>Festa escolhida</SectionTitle>
                                <div className="flex items-center gap-4 rounded-2xl bg-card p-2.5 pr-3">
                                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-zinc-800">
                                        {selected.flyerUrl && <ManagedImage src={selected.flyerUrl} alt={selected.title} fill className="object-cover object-top" />}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-[15px] font-bold uppercase leading-tight">{eventDateLabel(selected.date)}</p>
                                        <p className="mt-1 truncate text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-400">{selected.title}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setSelected(null)}
                                        className="shrink-0 rounded-full px-3 py-2 text-[11px] uppercase tracking-[0.06em] text-zinc-300 transition hover:bg-white/10"
                                    >
                                        Trocar
                                    </button>
                                </div>
                                {selected.birthdayRules && (
                                    <p className="flex items-start justify-center gap-2 px-2 pt-1 text-center text-sm uppercase leading-relaxed tracking-[0.08em] text-zinc-200">
                                        <Gift className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.75} />
                                        <span className="whitespace-pre-wrap">{selected.birthdayRules}</span>
                                    </p>
                                )}
                            </section>

                            <DashedDivider />

                            <section className="space-y-5">
                                <SectionTitle>2 · Seus dados</SectionTitle>

                                {/* Foto */}
                                <div className="flex flex-col items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={() => fileRef.current?.click()}
                                        className={cn(
                                            'relative flex h-36 w-36 items-center justify-center overflow-hidden rounded-full transition active:scale-95',
                                            photo ? 'ring-4 ring-zinc-700' : 'border border-dashed border-white/25 bg-card hover:border-white/50',
                                        )}
                                        aria-label="Escolher foto"
                                    >
                                        {isProcessingPhoto ? (
                                            <Loader2 className="h-6 w-6 animate-spin" />
                                        ) : photo ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={photo} alt="Sua foto" className="h-full w-full object-cover" />
                                        ) : (
                                            <span className="flex flex-col items-center gap-2 text-zinc-400">
                                                <Camera className="h-7 w-7" strokeWidth={1.5} />
                                                <span className="text-[10px] uppercase tracking-[0.06em]">Sua foto</span>
                                            </span>
                                        )}
                                    </button>
                                    <input
                                        ref={fileRef}
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => handlePhoto(e.target.files?.[0])}
                                    />
                                    <p className="text-center text-[11px] uppercase tracking-[0.06em] text-zinc-500">
                                        {photo ? 'Toque na foto para trocar' : 'Obrigatória · a portaria usa para te reconhecer'}
                                    </p>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="bd-name" className="block px-6 text-[11px] uppercase tracking-[0.06em] text-zinc-400">Nome do aniversariante</Label>
                                    <Input
                                        id="bd-name"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        maxLength={80}
                                        placeholder="Nome e sobrenome"
                                        className="h-14 rounded-full px-6 text-base"
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-2">
                                        <Label htmlFor="bd-date" className="block px-5 text-[11px] uppercase tracking-[0.06em] text-zinc-400">Nascimento</Label>
                                        <Input
                                            id="bd-date"
                                            type="date"
                                            value={birthDate}
                                            onChange={(e) => setBirthDate(e.target.value)}
                                            className="h-12 rounded-full px-5"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="bd-phone" className="block px-5 text-[11px] uppercase tracking-[0.06em] text-zinc-400">WhatsApp</Label>
                                        <Input
                                            id="bd-phone"
                                            type="tel"
                                            inputMode="tel"
                                            value={phone}
                                            onChange={(e) => setPhone(e.target.value)}
                                            maxLength={20}
                                            placeholder="(11) 99999-9999"
                                            className="h-12 rounded-full px-5"
                                        />
                                    </div>
                                </div>
                                <p className="text-center text-[11px] text-zinc-500">
                                    Sua foto e seu nome aparecem na página de aniversariantes do clube.
                                    Nascimento e WhatsApp são opcionais e só o clube vê.
                                </p>

                                <MenuButton
                                    type="submit"
                                    variant="solid"
                                    icon={isSubmitting ? Loader2 : Cake}
                                    disabled={!canSubmit}
                                    label="Criar minha lista"
                                    className={isSubmitting ? '[&_svg]:animate-spin' : undefined}
                                />
                            </section>
                        </form>
                    )}

                    <DashedDivider />
                    <SharePageButton title={`Comemore seu aniversário no ${club.name}`} text="Crie sua lista de aniversário e chame os amigos." />
                </div>
            </main>
            <ClubFooter club={club} />
        </div>
    );
}
