'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { collection, doc, getDoc, getDocs, limit, orderBy, query, Timestamp, where } from 'firebase/firestore';
import { ChevronRight, LayoutDashboard, Loader2, LogOut, Megaphone, Pencil, QrCode, ShieldCheck, Store, Ticket, UsersRound } from 'lucide-react';
import { useAuth, useFirestore } from '@/firebase';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { MenuButton, SectionTitle } from '@/components/club/menu-button';
import { ROLE_LABELS, useAccount, promoterLinks } from '@/lib/roles';
import { isPlatformSuperAdmin } from '@/lib/super-admin';
import { crossClubHref, getClubPagePath } from '@/lib/guest-list';
import { EVENT_QUERY_LOOKBACK_MS, formatEventDateBRT, formatInBRT, getSafeDate, isEventOver } from '@/lib/utils';
import type { Event, NightclubProfile } from '@/types';
import { useManagedClub } from '@/hooks/use-managed-club';

interface TicketRow {
    id: string;
    clubId: string;
    clubSlug: string;
    clubName: string;
    eventId: string;
    eventTitle: string;
    eventDate: unknown;
    listId: string;
    guestId: string;
    name: string;
}

type HouseRow = { club: NightclubProfile; relation: string; href: string };

/**
 * Página do usuário (toque no cartão do topo do menu): foto, apelido, status da conta,
 * as casas ligadas a ele (a casa do dono, a do promoter, as que o cliente frequenta pelas listas),
 * os próximos ingressos e os atalhos. "Editar meus dados" leva para /perfil/editar.
 */
export default function ProfileHomePage() {
    const { user, account, role, isLoading } = useAccount();
    // Casas que a conta administra (a dela e as que o super admin passou para ela)
    const { clubs: managedClubs, isLoading: isClubsLoading } = useManagedClub();
    const firestore = useFirestore();
    const auth = useAuth();
    const router = useRouter();
    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);

    useEffect(() => {
        if (isLoading) return;
        if (!user) router.push('/login');
        else if (role === 'staff') router.push('/portaria');
    }, [isLoading, user, role, router]);

    const [isSuper, setIsSuper] = useState(false);
    useEffect(() => {
        if (firestore && user) isPlatformSuperAdmin(firestore, user).then(setIsSuper);
    }, [firestore, user]);

    // Casas ligadas à conta e ingressos (cliente)
    const [houses, setHouses] = useState<HouseRow[] | null>(null);
    const [ownClub, setOwnClub] = useState<NightclubProfile | null>(null);
    const [tickets, setTickets] = useState<TicketRow[]>([]);
    useEffect(() => {
        if (!firestore || !user || !role || role === 'staff' || isClubsLoading) return;
        let cancelled = false;
        (async () => {
            const getClub = async (id: string) => {
                const snap = await getDoc(doc(firestore, 'nightclubProfiles', id)).catch(() => null);
                return snap?.exists() ? ({ ...(snap.data() as NightclubProfile), id: snap.id }) : null;
            };
            const rows: HouseRow[] = [];
            managedClubs.forEach(c => {
                if (c.slug) rows.push({ club: c, relation: c.myRole === 'manager' ? 'Você é gerente' : 'Você é dono', href: crossClubHref(c, '', hostname || undefined) });
            });
            if (!cancelled) setOwnClub(managedClubs[0] || null);
            for (const link of promoterLinks(account)) {
                const c = await getClub(link.clubId);
                if (c?.slug && !rows.some(r => r.club.id === c.id)) rows.push({ club: c, relation: 'Você é promoter', href: '/promoter' });
            }
            let list: TicketRow[] = [];
            if (role === 'client') {
                const snap = await getDocs(query(collection(firestore, 'accounts', user.uid, 'tickets'), orderBy('createdAt', 'desc'))).catch(() => null);
                list = snap ? snap.docs.map(d => ({ ...(d.data() as TicketRow), id: d.id })) : [];
                // Casas que o cliente frequenta (pelos nomes nas listas): quantas festas vêm por aí
                // e o link leva ao perfil da casa
                const ids = [...new Set(list.map(t => t.clubId))];
                const since = Timestamp.fromMillis(Date.now() - EVENT_QUERY_LOOKBACK_MS);
                const clubs = await Promise.all(ids.map(async id => {
                    const [c, agenda] = await Promise.all([
                        getClub(id),
                        getDocs(query(collection(firestore, 'nightclubProfiles', id, 'agenda'), where('date', '>=', since), orderBy('date', 'asc'), limit(60))).catch(() => null),
                    ]);
                    const n = agenda ? agenda.docs.filter(d => !isEventOver(d.data() as Event)).length : 0;
                    return c ? { c, n } : null;
                }));
                clubs.forEach(x => {
                    if (!x?.c.slug) return;
                    const { c, n } = x;
                    rows.push({ club: c, relation: n ? `${n} ${n === 1 ? 'evento' : 'eventos'} na agenda` : 'Nenhum evento na agenda', href: crossClubHref(c, '', hostname || undefined) });
                });
            }
            if (!cancelled) { setHouses(rows); setTickets(list); }
        })();
        return () => { cancelled = true; };
    }, [firestore, user, role, account, hostname, managedClubs, isClubsLoading]);

    const upcoming = useMemo(() => {
        const since = Date.now() - 12 * 60 * 60 * 1000;
        return tickets
            .filter(t => (getSafeDate(t.eventDate as never)?.getTime() ?? 0) >= since)
            .sort((a, b) => (getSafeDate(a.eventDate as never)?.getTime() ?? 0) - (getSafeDate(b.eventDate as never)?.getTime() ?? 0));
    }, [tickets]);

    // Próximos ingressos separados por casa (logo das casas que a conta frequenta)
    const upcomingByClub = useMemo(() => {
        const groups: { clubId: string; clubSlug: string; clubName: string; rows: typeof upcoming }[] = [];
        upcoming.slice(0, 5).forEach(t => {
            let g = groups.find(x => x.clubId === t.clubId);
            if (!g) { g = { clubId: t.clubId, clubSlug: t.clubSlug, clubName: t.clubName || '', rows: [] }; groups.push(g); }
            g.rows.push(t);
        });
        return groups;
    }, [upcoming]);
    // Domínio próprio de cada casa: links de ingresso e da casa vão para o endereço certo
    const clubDomains = useMemo(() => {
        const map: Record<string, string> = {};
        (houses || []).forEach(h => { if (h.club.customDomain) map[h.club.id] = h.club.customDomain; });
        return map;
    }, [houses]);
    const clubLogos = useMemo(() => {
        const map: Record<string, string> = {};
        (houses || []).forEach(h => { if (h.club.profilePictureUrl) map[h.club.id] = h.club.profilePictureUrl; });
        return map;
    }, [houses]);

    const shell = (children: React.ReactNode) => (
        <div className="flex min-h-screen flex-col bg-black text-white">
            <Header />
            <main className="container mx-auto w-full max-w-md flex-1 space-y-7 p-4 pt-6">{children}</main>
            <Footer />
        </div>
    );

    if (isLoading || !user || !role || role === 'staff') {
        return shell(<div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-zinc-500" /></div>);
    }

    // Igual ao cartão do menu: sem foto/apelido próprios, usa os da casa (dono) ou os da conta
    const photo = account?.photo || ownClub?.profilePictureUrl || user.photoURL || undefined;
    const name = account?.nickname || account?.name || ownClub?.name || user.displayName || (user.email || '').split('@')[0];
    const created = getSafeDate(account?.createdAt as never) || (user.metadata.creationTime ? new Date(user.metadata.creationTime) : null);
    const status = isSuper ? 'Super admin'
        : managedClubs.some(c => c.myRole === 'owner') ? 'Dono de casa'
        : managedClubs.length ? 'Gerente'
        // Cliente é o padrão de todo mundo: não aparece
        : role === 'client' || role === 'owner' ? ''
        : ROLE_LABELS[role];

    return shell(
        <>
            {/* Cabeçalho do perfil */}
            <section className="flex flex-col items-center gap-3 rounded-3xl bg-card p-6 text-center">
                <Avatar className="h-24 w-24">
                    <AvatarImage src={photo} alt={name} className="object-cover" />
                    <AvatarFallback className="bg-zinc-700 text-2xl font-black">{(name || 'CL').substring(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                    <h1 className="truncate text-2xl font-black uppercase tracking-tight">{name}</h1>
                    <p className="truncate text-sm text-zinc-400">{user.email}</p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                    {status && <span className="rounded-full bg-zinc-300 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.06em] text-black">{status}</span>}
                    {created && (
                        <span className="rounded-full bg-zinc-800 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.06em] text-zinc-300">
                            Desde {formatInBRT(created, { month: 'short', year: 'numeric' })}
                        </span>
                    )}
                </div>
                <a href="/perfil/editar" className="mt-1 inline-flex h-10 items-center gap-2 rounded-full bg-zinc-700 px-5 text-[11px] font-bold uppercase tracking-[0.06em] hover:bg-zinc-600">
                    <Pencil className="h-4 w-4" /> Editar meus dados
                </a>
            </section>

            {/* Próximos ingressos (cliente) */}
            {role === 'client' && upcoming.length > 0 && (
                <section className="space-y-3">
                    <SectionTitle>Próximos ingressos</SectionTitle>
                    {/* Separados por casa: logo e nome da casa, quantos nomes na outra ponta */}
                    {upcomingByClub.map(g => (
                    <div key={g.clubId || g.clubSlug} className="space-y-2">
                        <a href={crossClubHref({ slug: g.clubSlug, customDomain: clubDomains[g.clubId] }, '', hostname)} className="flex items-center gap-2.5 px-1">
                            {clubLogos[g.clubId] ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={clubLogos[g.clubId]} alt="" className="h-7 w-7 rounded-full object-cover ring-1 ring-white/15" />
                            ) : (
                                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-800 text-[9px] font-black">{(g.clubName || '?').substring(0, 2).toUpperCase()}</span>
                            )}
                            <span className="min-w-0 flex-1 truncate text-sm font-bold uppercase tracking-[0.04em]">{g.clubName}</span>
                            <span className="shrink-0 text-sm font-bold uppercase tracking-[0.04em] tabular-nums">{g.rows.length}</span>
                        </a>
                    <ul className="space-y-2">
                        {g.rows.map(t => (
                            <li key={t.id}>
                                <a href={crossClubHref({ slug: t.clubSlug, customDomain: clubDomains[t.clubId] }, `/listas/${t.eventId}/${t.listId}/qr/${t.guestId}`, hostname)} className="flex items-center gap-3 rounded-2xl bg-card p-4 hover:bg-zinc-800">
                                    <QrCode className="h-6 w-6 shrink-0" strokeWidth={1.75} />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-bold uppercase tracking-[0.04em]">{t.eventTitle || t.name}</p>
                                        <p className="truncate text-xs text-zinc-400">
                                            {[t.eventDate ? formatEventDateBRT(t.eventDate as never, false) : '', t.name].filter(Boolean).join(' · ')}
                                        </p>
                                    </div>
                                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
                                </a>
                            </li>
                        ))}
                    </ul>
                    </div>
                    ))}
                    {/* Todas as listas (inclusive as que já passaram), logo abaixo dos ingressos */}
                    {houses && houses[0] && (
                        <MenuButton label="Minhas listas" icon={Ticket} href={getClubPagePath(houses[0].club.slug, '/conta', hostname)} />
                    )}
                </section>
            )}

            {/* Casas ligadas à conta */}
            <section className="space-y-3">
                <SectionTitle>{role === 'client' ? 'Casas que você frequenta' : 'Suas casas'}</SectionTitle>
                {!houses ? (
                    <div className="flex justify-center py-4"><Loader2 className="h-6 w-6 animate-spin text-zinc-500" /></div>
                ) : houses.length === 0 ? (
                    <p className="rounded-2xl bg-card p-5 text-center text-sm text-zinc-400">
                        {role === 'client'
                            ? 'Quando você colocar seu nome na lista de uma casa, ela aparece aqui.'
                            : 'Nenhuma casa ligada à sua conta.'}
                    </p>
                ) : (
                    <ul className="space-y-2">
                        {houses.map(h => (
                            <li key={`${h.club.id}-${h.relation}`}>
                                <a href={h.href} className="flex items-center gap-3 rounded-2xl bg-card p-4 hover:bg-zinc-800">
                                    <Avatar className="h-11 w-11 shrink-0">
                                        <AvatarImage src={h.club.profilePictureUrl} alt={h.club.name} className="object-cover" />
                                        <AvatarFallback className="bg-zinc-700 text-xs font-black">{h.club.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                                    </Avatar>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-bold uppercase tracking-[0.04em]">{h.club.name}</p>
                                        <p className="truncate text-xs text-zinc-400">{h.relation}</p>
                                    </div>
                                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
                                </a>
                            </li>
                        ))}
                    </ul>
                )}
                <MenuButton label="Ver outras casas" icon={Store} variant="outline" href="/clubes" />
            </section>

            {/* Atalhos */}
            <section className="space-y-3">
                <SectionTitle>Atalhos</SectionTitle>
                {isSuper && <MenuButton label="Contas e papéis" icon={UsersRound} href="/super-admin/contas" />}
                {isSuper && <MenuButton label="Gerenciar clubes" icon={ShieldCheck} href="/super-admin/painel" />}
                {ownClub && <MenuButton label="Painel de controle" icon={LayoutDashboard} href="/admin/painel-de-controle" />}
                {ownClub && <MenuButton label="Editar perfil da casa" icon={Store} href="/admin/profile" />}
                {!ownClub && !managedClubs.length && !isSuper && <MenuButton label="Quero minha casa na plataforma" icon={Store} href="/para-casas" />}
                {promoterLinks(account).length > 0 && <MenuButton label="Meus números" icon={Megaphone} href="/promoter" />}
                {/* Sem próximos ingressos: Minhas listas fica aqui (com ingressos, vai logo abaixo deles) */}
                {role === 'client' && upcoming.length === 0 && houses && houses[0] && (
                    <MenuButton label="Minhas listas" icon={Ticket} href={getClubPagePath(houses[0].club.slug, '/conta', hostname)} />
                )}
                <MenuButton label="Sair" icon={LogOut} variant="outline" onClick={async () => { await auth?.signOut(); router.push('/'); }} />
            </section>
        </>,
    );
}
