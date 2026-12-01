'use client';

import { useMemoFirebase, useCollection, useUser, useFirestore, useDoc } from '@/firebase';
import { doc, collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { useRouter, useParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, ArrowLeft, Search, CheckCircle2, Circle, XCircle, AlertTriangle, Camera, CameraOff } from 'lucide-react';
import { Header } from '@/components/header';
import type { Event, Guest, GuestList } from '@/types';
import { parseGuestQrValue } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { formatInBRT, getSafeDate } from '@/lib/utils';
import { normalizeForSearch, setGuestCheckIn } from '@/lib/guest-list';

// A câmera só existe no navegador
const Scanner = dynamic(() => import('@yudiel/react-qr-scanner').then(m => m.Scanner), { ssr: false });

type GuestWithList = Guest & { listId: string; listTitle: string };

type ScanResult =
    | { kind: 'ok'; guest: GuestWithList }
    | { kind: 'already'; guest: GuestWithList }
    | { kind: 'invalid'; message: string };

export default function DoorCheckInPage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const router = useRouter();
    const { eventId } = useParams();
    const { toast } = useToast();

    const [cameraOn, setCameraOn] = useState(true);
    const [result, setResult] = useState<ScanResult | null>(null);
    const [search, setSearch] = useState('');
    const [busyId, setBusyId] = useState<string | null>(null);
    const [guestsByList, setGuestsByList] = useState<Record<string, Guest[]>>({});
    const processingRef = useRef(false);

    useEffect(() => {
        if (!isUserLoading && !user) router.push('/login');
    }, [user, isUserLoading, router]);

    const eventRef = useMemoFirebase(() => {
        if (!user || !firestore || !eventId) return null;
        return doc(firestore, 'nightclubProfiles', user.uid, 'agenda', eventId as string);
    }, [user, firestore, eventId]);
    const { data: event } = useDoc<Event>(eventRef);

    const listsQuery = useMemoFirebase(() => {
        if (!firestore || !user?.uid || !eventId) return null;
        return query(collection(firestore, 'nightclubProfiles', user.uid, 'agenda', eventId as string, 'guestLists'), orderBy('createdAt', 'desc'));
    }, [firestore, user?.uid, eventId]);
    const { data: lists, isLoading: areListsLoading } = useCollection<GuestList>(listsQuery);

    // Acompanha em tempo real os nomes de todas as listas do evento
    const listIdsKey = (lists || []).map(l => l.id).join(',');
    useEffect(() => {
        if (!firestore || !user?.uid || !eventId || !listIdsKey) return;
        const unsubs = listIdsKey.split(',').map(listId =>
            onSnapshot(
                collection(firestore, 'nightclubProfiles', user.uid, 'agenda', eventId as string, 'guestLists', listId, 'guests'),
                snap => {
                    setGuestsByList(prev => ({
                        ...prev,
                        [listId]: snap.docs.map(d => ({ ...(d.data() as Guest), id: d.id })),
                    }));
                },
                err => console.error('Erro ao carregar nomes:', err),
            ),
        );
        return () => unsubs.forEach(u => u());
    }, [firestore, user?.uid, eventId, listIdsKey]);

    const allGuests: GuestWithList[] = useMemo(() => {
        const titles = new Map((lists || []).map(l => [l.id, l.title]));
        return Object.entries(guestsByList)
            .filter(([listId]) => titles.has(listId))
            .flatMap(([listId, guests]) => guests.map(g => ({ ...g, listId, listTitle: titles.get(listId) || '' })))
            .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    }, [guestsByList, lists]);

    const checkedInCount = allGuests.filter(g => g.checkedIn).length;

    const filtered = useMemo(() => {
        const term = normalizeForSearch(search);
        if (term.length < 2) return [];
        return allGuests.filter(g => normalizeForSearch(g.name).includes(term)).slice(0, 50);
    }, [allGuests, search]);

    const doCheckIn = useCallback(async (guest: GuestWithList, checkedIn: boolean) => {
        if (!firestore || !user?.uid) return false;
        setBusyId(guest.id);
        try {
            await setGuestCheckIn(firestore, user.uid, eventId as string, guest.listId, guest.id, checkedIn);
            return true;
        } catch (e) {
            console.error(e);
            toast({ variant: 'destructive', title: 'Erro ao registrar entrada' });
            return false;
        } finally {
            setBusyId(null);
        }
    }, [firestore, user?.uid, eventId, toast]);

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
            if (parsed.eventId !== eventId) {
                setResult({ kind: 'invalid', message: 'Este QR code é de outro evento.' });
                return;
            }
            const guest = allGuests.find(g => g.id === parsed.guestId && g.listId === parsed.listId);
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
    }, [allGuests, eventId, doCheckIn, result]);

    // Volta a ler automaticamente depois de alguns segundos
    useEffect(() => {
        if (!result) return;
        const t = setTimeout(() => setResult(null), result.kind === 'ok' ? 2500 : 4000);
        return () => clearTimeout(t);
    }, [result]);

    if (isUserLoading || areListsLoading) {
        return (
            <div className="flex flex-col min-h-screen bg-background">
                <Header />
                <div className="flex-1 flex justify-center items-center"><Loader2 className="w-12 h-12 animate-spin text-primary" /></div>
            </div>
        );
    }

    return (
        <div className="flex flex-col min-h-screen bg-background text-white">
            <Header />
            <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-6 max-w-xl">
                <Button variant="ghost" onClick={() => router.push(`/admin/listas/${eventId}`)}>
                    <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para as listas
                </Button>

                <div>
                    <p className="text-muted-foreground text-xs uppercase tracking-widest">Portaria</p>
                    <h1 className="text-3xl font-black uppercase tracking-tighter">{event?.title}</h1>
                    <p className="text-xs text-muted-foreground font-black uppercase tracking-widest mt-1">
                        {checkedInCount} de {allGuests.length} nomes já entraram
                    </p>
                </div>

                <Card className="bg-card border-zinc-800 overflow-hidden">
                    <CardContent className="p-0">
                        <div className="relative aspect-square w-full bg-black">
                            {cameraOn ? (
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
                            ) : (
                                <div className="absolute inset-0 flex flex-col items-center justify-center text-zinc-500 gap-2">
                                    <CameraOff className="w-10 h-10" />
                                    <span className="text-xs uppercase tracking-widest">Câmera desligada</span>
                                </div>
                            )}

                            {result && (
                                <button
                                    type="button"
                                    onClick={() => setResult(null)}
                                    className={`absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center ${
                                        result.kind === 'ok' ? 'bg-green-600/95' : result.kind === 'already' ? 'bg-amber-500/95' : 'bg-red-600/95'
                                    }`}
                                >
                                    {result.kind === 'ok' && <CheckCircle2 className="w-20 h-20" />}
                                    {result.kind === 'already' && <AlertTriangle className="w-20 h-20" />}
                                    {result.kind === 'invalid' && <XCircle className="w-20 h-20" />}
                                    {result.kind === 'invalid' ? (
                                        <p className="text-xl font-black uppercase">{result.message}</p>
                                    ) : (
                                        <>
                                            <p className="text-2xl font-black uppercase tracking-tight">{result.guest.name}</p>
                                            <p className="text-sm font-bold uppercase tracking-widest">{result.guest.listTitle}</p>
                                            <p className="text-lg font-black uppercase">
                                                {result.kind === 'ok'
                                                    ? 'Entrada liberada'
                                                    : `Já entrou${getSafeDate(result.guest.checkedInAt as any) ? ' às ' + formatInBRT(result.guest.checkedInAt, { hour: '2-digit', minute: '2-digit' }) : ''}`}
                                            </p>
                                        </>
                                    )}
                                    <span className="text-[10px] uppercase tracking-widest opacity-80">Toque para ler o próximo</span>
                                </button>
                            )}
                        </div>
                        <div className="p-3 flex justify-center">
                            <Button variant="ghost" size="sm" onClick={() => { setCameraOn(v => !v); setResult(null); }} className="text-xs uppercase tracking-widest">
                                {cameraOn ? <><CameraOff className="mr-2 h-4 w-4" /> Desligar câmera</> : <><Camera className="mr-2 h-4 w-4" /> Ligar câmera</>}
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                <div className="space-y-3">
                    <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                        <Input
                            placeholder="Sem QR? Busque pelo nome..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="h-12 pl-11 bg-black border-zinc-800 rounded-full"
                        />
                    </div>

                    {search.trim().length >= 2 && (
                        filtered.length === 0 ? (
                            <p className="text-center text-sm text-muted-foreground py-6">Nenhum nome encontrado nas listas deste evento.</p>
                        ) : (
                            <Card className="bg-card border-zinc-800">
                                <CardContent className="p-0 divide-y divide-zinc-800">
                                    {filtered.map(guest => (
                                        <div key={`${guest.listId}-${guest.id}`} className="flex items-center gap-3 px-4 py-3">
                                            <div className="flex-1 min-w-0">
                                                <p className={`font-bold uppercase tracking-tight truncate ${guest.checkedIn ? 'text-green-400' : ''}`}>{guest.name}</p>
                                                <p className="text-[10px] text-zinc-500 uppercase tracking-widest">{guest.listTitle}</p>
                                            </div>
                                            <Button
                                                size="sm"
                                                variant={guest.checkedIn ? 'secondary' : 'default'}
                                                disabled={busyId === guest.id}
                                                onClick={() => doCheckIn(guest, !guest.checkedIn)}
                                                className="rounded-full text-[10px] uppercase font-black tracking-widest"
                                            >
                                                {guest.checkedIn
                                                    ? <><CheckCircle2 className="mr-1.5 h-3.5 w-3.5 text-green-400" /> Entrou</>
                                                    : <><Circle className="mr-1.5 h-3.5 w-3.5" /> Dar entrada</>}
                                            </Button>
                                        </div>
                                    ))}
                                </CardContent>
                            </Card>
                        )
                    )}
                </div>
            </main>
        </div>
    );
}
