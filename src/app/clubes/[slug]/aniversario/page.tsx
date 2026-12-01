'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { collection, doc, getDocs, increment, limit, orderBy, query, serverTimestamp, setDoc, Timestamp, where, writeBatch } from 'firebase/firestore';
import { AlertCircle, Cake, Calendar, Camera, ChevronLeft, Gift, Loader2, User } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { useClubBySlug } from '@/hooks/use-club-by-slug';
import type { Event } from '@/types';
import { Header } from '@/components/header';
import { BackToClubCard } from '@/components/club/back-to-club-card';
import { ManagedImage } from '@/components/managed-image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { cn, formatInBRT, getClubUrl } from '@/lib/utils';
import { compressPhotoToDataUrl, getGuestListPath } from '@/lib/guest-list';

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
                title: `Aniversário de ${cleanName}`,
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

            <main className="flex-1 flex justify-center p-4 pb-16">
                <div className="w-full max-w-md space-y-8">
                    <BackToClubCard club={club} hostname={hostname} />

                    <div className="text-center space-y-2">
                        <Cake className="w-12 h-12 mx-auto text-pink-400" />
                        <h1 className="text-3xl font-black uppercase tracking-tighter">Comemore seu aniversário</h1>
                        <p className="text-zinc-400 text-sm">
                            Escolha a noite, mande sua foto e ganhe um link para os amigos colocarem o nome na sua lista.
                        </p>
                    </div>

                    {!selected ? (
                        // Passo 1: escolher o evento
                        <div className="space-y-3">
                            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500">1. Escolha o evento</p>
                            {events === null ? (
                                <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin" /></div>
                            ) : events.length === 0 ? (
                                <p className="text-center text-sm text-zinc-500 py-10">Nenhuma festa com aniversário disponível no momento.</p>
                            ) : (
                                events.map(ev => (
                                    <button
                                        key={ev.id}
                                        type="button"
                                        onClick={() => setSelected(ev)}
                                        className="w-full flex items-center gap-4 rounded-2xl border border-zinc-800 bg-zinc-950 p-3 text-left hover:border-pink-400/60 transition-colors"
                                    >
                                        <div className="relative h-16 w-16 shrink-0 rounded-xl overflow-hidden bg-zinc-900">
                                            {ev.flyerUrl
                                                ? <ManagedImage src={ev.flyerUrl} alt={ev.title} fill className="object-cover" />
                                                : <Calendar className="w-6 h-6 m-5 text-zinc-700" />}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-black uppercase tracking-tight truncate">{ev.title}</p>
                                            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                                                {formatInBRT(ev.date, { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                                            </p>
                                        </div>
                                    </button>
                                ))
                            )}
                        </div>
                    ) : (
                        // Passo 2: dados e foto
                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-950 p-3">
                                <div className="min-w-0">
                                    <p className="text-[9px] font-black uppercase tracking-[0.3em] text-zinc-500">Evento</p>
                                    <p className="font-black uppercase tracking-tight truncate">{selected.title}</p>
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                                        {formatInBRT(selected.date, { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                                    </p>
                                </div>
                                <Button type="button" variant="ghost" size="sm" onClick={() => setSelected(null)} className="shrink-0 text-[10px] uppercase tracking-widest">
                                    <ChevronLeft className="mr-1 h-4 w-4" /> Trocar
                                </Button>
                            </div>

                            {selected.birthdayRules && (
                                <div className="rounded-2xl border border-pink-400/40 bg-pink-500/10 p-4 space-y-1">
                                    <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.25em] text-pink-400">
                                        <Gift className="w-3.5 h-3.5" /> Vantagem do aniversariante
                                    </p>
                                    <p className="text-sm text-white whitespace-pre-wrap">{selected.birthdayRules}</p>
                                </div>
                            )}

                            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500">2. Seus dados</p>

                            {/* Foto */}
                            <div className="flex flex-col items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => fileRef.current?.click()}
                                    className={cn(
                                        'relative h-36 w-36 rounded-full overflow-hidden border-2 border-dashed flex items-center justify-center',
                                        photo ? 'border-pink-400' : 'border-zinc-700 bg-zinc-950',
                                    )}
                                    aria-label="Escolher foto"
                                >
                                    {isProcessingPhoto ? (
                                        <Loader2 className="w-6 h-6 animate-spin" />
                                    ) : photo ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={photo} alt="Sua foto" className="h-full w-full object-cover" />
                                    ) : (
                                        <span className="flex flex-col items-center gap-2 text-zinc-500">
                                            <Camera className="w-8 h-8" />
                                            <span className="text-[9px] font-black uppercase tracking-widest">Sua foto</span>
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
                                <p className="text-[10px] text-zinc-500 uppercase tracking-widest">
                                    {photo ? 'Toque na foto para trocar' : 'Obrigatória · a portaria usa para te reconhecer'}
                                </p>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="bd-name" className="text-xs uppercase tracking-widest text-zinc-400">Nome completo do aniversariante</Label>
                                <div className="relative">
                                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-600" />
                                    <Input
                                        id="bd-name"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        maxLength={80}
                                        placeholder="NOME COMPLETO"
                                        className="h-14 pl-12 bg-black border-zinc-800 rounded-2xl font-bold uppercase tracking-widest text-sm"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-2">
                                    <Label htmlFor="bd-date" className="text-xs uppercase tracking-widest text-zinc-400">Nascimento</Label>
                                    <Input
                                        id="bd-date"
                                        type="date"
                                        value={birthDate}
                                        onChange={(e) => setBirthDate(e.target.value)}
                                        className="h-12 bg-black border-zinc-800 rounded-2xl [color-scheme:dark]"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="bd-phone" className="text-xs uppercase tracking-widest text-zinc-400">WhatsApp</Label>
                                    <Input
                                        id="bd-phone"
                                        type="tel"
                                        inputMode="tel"
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        maxLength={20}
                                        placeholder="(11) 99999-9999"
                                        className="h-12 bg-black border-zinc-800 rounded-2xl"
                                    />
                                </div>
                            </div>
                            <p className="text-[10px] text-zinc-600 -mt-3">Nascimento e WhatsApp são opcionais e só o clube vê.</p>

                            <Button type="submit" disabled={!canSubmit} className="w-full h-16 rounded-full font-black uppercase tracking-widest text-xs bg-pink-500 hover:bg-pink-500/90 text-white">
                                {isSubmitting ? <Loader2 className="animate-spin" /> : <><Cake className="mr-2 h-5 w-5" /> Criar minha lista</>}
                            </Button>
                        </form>
                    )}
                </div>
            </main>
        </div>
    );
}
