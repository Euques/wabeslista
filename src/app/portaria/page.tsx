'use client';

import { useCallback, useEffect, useState } from 'react';
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, orderBy, query, Timestamp, where } from 'firebase/firestore';
import { Loader2, LogOut, RefreshCw, ScanLine, ShieldAlert } from 'lucide-react';
import { useAuth, useFirestore, useUser } from '@/firebase';
import type { Event, NightclubProfile, StaffAccess } from '@/types';
import { Button } from '@/components/ui/button';
import { DoorCheckIn } from '@/components/club/door-check-in';
import { formatInBRT } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

type DoorClub = { id: string; name: string; role: 'owner' | 'staff' };

const LAST_CLUB_KEY = 'portaria:lastClub';
// Eventos "da noite": começaram há até 14h ou começam nas próximas 14h.
const WINDOW_BEFORE_MS = 14 * 60 * 60 * 1000;
const WINDOW_AFTER_MS = 14 * 60 * 60 * 1000;

function FullScreen({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex flex-col min-h-screen bg-black text-white items-center justify-center p-6 text-center">
            {children}
        </div>
    );
}

/** Portaria universal: hostess (ou dono) faz check-in em todas as listas dos eventos da noite. */
export default function UniversalDoorPage() {
    const auth = useAuth();
    const firestore = useFirestore();
    const { user, isUserLoading } = useUser();
    const { toast } = useToast();

    const [clubs, setClubs] = useState<DoorClub[] | null>(null);
    const [clubId, setClubId] = useState<string | null>(null);
    const [events, setEvents] = useState<Event[] | null>(null);
    const [isSigningIn, setIsSigningIn] = useState(false);

    const email = user?.email?.toLowerCase() ?? '';

    // Clubes em que este usuário pode trabalhar na portaria
    useEffect(() => {
        if (!firestore || !user) return;
        let cancelled = false;
        setClubs(null);
        (async () => {
            const found: DoorClub[] = [];
            try {
                const own = await getDoc(doc(firestore, 'nightclubProfiles', user.uid));
                if (own.exists()) found.push({ id: own.id, name: (own.data() as NightclubProfile).name, role: 'owner' });
            } catch (e) {
                console.error('Erro ao verificar clube próprio:', e);
            }
            if (email && user.emailVerified) {
                try {
                    const snap = await getDocs(query(collection(firestore, 'staffAccess'), where('email', '==', email)));
                    snap.docs.forEach(d => {
                        const a = d.data() as StaffAccess;
                        if (!found.some(c => c.id === a.clubId)) found.push({ id: a.clubId, name: a.clubName, role: 'staff' });
                    });
                } catch (e) {
                    console.error('Erro ao buscar acessos de portaria:', e);
                }
            }
            if (cancelled) return;
            setClubs(found);
            const last = localStorage.getItem(LAST_CLUB_KEY);
            setClubId(found.find(c => c.id === last)?.id ?? found[0]?.id ?? null);
        })();
        return () => { cancelled = true; };
    }, [firestore, user, email]);

    // Eventos da noite do clube escolhido
    const loadEvents = useCallback(async () => {
        if (!firestore || !clubId) return;
        setEvents(null);
        try {
            const now = Date.now();
            const snap = await getDocs(query(
                collection(firestore, 'nightclubProfiles', clubId, 'agenda'),
                where('date', '>=', Timestamp.fromMillis(now - WINDOW_BEFORE_MS)),
                where('date', '<=', Timestamp.fromMillis(now + WINDOW_AFTER_MS)),
                orderBy('date', 'asc'),
            ));
            setEvents(snap.docs.map(d => ({ ...(d.data() as Event), id: d.id })));
        } catch (e) {
            console.error('Erro ao carregar eventos:', e);
            setEvents([]);
            toast({ variant: 'destructive', title: 'Erro ao carregar os eventos de hoje' });
        }
    }, [firestore, clubId, toast]);

    useEffect(() => {
        if (clubId) {
            localStorage.setItem(LAST_CLUB_KEY, clubId);
            loadEvents();
        }
    }, [clubId, loadEvents]);

    const handleGoogle = async () => {
        setIsSigningIn(true);
        try {
            await signInWithPopup(auth, new GoogleAuthProvider());
        } catch (e: any) {
            if (e?.code !== 'auth/popup-closed-by-user') {
                toast({ variant: 'destructive', title: 'Não foi possível entrar', description: e?.message });
            }
        } finally {
            setIsSigningIn(false);
        }
    };

    if (isUserLoading || (user && clubs === null)) {
        return <FullScreen><Loader2 className="w-10 h-10 animate-spin text-primary" /></FullScreen>;
    }

    if (!user) {
        return (
            <FullScreen>
                <div className="w-full max-w-sm space-y-6">
                    <ScanLine className="w-14 h-14 mx-auto text-primary" />
                    <div className="space-y-2">
                        <h1 className="text-3xl font-black uppercase tracking-tighter">Portaria</h1>
                        <p className="text-zinc-400 text-sm">
                            Entre com a conta Google que o dono do clube liberou para a portaria.
                        </p>
                    </div>
                    <Button onClick={handleGoogle} disabled={isSigningIn} className="w-full h-14 rounded-full bg-white text-black hover:bg-zinc-200 font-black uppercase tracking-widest text-xs">
                        {isSigningIn ? <Loader2 className="animate-spin" /> : 'Entrar com Google'}
                    </Button>
                </div>
            </FullScreen>
        );
    }

    if (!clubs || clubs.length === 0) {
        return (
            <FullScreen>
                <div className="w-full max-w-sm space-y-5">
                    <ShieldAlert className="w-14 h-14 mx-auto text-amber-400" />
                    <h1 className="text-2xl font-black uppercase tracking-tighter">Acesso não liberado</h1>
                    <p className="text-zinc-400 text-sm">
                        O e-mail <span className="text-white font-bold">{user.email}</span> ainda não tem acesso à portaria.
                        Peça ao dono do clube para cadastrá-lo em <span className="text-white">Lista de Convidados → Equipe da portaria</span>.
                    </p>
                    {!user.emailVerified && (
                        <p className="text-amber-300 text-xs">Use o botão “Entrar com Google”: o acesso da portaria exige uma conta Google.</p>
                    )}
                    <Button variant="outline" onClick={() => signOut(auth)} className="w-full rounded-full border-zinc-800">
                        <LogOut className="mr-2 h-4 w-4" /> Sair e entrar com outra conta
                    </Button>
                </div>
            </FullScreen>
        );
    }

    const club = clubs.find(c => c.id === clubId) ?? clubs[0];

    return (
        <div className="flex flex-col min-h-screen bg-black text-white">
            <header className="border-b border-white/5">
                <div className="container mx-auto max-w-xl px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-[9px] font-black uppercase tracking-[0.3em] text-primary">Portaria</p>
                        {clubs.length > 1 ? (
                            <select
                                value={club.id}
                                onChange={(e) => setClubId(e.target.value)}
                                className="bg-transparent text-lg font-black uppercase tracking-tight outline-none max-w-full"
                            >
                                {clubs.map(c => <option key={c.id} value={c.id} className="bg-black">{c.name}</option>)}
                            </select>
                        ) : (
                            <p className="text-lg font-black uppercase tracking-tight truncate">{club.name}</p>
                        )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                        <Button variant="ghost" size="icon" onClick={loadEvents} aria-label="Atualizar eventos" className="rounded-full">
                            <RefreshCw className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => signOut(auth)} aria-label="Sair" className="rounded-full">
                            <LogOut className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </header>

            <main className="flex-1 container mx-auto max-w-xl p-4 space-y-5">
                {events === null ? (
                    <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
                ) : events.length === 0 ? (
                    <div className="text-center py-16 space-y-2">
                        <p className="text-lg font-black uppercase tracking-tight">Nenhum evento hoje</p>
                        <p className="text-sm text-zinc-500">A portaria mostra os eventos que começam ou começaram nas últimas/próximas 14 horas.</p>
                    </div>
                ) : (
                    <>
                        <div className="space-y-1">
                            {events.map(e => (
                                <p key={e.id} className="text-sm font-black uppercase tracking-tight">
                                    {e.title}
                                    <span className="ml-2 text-[10px] font-bold text-zinc-500 tracking-widest">
                                        {formatInBRT(e.date, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                </p>
                            ))}
                        </div>
                        <DoorCheckIn key={club.id} clubId={club.id} events={events} />
                    </>
                )}
            </main>

            <footer className="py-4 text-center text-[10px] text-zinc-600 uppercase tracking-widest">
                {user.email} · {club.role === 'owner' ? 'dono' : 'hostess'}
            </footer>
        </div>
    );
}
