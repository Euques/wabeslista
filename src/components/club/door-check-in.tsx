'use client';

import { collection, onSnapshot } from 'firebase/firestore';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, CheckCircle2, Circle, XCircle, AlertTriangle, Camera, CameraOff, Cake, Keyboard, ScanLine, List } from 'lucide-react';
import { useFirestore } from '@/firebase';
import type { Event, Guest, GuestList } from '@/types';
import { parseGuestQrValue } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { cn, formatInBRT, getSafeDate, listDisplayTitle } from '@/lib/utils';
import { normalizeForSearch, setGuestCheckIn } from '@/lib/guest-list';

// A câmera só existe no navegador
const Scanner = dynamic(() => import('@yudiel/react-qr-scanner').then(m => m.Scanner), { ssr: false });

type ListWithEvent = GuestList & { eventId: string };

export type DoorGuest = Guest & {
    eventId: string;
    eventTitle: string;
    listId: string;
    list: GuestList;
};

type ScanResult =
    | { kind: 'ok'; guest: DoorGuest }
    | { kind: 'already'; guest: DoorGuest }
    | { kind: 'invalid'; message: string };

/** Foto para reconhecer a pessoa: a do perfil (nome colocado logado) ou a do aniversariante. */
function guestPhoto(guest: DoorGuest): string | undefined {
    return guest.photo || guest.addedByPhoto || (guest.isBirthdayPerson ? guest.list.birthday?.photo : undefined);
}

/** Selo da lista: "🎂 Bday" (o próprio aniversariante), "🎂 Bday Ana" ou o nome da lista. */
function ListBadge({ guest, className }: { guest: DoorGuest; className?: string }) {
    const isBirthday = guest.list.type === 'birthday';
    if (!isBirthday) {
        return <span className={cn('text-[10px] text-zinc-400 uppercase tracking-[0.06em]', className)}>Lista {guest.list.title}</span>;
    }
    return (
        <span className={cn('inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-[0.06em] text-pink-400', className)}>
            <Cake className="w-3 h-3" />
            {guest.isBirthdayPerson ? 'Bday' : listDisplayTitle(guest.list)}
        </span>
    );
}

interface DoorCheckInProps {
    clubId: string;
    /** Eventos cujas listas entram na portaria (um evento ou todos os da noite). */
    events: Event[];
}

/** Portaria: lê o QR code ou busca pelo nome em todas as listas dos eventos informados. */
export function DoorCheckIn({ clubId, events }: DoorCheckInProps) {
    const firestore = useFirestore();
    const { toast } = useToast();

    const [mode, setMode] = useState<'scan' | 'search' | 'all'>('scan');
    const [statusFilter, setStatusFilter] = useState<'pending' | 'in' | 'all'>('pending');
    const [eventFilter, setEventFilter] = useState<string>('all');
    const [result, setResult] = useState<ScanResult | null>(null);
    const [search, setSearch] = useState('');
    const [busyId, setBusyId] = useState<string | null>(null);
    const [listsByEvent, setListsByEvent] = useState<Record<string, ListWithEvent[]>>({});
    const [guestsByList, setGuestsByList] = useState<Record<string, Guest[]>>({});
    const [loadError, setLoadError] = useState(false);
    const processingRef = useRef(false);

    const eventIdsKey = events.map(e => e.id).join(',');
    const eventTitles = useMemo(() => new Map(events.map(e => [e.id, e.title])), [events]);

    // Listas de cada evento, em tempo real
    useEffect(() => {
        if (!firestore || !clubId || !eventIdsKey) return;
        const unsubs = eventIdsKey.split(',').map(eventId =>
            onSnapshot(
                collection(firestore, 'nightclubProfiles', clubId, 'agenda', eventId, 'guestLists'),
                snap => setListsByEvent(prev => ({
                    ...prev,
                    [eventId]: snap.docs.map(d => ({ ...(d.data() as GuestList), id: d.id, eventId })),
                })),
                err => console.error('Erro ao carregar listas:', err),
            ),
        );
        return () => unsubs.forEach(u => u());
    }, [firestore, clubId, eventIdsKey]);

    const allLists = useMemo(
        () => eventIdsKey.split(',').flatMap(id => listsByEvent[id] || []),
        [listsByEvent, eventIdsKey],
    );
    const listKey = allLists.map(l => `${l.eventId}/${l.id}`).join(',');

    // Nomes de cada lista, em tempo real
    useEffect(() => {
        if (!firestore || !clubId || !listKey) return;
        const unsubs = listKey.split(',').map(key => {
            const [eventId, listId] = key.split('/');
            return onSnapshot(
                collection(firestore, 'nightclubProfiles', clubId, 'agenda', eventId, 'guestLists', listId, 'guests'),
                snap => {
                    setLoadError(false);
                    setGuestsByList(prev => ({ ...prev, [key]: snap.docs.map(d => ({ ...(d.data() as Guest), id: d.id })) }));
                },
                err => {
                    console.error('Erro ao carregar nomes:', err);
                    setLoadError(true);
                },
            );
        });
        return () => unsubs.forEach(u => u());
    }, [firestore, clubId, listKey]);

    const allGuests: DoorGuest[] = useMemo(() => {
        return allLists
            .flatMap(list => (guestsByList[`${list.eventId}/${list.id}`] || []).map(g => ({
                ...g,
                eventId: list.eventId,
                eventTitle: eventTitles.get(list.eventId) || '',
                listId: list.id,
                list,
            })))
            .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    }, [allLists, guestsByList, eventTitles]);

    const visibleGuests = eventFilter === 'all' ? allGuests : allGuests.filter(g => g.eventId === eventFilter);
    const checkedInCount = visibleGuests.filter(g => g.checkedIn).length;

    const filtered = useMemo(() => {
        const term = normalizeForSearch(search);
        if (term.length < 2) return [];
        return visibleGuests.filter(g => normalizeForSearch(g.name).includes(term)).slice(0, 60);
    }, [visibleGuests, search]);

    // "Listar todos": todos os nomes, com filtro de quem falta entrar / já entrou
    const listed = useMemo(() => {
        if (statusFilter === 'pending') return visibleGuests.filter(g => !g.checkedIn);
        if (statusFilter === 'in') return visibleGuests.filter(g => g.checkedIn);
        return visibleGuests;
    }, [visibleGuests, statusFilter]);

    const doCheckIn = useCallback(async (guest: DoorGuest, checkedIn: boolean) => {
        if (!firestore) return false;
        setBusyId(guest.id);
        try {
            await setGuestCheckIn(firestore, clubId, guest.eventId, guest.listId, guest.id, checkedIn);
            return true;
        } catch (e) {
            console.error(e);
            toast({ variant: 'destructive', title: 'Erro ao registrar entrada', description: 'Verifique sua conexão e tente de novo.' });
            return false;
        } finally {
            setBusyId(null);
        }
    }, [firestore, clubId, toast]);

    const handleScan = useCallback(async (codes: { rawValue: string }[]) => {
        if (processingRef.current || result) return;
        const raw = codes?.[0]?.rawValue;
        if (!raw) return;
        processingRef.current = true;
        try {
            const parsed = parseGuestQrValue(raw);
            if (!parsed) {
                setResult({ kind: 'invalid', message: 'Este QR code não é de uma lista.' });
                return;
            }
            if (!eventTitles.has(parsed.eventId)) {
                setResult({ kind: 'invalid', message: 'Este QR code é de outro evento (não é de hoje).' });
                return;
            }
            const guest = allGuests.find(g => g.id === parsed.guestId && g.listId === parsed.listId && g.eventId === parsed.eventId);
            if (!guest) {
                setResult({ kind: 'invalid', message: 'Nome não encontrado (pode ter sido removido da lista).' });
                return;
            }
            if (guest.checkedIn) {
                setResult({ kind: 'already', guest });
                return;
            }
            const ok = await doCheckIn(guest, true);
            if (ok) setResult({ kind: 'ok', guest });
        } finally {
            processingRef.current = false;
        }
    }, [allGuests, eventTitles, doCheckIn, result]);

    // Volta a ler automaticamente depois de alguns segundos
    useEffect(() => {
        if (!result) return;
        const t = setTimeout(() => setResult(null), result.kind === 'ok' ? 2500 : 4000);
        return () => clearTimeout(t);
    }, [result]);

    // Linha de um nome (usada em "Digitar" e "Listar todos")
    // grouped: a linha está dentro do card da lista (o nome da lista já está no topo do card)
    const renderGuestRow = (guest: DoorGuest, grouped = false) => {
        const photo = guestPhoto(guest);
        const checkedAt = guest.checkedIn ? getSafeDate(guest.checkedInAt as any) : null;
        return (
            <div key={`${guest.eventId}-${guest.listId}-${guest.id}`} className="flex items-center gap-3 px-4 py-3">
                {photo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo} alt="" className="h-10 w-10 rounded-full object-cover shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                    <p className={cn('font-bold uppercase tracking-tight truncate', guest.checkedIn && 'text-green-400')}>{guest.name}</p>
                    {(!grouped || guest.isBirthdayPerson) && <ListBadge guest={guest} />}
                    {checkedAt && (
                        <p className="text-[10px] text-green-500/80 uppercase tracking-[0.06em]">
                            Entrou às {formatInBRT(checkedAt, { hour: '2-digit', minute: '2-digit' })}
                        </p>
                    )}
                    {events.length > 1 && <p className="text-[10px] text-zinc-600 uppercase tracking-[0.06em] truncate">{guest.eventTitle}</p>}
                </div>
                <Button
                    size="sm"
                    variant={guest.checkedIn ? 'secondary' : 'default'}
                    disabled={busyId === guest.id}
                    onClick={() => doCheckIn(guest, !guest.checkedIn)}
                    className="rounded-full text-[10px] uppercase font-black tracking-[0.06em] shrink-0"
                >
                    {guest.checkedIn
                        ? <><CheckCircle2 className="mr-1.5 h-3.5 w-3.5 text-green-400" /> Entrou</>
                        : <><Circle className="mr-1.5 h-3.5 w-3.5" /> Dar entrada</>}
                </Button>
            </div>
        );
    };

    // Nomes agrupados por lista: um card por lista, com o nome da lista e quantos já entraram
    const renderGroups = (guests: DoorGuest[]) => {
        const groups = new Map<string, DoorGuest[]>();
        for (const g of guests) {
            const key = `${g.eventId}/${g.listId}`;
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key)!.push(g);
        }
        return (
            <div className="space-y-4">
                {/* Na ordem das listas do evento */}
                {[...groups.entries()].sort((a, b) => allLists.findIndex(l => `${l.eventId}/${l.id}` === a[0]) - allLists.findIndex(l => `${l.eventId}/${l.id}` === b[0])).map(([key, rows]) => {
                    const list = rows[0].list;
                    const all = guestsByList[key] || [];
                    const inCount = all.filter(g => g.checkedIn).length;
                    const isBirthday = list.type === 'birthday';
                    return (
                        <Card key={key} className="bg-card overflow-hidden">
                            <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-4 py-3">
                                <div className="min-w-0">
                                    <p className={cn('flex items-center gap-1.5 truncate text-sm font-black uppercase tracking-tight', isBirthday && 'text-pink-400')}>
                                        {isBirthday && <Cake className="h-4 w-4 shrink-0" />}
                                        <span className="truncate">{isBirthday ? listDisplayTitle(list) : list.title}</span>
                                    </p>
                                    {events.length > 1 && <p className="truncate text-[10px] uppercase tracking-[0.06em] text-zinc-600">{rows[0].eventTitle}</p>}
                                </div>
                                <span className="shrink-0 text-[10px] font-black uppercase tracking-[0.06em] text-zinc-400">{inCount} de {all.length} entraram</span>
                            </div>
                            <CardContent className="p-0 divide-y divide-zinc-800">{rows.map(g => renderGuestRow(g, true))}</CardContent>
                        </Card>
                    );
                })}
            </div>
        );
    };

    const resultGuest = result && result.kind !== 'invalid' ? result.guest : null;
    const resultPhoto = resultGuest ? guestPhoto(resultGuest) : undefined;
    const resultCheckedAt = resultGuest ? getSafeDate(resultGuest.checkedInAt as any) : null;

    return (
        <div className="space-y-5">
            <div className="flex items-end justify-between gap-4">
                <p className="text-xs text-muted-foreground font-black uppercase tracking-[0.06em]">
                    {checkedInCount} de {visibleGuests.length} nomes já entraram · {allLists.length} lista(s)
                </p>
            </div>

            {events.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                    {[{ id: 'all', title: 'Todos os eventos' }, ...events].map(e => (
                        <button
                            key={e.id}
                            type="button"
                            onClick={() => setEventFilter(e.id)}
                            className={cn(
                                'shrink-0 rounded-full border px-4 h-9 text-[10px] font-black uppercase tracking-[0.06em]',
                                eventFilter === e.id ? 'bg-white text-black border-white' : 'border-zinc-800 text-zinc-400',
                            )}
                        >
                            {e.title}
                        </button>
                    ))}
                </div>
            )}

            {loadError && (
                <p className="rounded-xl border border-red-900 bg-red-950/50 p-3 text-sm text-red-300">
                    Sem permissão para ver os nomes. Peça ao dono do clube para liberar o seu e-mail na portaria.
                </p>
            )}

            {/* Escolha: ler QR ou digitar o nome */}
            <div className="grid grid-cols-3 gap-1 rounded-full bg-card p-1">
                <button
                    type="button"
                    onClick={() => { setMode('scan'); setResult(null); }}
                    className={cn('h-11 rounded-full text-[10px] sm:text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5', mode === 'scan' ? 'bg-white text-black' : 'text-zinc-400')}
                >
                    <ScanLine className="w-4 h-4 shrink-0" /> Ler QR
                </button>
                <button
                    type="button"
                    onClick={() => { setMode('search'); setResult(null); }}
                    className={cn('h-11 rounded-full text-[10px] sm:text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5', mode === 'search' ? 'bg-white text-black' : 'text-zinc-400')}
                >
                    <Keyboard className="w-4 h-4 shrink-0" /> Digitar
                </button>
                <button
                    type="button"
                    onClick={() => { setMode('all'); setResult(null); }}
                    className={cn('h-11 rounded-full text-[10px] sm:text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5', mode === 'all' ? 'bg-white text-black' : 'text-zinc-400')}
                >
                    <List className="w-4 h-4 shrink-0" /> Listar todos
                </button>
            </div>

            {mode === 'scan' ? (
                <Card className="bg-card overflow-hidden">
                    <CardContent className="p-0">
                        <div className="relative aspect-square w-full bg-black">
                            <Scanner
                                onScan={handleScan}
                                onError={(err) => console.error('Erro na câmera:', err)}
                                paused={!!result}
                                formats={['qr_code']}
                                constraints={{ facingMode: 'environment' }}
                                sound={false}
                                components={{ finder: true, torch: true }}
                                styles={{ container: { width: '100%', height: '100%' } }}
                            />

                            {result && (
                                <button
                                    type="button"
                                    onClick={() => setResult(null)}
                                    className={cn(
                                        'absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center',
                                        result.kind === 'ok' ? 'bg-green-600/95' : result.kind === 'already' ? 'bg-amber-500/95' : 'bg-red-600/95',
                                    )}
                                >
                                    {resultPhoto ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={resultPhoto} alt="" className="h-24 w-24 rounded-full object-cover border-4 border-white/70" />
                                    ) : result.kind === 'ok' ? (
                                        <CheckCircle2 className="w-20 h-20" />
                                    ) : result.kind === 'already' ? (
                                        <AlertTriangle className="w-20 h-20" />
                                    ) : (
                                        <XCircle className="w-20 h-20" />
                                    )}
                                    {result.kind === 'invalid' ? (
                                        <p className="text-xl font-black uppercase">{result.message}</p>
                                    ) : (
                                        <>
                                            <p className="text-2xl font-black uppercase tracking-tight">{result.guest.name}</p>
                                            <ListBadge guest={result.guest} className="rounded-full bg-black/25 px-3 py-1 text-sm text-white" />
                                            {events.length > 1 && <p className="text-xs uppercase tracking-[0.06em] opacity-80">{result.guest.eventTitle}</p>}
                                            <p className="text-lg font-black uppercase">
                                                {result.kind === 'ok'
                                                    ? 'Entrada liberada'
                                                    : `Já entrou${resultCheckedAt ? ' às ' + formatInBRT(resultCheckedAt, { hour: '2-digit', minute: '2-digit' }) : ''}`}
                                            </p>
                                        </>
                                    )}
                                    <span className="text-[10px] uppercase tracking-[0.06em] opacity-80">Toque para ler o próximo</span>
                                </button>
                            )}
                        </div>
                        <div className="p-3 flex justify-center">
                            <Button variant="ghost" size="sm" onClick={() => setMode('search')} className="text-xs uppercase tracking-[0.06em] text-zinc-400">
                                <CameraOff className="mr-2 h-4 w-4" /> Sem QR? Digitar o nome
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            ) : mode === 'search' ? (
                <div className="space-y-3">
                    <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                        <Input
                            autoFocus
                            placeholder="Digite o nome da pessoa..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="h-14 pl-11 rounded-full text-base"
                        />
                    </div>

                    {search.trim().length < 2 ? (
                        <p className="text-center text-xs text-muted-foreground py-4 uppercase tracking-[0.06em]">
                            Digite pelo menos 2 letras · busca em todas as listas
                        </p>
                    ) : filtered.length === 0 ? (
                        <p className="text-center text-sm text-muted-foreground py-6">Nenhum nome encontrado nas listas.</p>
                    ) : (
                        renderGroups(filtered)
                    )}

                    <div className="flex justify-center">
                        <Button variant="ghost" size="sm" onClick={() => setMode('scan')} className="text-xs uppercase tracking-[0.06em] text-zinc-400">
                            <Camera className="mr-2 h-4 w-4" /> Voltar a ler QR code
                        </Button>
                    </div>
                </div>
            ) : (
                <div className="space-y-3">
                    {/* Filtro: falta entrar / já entraram / todos */}
                    <div className="flex gap-2">
                        {([
                            { id: 'pending', label: `Falta entrar (${visibleGuests.length - checkedInCount})` },
                            { id: 'in', label: `Entraram (${checkedInCount})` },
                            { id: 'all', label: `Todos (${visibleGuests.length})` },
                        ] as const).map(f => (
                            <button
                                key={f.id}
                                type="button"
                                onClick={() => setStatusFilter(f.id)}
                                className={cn(
                                    'flex-1 rounded-full border h-9 text-[10px] font-black uppercase tracking-wider',
                                    statusFilter === f.id ? 'bg-white text-black border-white' : 'border-zinc-800 text-zinc-400',
                                )}
                            >
                                {f.label}
                            </button>
                        ))}
                    </div>

                    {listed.length === 0 ? (
                        <p className="text-center text-sm text-muted-foreground py-8">
                            {visibleGuests.length === 0
                                ? 'Ainda não há nomes nas listas.'
                                : statusFilter === 'pending' ? 'Todo mundo já entrou! 🎉' : 'Ninguém entrou ainda.'}
                        </p>
                    ) : (
                        renderGroups(listed)
                    )}
                </div>
            )}
        </div>
    );
}
