'use client';

import { useCallback, useEffect, useState } from 'react';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, limit, orderBy, query, Timestamp, where } from 'firebase/firestore';
import { ArrowLeft, CalendarDays, Eye, EyeOff, Loader2, LogIn, LogOut, ScanLine, ShieldAlert } from 'lucide-react';
import { useAuth, useFirestore, useUser } from '@/firebase';
import type { Event, NightclubProfile, StaffAccess } from '@/types';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { DoorCheckIn } from '@/components/club/door-check-in';
import { DashedDivider, MenuButton, SectionTitle } from '@/components/club/menu-button';
import { useClubBySlug } from '@/hooks/use-club-by-slug';
import { formatEventDateBRT, formatInBRT, getSafeDate } from '@/lib/utils';
import { hostessEmail, normalizeHostessLogin } from '@/lib/staff';
import { Header } from '@/components/header';
import { ClubFooter, WabesSignature } from '@/components/club/club-footer';
import { getClubPagePath } from '@/lib/guest-list';
import { isPlatformSuperAdmin } from '@/lib/super-admin';

/** producerUid: portaria só com os eventos desse produtor (o próprio produtor ou uma hostess dele) */
type DoorClub = { id: string; name: string; role: 'owner' | 'staff' | 'producer'; producerUid?: string };

// Festas que aparecem para escolher: começaram há até 14h ou ainda vão acontecer
const SINCE_MS = 14 * 60 * 60 * 1000;

/** Cabeçalho (com o menu do clube) e rodapé do clube em volta da portaria. */
function DoorLayout({ profile, children }: { profile: NightclubProfile | null; children: React.ReactNode }) {
    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);
    return (
        <div className="flex min-h-screen flex-col bg-black text-white">
            {profile?.slug ? (
                <Header
                    title={profile.name.toUpperCase()}
                    backUrl={getClubPagePath(profile.slug, '', hostname)}
                    clubSlug={profile.slug}
                />
            ) : (
                <Header />
            )}
            <div className="flex flex-1 flex-col">{children}</div>
            {profile ? <ClubFooter club={profile} /> : <WabesSignature className="py-8" />}
        </div>
    );
}

function Screen({ profile, children }: { profile: NightclubProfile | null; children: React.ReactNode }) {
    return (
        <DoorLayout profile={profile}>
            <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-10">{children}</main>
        </DoorLayout>
    );
}

/** Portaria da hostess: login e senha → escolher a festa → check-in geral das listas. */
export default function DoorPage() {
    const auth = useAuth();
    const firestore = useFirestore();
    const { user, isUserLoading } = useUser();

    // Clube vindo do menu (?clube=<slug>)
    const [slug, setSlug] = useState<string | undefined>(undefined);
    const [slugRead, setSlugRead] = useState(false);
    useEffect(() => {
        setSlug(new URLSearchParams(window.location.search).get('clube') || undefined);
        setSlugRead(true);
    }, []);
    const { club: loginClub, isLoading: isLoginClubLoading } = useClubBySlug(slug);

    // Formulário de login
    const [login, setLogin] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loginError, setLoginError] = useState('');
    const [isSigningIn, setIsSigningIn] = useState(false);

    // Depois de logado
    const [clubs, setClubs] = useState<DoorClub[] | null>(null);
    const [clubId, setClubId] = useState<string | null>(null);
    const [events, setEvents] = useState<Event[] | null>(null);
    const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!loginClub) return;
        setLoginError('');
        setIsSigningIn(true);
        try {
            await signInWithEmailAndPassword(auth, hostessEmail(login, loginClub.id), password);
            setPassword('');
        } catch (err: any) {
            const code = err?.code as string | undefined;
            setLoginError(
                code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found' || code === 'auth/invalid-email'
                    ? 'Login ou senha incorretos.'
                    : code === 'auth/too-many-requests'
                        ? 'Muitas tentativas. Aguarde um pouco e tente de novo.'
                        : 'Não foi possível entrar. Verifique a conexão.',
            );
        } finally {
            setIsSigningIn(false);
        }
    };

    // Clubes em que este usuário trabalha na portaria (dono, hostess por login, ou acesso antigo por Google)
    useEffect(() => {
        if (!firestore || !user) { setClubs(null); return; }
        let cancelled = false;
        (async () => {
            const found: DoorClub[] = [];
            const add = (c: DoorClub) => { if (!found.some(x => x.id === c.id)) found.push(c); };
            // Super admin com uma casa aberta pelo painel dele
            try {
                const supportId = localStorage.getItem('club-admin:super');
                if (supportId && await isPlatformSuperAdmin(firestore, user)) {
                    const c = await getDoc(doc(firestore, 'nightclubProfiles', supportId));
                    if (c.exists()) add({ id: c.id, name: (c.data() as NightclubProfile).name, role: 'owner' });
                }
            } catch {}
            // Casas que a conta administra: a antiga (ID = conta) e as em que o super admin a pôs como dono
            try {
                const own = await getDoc(doc(firestore, 'nightclubProfiles', user.uid));
                const data = own.data() as (NightclubProfile & { adminUids?: string[] }) | undefined;
                if (own.exists() && data && (!data.adminUids || data.adminUids.includes(user.uid))) add({ id: own.id, name: data.name, role: 'owner' });
            } catch {}
            try {
                const snap = await getDocs(query(collection(firestore, 'nightclubProfiles'), where('adminUids', 'array-contains', user.uid)));
                snap.docs.forEach(d => add({ id: d.id, name: (d.data() as NightclubProfile).name, role: 'owner' }));
            } catch {}
            try {
                const snap = await getDocs(query(collection(firestore, 'staffAccess'), where('uid', '==', user.uid)));
                snap.docs.forEach(d => { const a = d.data() as StaffAccess; add({ id: a.clubId, name: a.clubName, role: 'staff', ...(a.producerUid ? { producerUid: a.producerUid } : {}) }); });
            } catch (e) { console.error('Erro ao buscar acessos:', e); }
            // Casas em que a conta é produtora: só os eventos dela
            try {
                const acc = await getDoc(doc(firestore, 'accounts', user.uid));
                const producerOf = (acc.data()?.producerOf as string[] | undefined) || [];
                await Promise.all(producerOf.filter(id => !found.some(x => x.id === id)).map(async id => {
                    const [p, c] = await Promise.all([
                        getDoc(doc(firestore, 'nightclubProfiles', id, 'producers', user.uid)),
                        getDoc(doc(firestore, 'nightclubProfiles', id)),
                    ]);
                    if (p.exists() && c.exists()) add({ id, name: (c.data() as NightclubProfile).name, role: 'producer', producerUid: user.uid });
                }));
            } catch {}
            const email = user.email?.toLowerCase();
            if (email && user.emailVerified) {
                try {
                    const snap = await getDocs(query(collection(firestore, 'staffAccess'), where('email', '==', email)));
                    snap.docs.forEach(d => { const a = d.data() as StaffAccess; add({ id: a.clubId, name: a.clubName, role: 'staff' }); });
                } catch {}
            }
            if (cancelled) return;
            setClubs(found);
            // Prefere o clube do menu de onde a hostess veio
            setClubId(found.find(c => c.id === loginClub?.id)?.id ?? found[0]?.id ?? null);
        })();
        return () => { cancelled = true; };
    }, [firestore, user, loginClub?.id]);

    const producerFilter = clubs?.find(c => c.id === clubId)?.producerUid;
    const loadEvents = useCallback(async () => {
        if (!firestore || !clubId) return;
        setEvents(null);
        try {
            const snap = await getDocs(query(
                collection(firestore, 'nightclubProfiles', clubId, 'agenda'),
                where('date', '>=', Timestamp.fromMillis(Date.now() - SINCE_MS)),
                orderBy('date', 'asc'),
                limit(producerFilter ? 60 : 20),
            ));
            const all = snap.docs.map(d => ({ ...(d.data() as Event), id: d.id }));
            setEvents(producerFilter ? all.filter(ev => ev.producerUid === producerFilter) : all);
        } catch (e) {
            console.error('Erro ao carregar festas:', e);
            setEvents([]);
        }
    }, [firestore, clubId, producerFilter]);

    useEffect(() => {
        setSelectedEvent(null);
        if (clubId) loadEvents();
    }, [clubId, loadEvents]);

    // Perfil do clube (cabeçalho, menu e rodapé): o da festa escolhida ou o do menu de onde veio
    const [activeProfile, setActiveProfile] = useState<NightclubProfile | null>(null);
    useEffect(() => {
        if (!firestore || !user || !clubId) { setActiveProfile(null); return; }
        if (loginClub?.id === clubId) { setActiveProfile(loginClub); return; }
        let cancelled = false;
        getDoc(doc(firestore, 'nightclubProfiles', clubId))
            .then(snap => { if (!cancelled) setActiveProfile(snap.exists() ? { ...(snap.data() as NightclubProfile), id: snap.id } : null); })
            .catch(() => {});
        return () => { cancelled = true; };
    }, [firestore, user, clubId, loginClub]);
    const profile = (user ? activeProfile : null) ?? loginClub ?? null;

    const handleLogout = async () => {
        setSelectedEvent(null);
        setClubs(null);
        await signOut(auth);
    };

    // --- Carregando ---
    if (isUserLoading || !slugRead || (user && clubs === null) || (!user && slug && isLoginClubLoading)) {
        return <Screen profile={profile}><Loader2 className="mx-auto h-8 w-8 animate-spin text-zinc-500" /></Screen>;
    }

    // --- Login ---
    if (!user) {
        if (!slug || !loginClub) {
            return (
                <Screen profile={profile}>
                    <div className="space-y-5 text-center">
                        <ScanLine className="mx-auto h-10 w-10 text-zinc-500" strokeWidth={1.5} />
                        <h1 className="text-xl font-semibold uppercase tracking-[0.06em]">Portaria</h1>
                        <p className="text-sm text-zinc-400">
                            Abra a página do clube, toque no menu <span className="text-white">☰</span> e escolha <span className="text-white">Adm hostess</span>.
                        </p>
                        <MenuButton label="Sou o dono do clube" icon={LogIn} href="/login" variant="outline" />
                    </div>
                </Screen>
            );
        }
        return (
            <Screen profile={profile}>
                <div className="space-y-6">
                    <div className="flex flex-col items-center gap-3 text-center">
                        <Avatar className="h-16 w-16 border border-white/15">
                            <AvatarImage src={loginClub.profilePictureUrl} className="object-cover" />
                            <AvatarFallback className="bg-zinc-800 font-black">{loginClub.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <p className="text-lg uppercase tracking-[0.06em]">{loginClub.name}</p>
                    </div>
                    <DashedDivider />
                    <SectionTitle>Área da hostess</SectionTitle>
                    <form onSubmit={handleLogin} className="space-y-3">
                        <Input
                            autoComplete="username"
                            autoCapitalize="none"
                            autoCorrect="off"
                            placeholder="Login"
                            value={login}
                            onChange={(e) => setLogin(normalizeHostessLogin(e.target.value))}
                            className="h-14 rounded-full px-6 text-base"
                        />
                        <div className="relative">
                            <Input
                                type={showPassword ? 'text' : 'password'}
                                autoComplete="current-password"
                                placeholder="Senha"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="h-14 rounded-full px-6 pr-14 text-base"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(v => !v)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-2 text-zinc-500 hover:bg-white/10 hover:text-white"
                                aria-label={showPassword ? 'Esconder senha' : 'Mostrar senha'}
                            >
                                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                        </div>
                        {loginError && <p className="text-center text-sm text-red-400">{loginError}</p>}
                        <MenuButton
                            type="submit"
                            variant="solid"
                            label="Entrar"
                            icon={isSigningIn ? Loader2 : LogIn}
                            disabled={isSigningIn || !login || !password}
                            className={isSigningIn ? '[&_svg]:animate-spin' : undefined}
                        />
                    </form>
                    <p className="text-center text-[11px] text-zinc-500">O login e a senha são criados pelo administrador do clube.</p>
                </div>
            </Screen>
        );
    }

    // --- Sem acesso ---
    if (!clubs || clubs.length === 0) {
        return (
            <Screen profile={profile}>
                <div className="space-y-5 text-center">
                    <ShieldAlert className="mx-auto h-10 w-10 text-amber-400" strokeWidth={1.5} />
                    <h1 className="text-xl font-semibold uppercase tracking-[0.06em]">Acesso não liberado</h1>
                    <p className="text-sm text-zinc-400">Esta conta não tem acesso à portaria. Peça um login ao administrador do clube.</p>
                    <MenuButton label="Sair" icon={LogOut} onClick={handleLogout} variant="outline" />
                </div>
            </Screen>
        );
    }

    const club = clubs.find(c => c.id === clubId) ?? clubs[0];

    return (
        <DoorLayout profile={profile}>
            <div className="sticky top-0 z-20 border-y bg-black/95 backdrop-blur">
                <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-2">
                        {selectedEvent && (
                            <button
                                type="button"
                                onClick={() => setSelectedEvent(null)}
                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-white/10 active:scale-95"
                                aria-label="Trocar festa"
                            >
                                <ArrowLeft className="h-5 w-5" />
                            </button>
                        )}
                        <div className="min-w-0">
                            <p className="text-[10px] uppercase tracking-[0.06em] text-zinc-500">Portaria · {club.role === 'owner' ? 'Dono do clube' : club.role === 'producer' ? 'Produtor' : 'Hostess'}</p>
                            <p className="truncate text-base font-semibold uppercase tracking-[0.08em]">
                                {selectedEvent ? selectedEvent.title : 'Escolha a festa'}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="flex h-10 shrink-0 items-center gap-2 rounded-full px-3 text-[11px] uppercase tracking-[0.06em] text-zinc-300 hover:bg-white/10 active:scale-95"
                    >
                        <LogOut className="h-4 w-4" /> Sair
                    </button>
                </div>
            </div>

            <main className="mx-auto w-full max-w-xl flex-1 space-y-5 p-4">
                {clubs.length > 1 && !selectedEvent && (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                        {clubs.map(c => (
                            <button
                                key={c.id}
                                type="button"
                                onClick={() => setClubId(c.id)}
                                className={`h-9 shrink-0 rounded-full border px-4 text-[11px] uppercase tracking-[0.06em] ${c.id === club.id ? 'border-white bg-white text-black' : 'border-white/20 text-zinc-300'}`}
                            >
                                {c.name}
                            </button>
                        ))}
                    </div>
                )}

                {selectedEvent ? (
                    <DoorCheckIn key={selectedEvent.id} clubId={club.id} events={[selectedEvent]} />
                ) : events === null ? (
                    <div className="flex justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-zinc-500" /></div>
                ) : events.length === 0 ? (
                    <div className="space-y-2 py-16 text-center">
                        <CalendarDays className="mx-auto h-10 w-10 text-zinc-600" strokeWidth={1.5} />
                        <p className="text-sm uppercase tracking-[0.06em] text-zinc-400">Nenhuma festa agendada</p>
                    </div>
                ) : (
                    <section className="space-y-3">
                        <SectionTitle>Escolha a festa para o check-in</SectionTitle>
                        {events.map(ev => {
                            const date = getSafeDate(ev.date);
                            const isTonight = !!date && Math.abs(date.getTime() - Date.now()) < SINCE_MS;
                            return (
                                <MenuButton
                                    key={ev.id}
                                    label={ev.title}
                                    hint={`${isTonight ? 'Hoje · ' : ''}${date ? formatEventDateBRT(date) : ''}`}
                                    icon={ScanLine}
                                    onClick={() => setSelectedEvent(ev)}
                                    variant={isTonight ? 'solid' : 'default'}
                                />
                            );
                        })}
                    </section>
                )}
            </main>
        </DoorLayout>
    );
}
