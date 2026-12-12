'use client';

import { useMemoFirebase, useCollection, useUser, useFirestore, useDoc } from '@/firebase';
import { doc, collection, getDocs, query, orderBy, writeBatch } from 'firebase/firestore';
import { useRouter, useParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, ArrowLeft, Search, Trash2, CheckCircle2, Circle, Users, ScanLine } from 'lucide-react';
import { Header } from '@/components/header';
import type { Event, Guest, GuestList } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { getSafeDate, formatInBRT, listDisplayTitle } from '@/lib/utils';
import { normalizeForSearch, publicNameId, removeGuest, setGuestCheckIn } from '@/lib/guest-list';
import { confirmAction } from '@/components/confirm-dialog';
import { usePanelClub } from '@/hooks/use-panel-club';

export default function GuestListNamesPage() {
    // Casa ativa do painel (a conta pode administrar mais de uma casa)
    const { user, isLoading: isUserLoading, clubId, base, producerUid } = usePanelClub();
    const firestore = useFirestore();
    const router = useRouter();
    const { eventId, listId } = useParams();
    const { toast } = useToast();

    const [search, setSearch] = useState('');
    const [busyId, setBusyId] = useState<string | null>(null);

    useEffect(() => {
        if (!isUserLoading && !user) router.push('/login');
    }, [user, isUserLoading, router]);

    const eventRef = useMemoFirebase(() => {
        if (!user || !firestore || !eventId || !clubId) return null;
        return doc(firestore, 'nightclubProfiles', clubId!, 'agenda', eventId as string);
    }, [user, firestore, eventId, clubId]);
    const { data: event } = useDoc<Event>(eventRef);
    // Produtor: só os eventos dele
    useEffect(() => {
        if (producerUid && event && event.producerUid !== producerUid) router.replace(`${base}/listas`);
    }, [producerUid, event, base, router]);

    const listRef = useMemoFirebase(() => {
        if (!user || !firestore || !eventId || !listId || !clubId) return null;
        return doc(firestore, 'nightclubProfiles', clubId!, 'agenda', eventId as string, 'guestLists', listId as string);
    }, [user, firestore, eventId, listId]);
    const { data: list, isLoading: isListLoading } = useDoc<GuestList>(listRef);

    const guestsQuery = useMemoFirebase(() => {
        if (!listRef) return null;
        return query(collection(listRef, 'guests'), orderBy('createdAt', 'asc'));
    }, [listRef]);
    const { data: guests, isLoading: areGuestsLoading } = useCollection<Guest>(guestsQuery);

    // Lista de aniversário: garante a cópia (nome + check-in) que a aniversariante acompanha,
    // inclusive dos nomes que entraram antes dessa função existir.
    const syncedRef = useRef(false);
    useEffect(() => {
        if (syncedRef.current || !firestore || !listRef || list?.type !== 'birthday' || !guests) return;
        syncedRef.current = true;
        (async () => {
            try {
                const existing = new Map((await getDocs(collection(listRef, 'guestNames'))).docs.map(d => [d.id, d.data()]));
                const writes: { id: string; data: Record<string, unknown> }[] = [];
                for (const g of guests) {
                    const id = await publicNameId(g.id);
                    const cur = existing.get(id);
                    const checkedIn = g.checkedIn === true;
                    if (!cur) {
                        writes.push({ id, data: { name: g.name, createdAt: g.createdAt, checkedIn, checkedInAt: g.checkedInAt ?? null } });
                    } else if ((cur.checkedIn === true) !== checkedIn) {
                        writes.push({ id, data: { ...cur, checkedIn, checkedInAt: g.checkedInAt ?? null } });
                    }
                }
                for (let i = 0; i < writes.length; i += 450) {
                    const batch = writeBatch(firestore);
                    writes.slice(i, i + 450).forEach(w => batch.set(doc(listRef, 'guestNames', w.id), w.data));
                    await batch.commit();
                }
            } catch (e) {
                console.error('Erro ao sincronizar convidados do aniversário:', e);
            }
        })();
    }, [firestore, listRef, list?.type, guests]);

    const filtered = useMemo(() => {
        const all = guests || [];
        const term = normalizeForSearch(search);
        if (!term) return all;
        return all.filter(g => normalizeForSearch(g.name).includes(term));
    }, [guests, search]);

    const checkedInCount = (guests || []).filter(g => g.checkedIn).length;

    const toggleCheckIn = async (guest: Guest) => {
        if (!firestore || !clubId) return;
        setBusyId(guest.id);
        try {
            await setGuestCheckIn(firestore, clubId!, eventId as string, listId as string, guest.id, !guest.checkedIn);
        } catch (e) {
            console.error(e);
            toast({ variant: 'destructive', title: 'Erro ao atualizar check-in' });
        } finally {
            setBusyId(null);
        }
    };

    const handleRemove = async (guest: Guest) => {
        if (!firestore || !clubId) return;
        if (!(await confirmAction({ title: `Remover "${guest.name}" da lista?`, confirmText: 'Remover', destructive: true }))) return;
        setBusyId(guest.id);
        try {
            await removeGuest(firestore, clubId!, eventId as string, listId as string, guest.id);
            toast({ title: 'Nome removido' });
        } catch (e) {
            console.error(e);
            toast({ variant: 'destructive', title: 'Erro ao remover nome' });
        } finally {
            setBusyId(null);
        }
    };

    if (isUserLoading || isListLoading) {
        return (
            <div className="flex flex-col min-h-screen bg-background">
                <Header />
                <div className="flex-1 flex justify-center items-center"><Loader2 className="w-12 h-12 animate-spin text-primary" /></div>
            </div>
        );
    }

    if (!list) {
        return (
            <div className="flex flex-col min-h-screen bg-background text-white">
                <Header />
                <div className="flex-1 flex flex-col gap-4 justify-center items-center">
                    <p className="text-muted-foreground">Lista não encontrada.</p>
                    <Button variant="outline" onClick={() => router.push(`${base}/listas/${eventId}`)}>Voltar</Button>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col min-h-screen bg-background text-white">
            <Header />
            <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-6 max-w-3xl">
                <Button variant="ghost" onClick={() => router.push(`${base}/listas/${eventId}`)}>
                    <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para as listas
                </Button>

                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                        <p className="text-muted-foreground text-xs uppercase tracking-[0.06em]">{event?.title}</p>
                        <h1 className="text-3xl font-black uppercase tracking-tighter">{listDisplayTitle(list)}</h1>
                        <p className="text-xs text-muted-foreground font-black uppercase tracking-[0.06em] mt-1">
                            {guests?.length ?? 0}{list.maxGuests ? ` / ${list.maxGuests}` : ''} nomes · {checkedInCount} entraram · {list.isActive ? 'aberta' : 'encerrada'}
                        </p>
                    </div>
                    <Button
                        variant="outline"
                        onClick={() => router.push(`${base}/listas/${eventId}/portaria`)}
                        className="rounded-full font-black uppercase text-xs tracking-[0.06em]"
                    >
                        <ScanLine className="mr-2 h-4 w-4" /> Abrir portaria
                    </Button>
                </div>

                <div className="relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                    <Input
                        placeholder="Buscar nome..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="h-12 pl-11 rounded-full"
                    />
                </div>

                {areGuestsLoading ? (
                    <div className="flex justify-center py-12"><Loader2 className="animate-spin" /></div>
                ) : filtered.length === 0 ? (
                    <div className="text-center py-16 rounded-3xl bg-card">
                        <Users className="w-10 h-10 text-zinc-500 mx-auto mb-3" />
                        <p className="text-sm text-muted-foreground">
                            {search ? 'Nenhum nome encontrado.' : 'Ainda não há nomes nesta lista.'}
                        </p>
                    </div>
                ) : (
                    <Card className="bg-card">
                        <CardContent className="p-0 divide-y divide-zinc-800">
                            {filtered.map((guest, i) => {
                                const created = getSafeDate(guest.createdAt);
                                const checkedAt = getSafeDate(guest.checkedInAt as any);
                                return (
                                    <div key={guest.id} className="flex items-center gap-3 px-4 py-3">
                                        <span className="w-8 text-xs text-zinc-600 tabular-nums">{i + 1}</span>
                                        {/* Foto do perfil (nome próprio) ou de quem colocou o nome (amigo) */}
                                        {(guest.photo || guest.addedByPhoto) && (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={guest.photo || guest.addedByPhoto} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
                                        )}
                                        <div className="flex-1 min-w-0">
                                            <p className={`font-bold uppercase tracking-tight truncate ${guest.checkedIn ? 'text-green-400' : ''}`}>{guest.name}</p>
                                            {guest.isBirthdayPerson && (
                                                <p className="text-[10px] font-black uppercase tracking-[0.06em] text-pink-400">
                                                    🎂 Bday
                                                    {guest.birthDate ? ` · nasc. ${guest.birthDate.split('-').reverse().join('/')}` : ''}
                                                    {guest.phone ? (
                                                        <> · <a href={`https://wa.me/${guest.phone.replace(/\D/g, '').replace(/^(?!55)/, '55')}`} target="_blank" rel="noopener noreferrer" className="underline">{guest.phone}</a></>
                                                    ) : null}
                                                </p>
                                            )}
                                            <p className="text-[10px] text-zinc-500 uppercase tracking-[0.06em]">
                                                {guest.checkedIn && checkedAt
                                                    ? `Entrou às ${formatInBRT(checkedAt, { hour: '2-digit', minute: '2-digit' })}`
                                                    : created
                                                        ? `Enviado em ${formatInBRT(created, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`
                                                        : ''}
                                            </p>
                                        </div>
                                        <Button
                                            size="sm"
                                            variant={guest.checkedIn ? 'secondary' : 'outline'}
                                            disabled={busyId === guest.id}
                                            onClick={() => toggleCheckIn(guest)}
                                            className="rounded-full text-[10px] uppercase font-black tracking-[0.06em]"
                                        >
                                            {guest.checkedIn
                                                ? <><CheckCircle2 className="mr-1.5 h-3.5 w-3.5 text-green-400" /> Entrou</>
                                                : <><Circle className="mr-1.5 h-3.5 w-3.5" /> Check-in</>}
                                        </Button>
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            disabled={busyId === guest.id}
                                            onClick={() => handleRemove(guest)}
                                            className="text-destructive hover:bg-destructive/10 rounded-full h-9 w-9"
                                            aria-label={`Remover ${guest.name}`}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                );
                            })}
                        </CardContent>
                    </Card>
                )}
            </main>
        </div>
    );
}
