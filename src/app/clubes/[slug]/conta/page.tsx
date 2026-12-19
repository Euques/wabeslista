'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { collection, doc, getDoc, getDocs, orderBy, query } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { Bell, Cake, ChevronRight, Zap, LayoutDashboard, Loader2, LogOut, Megaphone, QrCode, ScanLine, ShieldCheck, UsersRound } from 'lucide-react';
import { useAuth, useFirestore } from '@/firebase';
import { Header } from '@/components/header';
import { ClubFooter, WabesSignature } from '@/components/club/club-footer';
import { SignupWizard } from '@/components/signup-wizard';
import { useClubBySlug } from '@/hooks/use-club-by-slug';
import { ensureAccountRole, homeForRole, managesAnyClub, useAccount, promoterLinks } from '@/lib/roles';
import { useManagedClub } from '@/hooks/use-managed-club';
import { crossClubHref } from '@/lib/guest-list';
import { isPlatformSuperAdmin } from '@/lib/super-admin';
import { MenuButton } from '@/components/club/menu-button';
import { formatEventDateBRT, getClubUrl, getSafeDate } from '@/lib/utils';
import { notifyServer } from '@/lib/notify-client';

interface TicketRow {
    id: string;
    clubId?: string;
    clubSlug: string;
    clubName: string;
    eventId: string;
    eventTitle: string;
    eventDate: unknown;
    listId: string;
    listTitle?: string;
    guestId: string;
    name: string;
    isBirthdayPerson?: boolean;
}

/**
 * Conta do cliente na página da casa: entrar ou criar conta (e-mail e senha, funciona no
 * navegador do Instagram) e "Minhas listas" com os ingressos (QR code) de cada nome enviado.
 */
export default function ClientAccountPage() {
    const { slug } = useParams();
    const router = useRouter();
    const auth = useAuth();
    const firestore = useFirestore();
    const { club, isLoading: isClubLoading } = useClubBySlug(slug);
    const { user, account, role, isLoading } = useAccount();
    // Administra alguma casa (dono ou gerente): o lugar dela é o painel
    const { hasClub } = useManagedClub();
    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);

    const onSignedIn = async (u: User, info: { isNew: boolean; name?: string }) => {
        if (!firestore) return;
        // Voltar para a lista de onde veio (só caminhos do próprio site)
        const back = new URLSearchParams(window.location.search).get('volta');
        const backPath = back && back.startsWith('/') && !back.startsWith('//') ? back : null;
        const acc = await ensureAccountRole(firestore, u.uid, 'client', { email: u.email, name: info.name || u.displayName || undefined });
        // Conta nova criada pela casa: avisa o dono e o gerente (o servidor confere se é nova mesmo)
        if (info.isNew && club?.id) notifyServer({ type: 'cadastro', clubId: club.id });
        const manages = await managesAnyClub(firestore, u.uid, acc?.managerOf);
        if (manages) router.push('/admin/painel-de-controle');
        else if (acc?.role === 'client' && backPath) router.push(backPath);
        else if (acc && acc.role !== 'client' && acc.role !== 'owner') router.push(homeForRole(acc.role));
    };

    // Super admin (e-mail da plataforma ou marca): mostra os atalhos dele em vez do aviso de "não é cliente"
    const [isSuper, setIsSuper] = useState(false);
    useEffect(() => {
        if (!firestore || !user) { setIsSuper(false); return; }
        isPlatformSuperAdmin(firestore, user).then(setIsSuper);
    }, [firestore, user]);

    const [tickets, setTickets] = useState<TicketRow[] | null>(null);
    useEffect(() => {
        if (!firestore || !user || (role !== 'client' && role !== 'owner')) return;
        getDocs(query(collection(firestore, 'accounts', user.uid, 'tickets'), orderBy('createdAt', 'desc')))
            .then(snap => setTickets(snap.docs.map(d => ({ ...(d.data() as TicketRow), id: d.id }))))
            .catch(() => setTickets([]));
    }, [firestore, user, role]);

    const now = Date.now() - 12 * 60 * 60 * 1000;
    const upcoming = (tickets || []).filter(t => (getSafeDate(t.eventDate as never)?.getTime() ?? 0) >= now);
    const past = (tickets || []).filter(t => (getSafeDate(t.eventDate as never)?.getTime() ?? 0) < now);

    // Logo de cada casa das listas (para separar por local)
    const [clubLogos, setClubLogos] = useState<Record<string, string>>({});
    // Domínio próprio de cada casa: o link do ingresso vai para o endereço certo
    const [clubDomains, setClubDomains] = useState<Record<string, string>>({});
    const ticketClubIds = Array.from(new Set((tickets || []).map(t => t.clubId).filter((id): id is string => !!id))).sort().join(',');
    useEffect(() => {
        if (!firestore || !ticketClubIds) return;
        let cancelled = false;
        Promise.all(ticketClubIds.split(',').map(id =>
            getDoc(doc(firestore, 'nightclubProfiles', id)).then(snap => [id, String(snap.data()?.profilePictureUrl || ''), String(snap.data()?.customDomain || '')] as const).catch(() => [id, '', ''] as const),
        )).then(rows => {
            if (cancelled) return;
            setClubLogos(Object.fromEntries(rows.filter(([, url]) => url).map(([id, url]) => [id, url])));
            setClubDomains(Object.fromEntries(rows.filter(([, , d]) => d).map(([id, , d]) => [id, d])));
        });
        return () => { cancelled = true; };
    }, [firestore, ticketClubIds]);

    // Listas separadas por casa: a casa desta página primeiro, depois as outras pela data mais próxima
    const groupByClub = (rows: TicketRow[]) => {
        const groups = new Map<string, { slug: string; name: string; clubId?: string; rows: TicketRow[] }>();
        for (const t of rows) {
            const key = t.clubSlug || t.clubName;
            if (!groups.has(key)) groups.set(key, { slug: t.clubSlug, name: t.clubName, clubId: t.clubId, rows: [] });
            groups.get(key)!.rows.push(t);
        }
        return [...groups.values()].sort((a, b) => (a.slug === club?.slug ? -1 : b.slug === club?.slug ? 1 : 0));
    };

    if (isClubLoading || !club) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-black">
                {isClubLoading ? <Loader2 className="h-10 w-10 animate-spin text-zinc-500" /> : <p className="text-white">Clube não encontrado</p>}
            </div>
        );
    }

    const ticketItem = (t: TicketRow) => (
        <li key={t.id}>
            <a
                href={crossClubHref(
                    { slug: t.clubSlug, customDomain: t.clubId === club.id ? club.customDomain : t.clubId ? clubDomains[t.clubId] : undefined },
                    t.isBirthdayPerson ? `/listas/${t.eventId}/${t.listId}` : `/listas/${t.eventId}/${t.listId}/qr/${t.guestId}`,
                    hostname,
                )}
                className="flex items-center gap-3 rounded-2xl bg-card p-4 hover:bg-zinc-800"
            >
                {t.isBirthdayPerson ? <Cake className="h-6 w-6 shrink-0" strokeWidth={1.75} /> : <QrCode className="h-6 w-6 shrink-0" strokeWidth={1.75} />}
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold uppercase tracking-[0.04em]">{t.isBirthdayPerson ? `Seu aniversário · ${t.name}` : t.name}</p>
                    <p className="truncate text-xs text-zinc-400">
                        {[t.eventDate ? formatEventDateBRT(t.eventDate as never, false) : '', t.eventTitle].filter(Boolean).join(' · ')}
                    </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
            </a>
        </li>
    );

    const platformView = !isLoading && !!user;

    // Uma casa: logo e nome, com as listas dela embaixo
    const clubGroup = (g: { slug: string; name: string; clubId?: string; rows: TicketRow[] }) => {
        const logo = g.slug === club.slug ? club.profilePictureUrl : g.clubId ? clubLogos[g.clubId] : undefined;
        return (
            <div key={g.slug || g.name} className="space-y-2">
                <a href={crossClubHref({ slug: g.slug, customDomain: g.slug === club.slug ? club.customDomain : g.clubId ? clubDomains[g.clubId] : undefined }, '', hostname)} className="flex items-center gap-2.5 px-1">
                    {logo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={logo} alt="" className="h-7 w-7 rounded-full object-cover ring-1 ring-white/15" />
                    ) : (
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-800 text-[9px] font-black">{g.name.substring(0, 2).toUpperCase()}</span>
                    )}
                    <span className="min-w-0 flex-1 truncate text-sm font-bold uppercase tracking-[0.04em]">{g.name}</span>
                    <span className="shrink-0 text-sm font-bold uppercase tracking-[0.04em] tabular-nums">{g.rows.length}</span>
                </a>
                <ul className="space-y-2">{g.rows.map(ticketItem)}</ul>
            </div>
        );
    };

    return (
        <div className="flex min-h-screen flex-col bg-black text-white">
            {/* Logado: a conta vale em todas as casas, então o topo e o rodapé são da plataforma (CLUB).
                Deslogado (cadastro/entrar): a cara da casa onde a pessoa está. */}
            <Header
                title={platformView ? 'CLUB' : club.name.toUpperCase()}
                titleImage={platformView ? undefined : club.headerLogoUrl}
                backUrl={getClubUrl({ slug: club.slug, customDomain: club.customDomain }, hostname)}
                clubSlug={club.slug}
                clubCustomDomain={club.customDomain}
            />
            <main className="flex flex-1 justify-center px-4 pb-10 pt-4">
                <div className="w-full max-w-md space-y-6">
                    {isLoading ? (
                        <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-zinc-500" /></div>
                    ) : !user ? (
                        // Cadastro passo a passo (igual ao do aniversário), abrindo com os motivos
                        <SignupWizard
                            title={`Sua conta no ${club.name}`}
                            onSignedIn={onSignedIn}
                            benefits={[
                                { icon: Zap, text: 'Coloca seu nome na lista com um toque, sem digitar nada' },
                                { icon: QrCode, text: 'Guarda seus QR codes em Minhas listas, em qualquer celular' },
                                { icon: ScanLine, text: 'Entra mais rápido: a portaria te reconhece pela foto' },
                                { icon: Cake, text: 'Cria a lista do seu aniversário e vê os convidados chegando em tempo real' },
                                { icon: Bell, text: 'Fica sabendo das próximas festas da casa' },
                            ]}
                        />
                    ) : isSuper || hasClub || (role !== 'client' && role !== 'owner') ? (
                        <div className="space-y-5 py-6">
                            <div className="space-y-1 text-center">
                                <h1 className="text-2xl font-black uppercase tracking-tight">
                                    {isSuper ? 'Super admin' : hasClub ? 'Sua casa' : role === 'promoter' ? 'Promoter' : 'Hostess'}
                                </h1>
                                <p className="text-xs text-zinc-400">{user.email}</p>
                            </div>
                            <p className="text-center text-sm text-zinc-400">
                                Esta é a página que os clientes do {club.name} usam para entrar e ver Minhas listas.
                                {isSuper ? ' Você pode testar com uma conta de cliente: saia e crie uma aqui.' : ''}
                            </p>
                            <div className="space-y-3">
                                {isSuper && <MenuButton label="Contas e papéis" icon={UsersRound} href="/super-admin/contas" />}
                                {isSuper && <MenuButton label="Gerenciar clubes" icon={ShieldCheck} href="/super-admin/painel" />}
                                {hasClub && <MenuButton label="Painel de controle" icon={LayoutDashboard} href="/admin/painel-de-controle" />}
                                {promoterLinks(account).length > 0 && <MenuButton label="Meus números" icon={Megaphone} href="/promoter" />}
                                {role === 'staff' && <MenuButton label="Portaria" icon={ScanLine} href="/portaria" />}
                                <MenuButton label="Sair" icon={LogOut} onClick={() => auth?.signOut()} variant="outline" />
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <h1 className="truncate text-2xl font-black uppercase tracking-tight">Olá, {(account?.nickname || account?.name || user.displayName || (user.email || '').split('@')[0]).split(' ')[0]}</h1>
                                    <p className="truncate text-xs text-zinc-400">{user.email}</p>
                                </div>
                                <button type="button" onClick={() => auth?.signOut()} aria-label="Sair" className="flex h-10 shrink-0 items-center gap-2 rounded-full bg-zinc-800 px-4 text-[11px] font-bold uppercase tracking-[0.06em]">
                                    <LogOut className="h-4 w-4" /> Sair
                                </button>
                            </div>
                            {/* Minhas listas é da conta da plataforma: todas as casas, separadas por casa */}
                            <section className="space-y-4">
                                <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Minhas listas</h2>
                                {!tickets ? (
                                    <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-zinc-500" /></div>
                                ) : upcoming.length === 0 ? (
                                    <p className="rounded-2xl bg-card p-5 text-center text-sm text-zinc-400">
                                        Nenhum nome em lista ainda. Abra uma festa do {club.name} e coloque seu nome: o ingresso aparece aqui.
                                    </p>
                                ) : (
                                    groupByClub(upcoming).map(g => clubGroup(g))
                                )}
                            </section>
                            {past.length > 0 && (
                                <section className="space-y-4 opacity-60">
                                    <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-500">Festas que já passaram</h2>
                                    {groupByClub(past.slice(0, 20)).map(g => clubGroup(g))}
                                </section>
                            )}
                        </>
                    )}
                </div>
            </main>
            {platformView ? (
                <footer className="flex flex-col items-center justify-center gap-4 py-8 text-center">
                    <div className="text-2xl font-bold tracking-wider text-white">CLUB</div>
                    <WabesSignature />
                </footer>
            ) : (
                <ClubFooter club={club} />
            )}
        </div>
    );
}
