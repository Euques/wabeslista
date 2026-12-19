'use client';

import { Fragment, useEffect, useState } from 'react';
import { collection, doc, getDocs, query, where } from 'firebase/firestore';
import { Building2, Globe,
    BellRing, Cake, Calendar, Tv, CalendarDays, Home, LayoutDashboard, Inbox, Link as LinkIcon, LogIn, LogOut, Menu, MessageCircle,
    ChevronDown, ChevronRight, Megaphone, UserCog, PartyPopper, ScanLine, ShieldCheck, Ticket, User as UserIcon, Users, UsersRound, Wallet, Wine, X,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Sheet, SheetContent, SheetTitle, SheetTrigger, SheetClose } from '@/components/ui/sheet';
import { useClubBySlug } from '@/hooks/use-club-by-slug';
import { useAuth, useDoc, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { getBirthdayPath, getClubPagePath } from '@/lib/guest-list';
import { getClubUrl, isPlatformDomain } from '@/lib/utils';
import { PLATFORM_HOST } from '@/lib/domains';
import { isHostessAccount } from '@/lib/staff';
import type { NightclubProfile } from '@/types';
import { DashedDivider, MenuButton, SectionTitle } from '@/components/club/menu-button';
import { ClubFooterInfo, WabesSignature } from '@/components/club/club-footer';
import { InstallAppMenuButton, PushMenuButton } from '@/components/club/club-app';
import { promoterLinks, useAccount } from '@/lib/roles';
import { followClubAsSuperAdmin, leaveSuperAdminClub, useManagedClub } from '@/hooks/use-managed-club';
import { useProducerClub } from '@/hooks/use-producer-club';

const SUPER_ADMIN_EMAIL = 'euques@gmail.com';

/**
 * Menu único do site (ícone ☰ no cabeçalho): área do cliente do clube, portaria da hostess,
 * área do administrador logado, super admin e sair.
 */
/** Foto, nome e cargo da conta na casa. */
function HouseInfo({ club, role }: { club: { name?: string; profilePictureUrl?: string }; role: string }) {
    return (
        <>
            <Avatar className="h-11 w-11 shrink-0">
                <AvatarImage src={club.profilePictureUrl} alt="" className="object-cover" />
                <AvatarFallback className="bg-zinc-700 text-xs font-bold">{(club.name || 'C').slice(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
            <span className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-bold uppercase tracking-[0.04em] text-white">{club.name}</span>
                <span className="block truncate text-xs text-zinc-400">{role}</span>
            </span>
        </>
    );
}

type HouseOption = { id: string; name?: string; profilePictureUrl?: string; role: string };

/**
 * Casa aberta (foto, nome e cargo). Com mais de uma casa, um toque abre a lista das outras;
 * escolher uma troca a casa. Sempre começa fechado.
 */
function HouseSwitcher({ houses, activeId, onSelect }: { houses: HouseOption[]; activeId?: string | null; onSelect: (id: string) => void }) {
    const [open, setOpen] = useState(false);
    const active = houses.find(h => h.id === activeId) || houses[0];
    if (!active) return null;
    const others = houses.filter(h => h.id !== active.id);
    const pill = 'flex w-full items-center gap-3 rounded-full py-2.5 pl-2.5 pr-5 transition';
    if (!others.length) return <div className={`${pill} bg-card`}><HouseInfo club={active} role={active.role} /></div>;
    return (
        <div className="space-y-2">
            <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
                className={`${pill} bg-card hover:bg-zinc-800 active:scale-[0.99]`}>
                <HouseInfo club={active} role={active.role} />
                <span className="flex shrink-0 items-center gap-1 text-[10px] font-bold uppercase tracking-[0.06em] text-zinc-400">
                    {others.length + 1} casas <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
                </span>
            </button>
            {open && (
                <div className="space-y-2">
                    {others.map(h => (
                        <button key={h.id} type="button" onClick={() => { setOpen(false); onSelect(h.id); }}
                            className={`${pill} bg-card hover:bg-zinc-800 active:scale-[0.99]`}>
                            <HouseInfo club={h} role={h.role} />
                            <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

export function ClubMenu({ clubSlug: pageSlug }: { clubSlug?: string }) {
    const [open, setOpen] = useState(false);
    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);

    const auth = useAuth();
    const firestore = useFirestore();
    const { user, isUserLoading } = useUser();
    const isHostess = isHostessAccount(user?.email);
    // Papel da conta. Área do administrador: quem administra alguma casa (ou se cadastrou como dono)
    const { role, account, isLoading: accountLoading } = useAccount();
    const { club: managedClub, clubs: managedClubs, hasClub, setActiveClub } = useManagedClub();
    const isAdmin = !!user && !isHostess && hasClub;
    const producerClub = useProducerClub();
    const isProducer = !!user && !isHostess && producerClub.isProducer;
    const isClient = role === 'client';
    const isPromoter = promoterLinks(account).length > 0;

    // Casa ativa que a conta administra: foto e links do administrador
    const ownClub = isAdmin ? managedClub : null;

    // Clube da página: só é buscado quando o menu é aberto (o próprio clube já está carregado)
    // Casa do contexto: a da página ou, no domínio próprio de uma casa (ex.: /perfil), a dona do domínio.
    // Buscada já ao montar (não só ao abrir): a marca do topo não troca de "CLUB" para o logo na frente da pessoa
    const domainId = !pageSlug && hostname && !isPlatformDomain(hostname) ? hostname : undefined;
    const isOwnClubPage = !!pageSlug && ownClub?.slug === pageSlug;
    const { club: contextClub, isLoading: isContextLoading } = useClubBySlug(isOwnClubPage ? undefined : pageSlug || domainId);
    const clubSlug = pageSlug || (domainId ? contextClub?.slug : undefined);
    const club = isOwnClubPage ? ownClub : clubSlug ? contextClub : ownClub;
    // Marca: a da casa (logo ou nome) no contexto de uma casa; fora dele, a da plataforma
    const brandClub = clubSlug ? club : null;
    const brandPending = (!!pageSlug || !!domainId) && !isOwnClubPage && isContextLoading;
    const brandHref = clubSlug ? getClubPagePath(clubSlug, '', hostname) : '/';

    const [isSuperAdmin, setIsSuperAdmin] = useState(false);
    useEffect(() => {
        if (!user || isUserLoading) { setIsSuperAdmin(false); return; }
        if (user.email === SUPER_ADMIN_EMAIL) { setIsSuperAdmin(true); return; }
        user.getIdTokenResult().then(r => setIsSuperAdmin(!!r.claims.isSuperAdmin)).catch(() => {});
    }, [user, isUserLoading]);

    // Trocar de casa: o super admin numa página de casa vai para a página da casa escolhida
    // (o coringa segue a página aberta: só recarregar voltaria para a casa da página)
    const switchClub = (c: { id: string; slug?: string }) => {
        if (isSuperAdmin && clubSlug && c.slug) {
            try { localStorage.setItem('club-admin:active', c.id); } catch { /* */ }
            window.location.href = getClubPagePath(c.slug, '', hostname);
            return;
        }
        setActiveClub(c.id);
    };

    // Super admin "coringa": na página de uma casa, administra essa casa como se fosse o dono
    const pageClubId = clubSlug && !isOwnClubPage ? contextClub?.id : undefined;
    useEffect(() => {
        if (isSuperAdmin && pageClubId) followClubAsSuperAdmin(pageClubId);
    }, [isSuperAdmin, pageClubId]);

    const whatsappDigits = club?.whatsapp?.replace(/\D/g, '');
    const whatsappUrl = whatsappDigits
        ? `https://wa.me/${whatsappDigits.startsWith('55') ? whatsappDigits : `55${whatsappDigits}`}`
        : undefined;

    // E-mail interno da hostess: <login>.<clubId>@... → mostra só o login
    const hostessLocal = isHostess ? user!.email!.split('@')[0] : '';
    const hostessLogin = hostessLocal.slice(0, hostessLocal.lastIndexOf('.'));
    const ownProfileUrl = ownClub?.slug ? getClubUrl(ownClub, hostname || undefined) : undefined;

    // Perfil (topo do menu): foto, apelido e e-mail. Sem foto/apelido próprios, usa os da casa (dono) ou o nome.
    // Enquanto a conta carrega, não mostra a foto do login (a do Google, que pode ser antiga): usa a última
    // foto vista neste aparelho. Assim a foto trocada não "pisca" a antiga antes de aparecer.
    const photoKey = user ? `foto-perfil:${user.uid}` : '';
    const [cachedPhoto, setCachedPhoto] = useState<string | undefined>(undefined);
    useEffect(() => {
        if (!photoKey) { setCachedPhoto(undefined); return; }
        try { setCachedPhoto(localStorage.getItem(photoKey) || undefined); } catch { /* sem localStorage */ }
    }, [photoKey]);
    const resolvedPhoto = isHostess ? undefined : account?.photo || (isAdmin ? ownClub?.profilePictureUrl : undefined) || user?.photoURL || undefined;
    const profilePhoto = isHostess ? undefined : accountLoading ? cachedPhoto : resolvedPhoto;
    useEffect(() => {
        if (!photoKey || accountLoading) return;
        try {
            if (resolvedPhoto) localStorage.setItem(photoKey, resolvedPhoto);
            else localStorage.removeItem(photoKey);
        } catch { /* foto grande demais ou sem localStorage: só não guarda */ }
    }, [photoKey, accountLoading, resolvedPhoto]);
    const profileName = !user ? ''
        : isHostess ? `Hostess ${hostessLogin}`
        : account?.nickname || account?.name || (isAdmin ? ownClub?.name : '') || user.displayName || (user.email || '').split('@')[0];
    const profileEmail = isHostess ? `Login: ${hostessLogin}` : user?.email || '';
    const triggerName = profileName;
    // No botão do menu, entre a foto e o ícone: o apelido ou, sem apelido, o primeiro nome ("MARIA SILVA" → "Maria")
    const firstName = (account?.name || user?.displayName || (isAdmin ? ownClub?.name : '') || (user?.email || '').split('@')[0]).trim().split(/\s+/)[0] || '';
    const shortName = isHostess ? 'Hostess'
        : account?.nickname?.trim() || (firstName ? firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase() : '');

    const handleLogout = async () => {
        setOpen(false);
        if (auth) await auth.signOut();
    };

    // Áreas do menu (cada uma pode não aparecer)
    const clientArea = clubSlug ? (
        <section className="space-y-3">
            <SectionTitle>Área do cliente</SectionTitle>
            <MenuButton label="Início" icon={Home} href={getClubPagePath(clubSlug, '', hostname)} />
            <MenuButton label="Próximas festas" icon={CalendarDays} href={getClubPagePath(clubSlug, '/eventos', hostname)} />
            {/* Cardápio: só se o clube tiver itens visíveis */}
            {!club?.menuHidden && club?.menu?.some(i => i.available !== false) && (
                <MenuButton label="Cardápio" icon={Wine} href={getClubPagePath(clubSlug, '/cardapio', hostname)} />
            )}
            <MenuButton label="Aniversariantes" icon={PartyPopper} href={getClubPagePath(clubSlug, '/aniversariantes', hostname)} />
            <MenuButton label="Comemorar aniversário" icon={Cake} href={getBirthdayPath(clubSlug, hostname)} />
            {whatsappUrl && <MenuButton label="Falar com o clube" icon={MessageCircle} href={whatsappUrl} external />}
            {/* Conta do cliente: Minhas listas (ingressos); quem não entrou usa o Entrar do topo */}
            {user && isClient && (
                <MenuButton label="Minhas listas" icon={Ticket} href={getClubPagePath(clubSlug, '/conta', hostname)} />
            )}
            {club?.name && <InstallAppMenuButton clubName={club.name} />}
            {club?.id && club.name && <PushMenuButton clubId={club.id} clubName={club.name} href={getClubPagePath(clubSlug, '/notificacoes', hostname)} />}
        </section>
    ) : null;

    // Hostess com a própria conta (convite do dono): casas em que faz a portaria
    const [doorClubs, setDoorClubs] = useState<{ clubId: string; clubName: string }[]>([]);
    useEffect(() => {
        if (!open || !firestore || !user || isHostess) return;
        let cancelled = false;
        getDocs(query(collection(firestore, 'staffAccess'), where('uid', '==', user.uid)))
            .then(snap => { if (!cancelled) setDoorClubs(snap.docs.map(d => d.data() as { clubId: string; clubName: string })); })
            .catch(() => {});
        return () => { cancelled = true; };
    }, [open, firestore, user, isHostess]);

    // Hostess: logada vê a portaria; visitante vê o acesso com login do clube
    const hostessArea = isHostess || doorClubs.length > 0 ? (
        <section className="space-y-3">
            <SectionTitle>Área da hostess</SectionTitle>
            <MenuButton label="Portaria" icon={ScanLine} href="/portaria" hint={isHostess ? 'Escolher a festa e fazer o check-in' : doorClubs.map(d => d.clubName).join(', ')} />
        </section>
    ) : null;

    const adminArea = isAdmin ? (
        <section className="space-y-3">
            <SectionTitle>Área do administrador</SectionTitle>
            {/* Super admin dentro do painel de uma casa que não é dele */}
            {ownClub?.viaSuperAdmin && (
                <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-zinc-900 px-4 py-3">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-white" />
                    <p className="min-w-0 flex-1 text-xs text-zinc-300">Você está como <strong className="text-white">super admin</strong> no painel do {ownClub.name}.</p>
                    <button type="button" onClick={leaveSuperAdminClub} className="h-8 shrink-0 rounded-full bg-white px-3 text-[10px] font-bold uppercase tracking-[0.06em] text-black">Sair</button>
                </div>
            )}
            {/* Casas da conta, com o cargo em cada uma; com mais de uma, toca para trocar */}
            <HouseSwitcher
                activeId={ownClub?.id}
                houses={managedClubs.map(c => ({ ...c, role: c.viaSuperAdmin ? 'Super admin' : c.myRole === 'manager' ? 'Gerente' : 'Dono' }))}
                onSelect={id => { const c = managedClubs.find(x => x.id === id); if (c) switchClub(c); }}
            />
            <MenuButton label="Painel de controle" icon={LayoutDashboard} href="/admin/painel-de-controle" />
            <MenuButton label="Minha agenda" icon={Calendar} href="/admin/agenda" />
            <MenuButton label="Lista de convidados" icon={Users} href="/admin/listas" />
            <MenuButton label="Gerenciar links" icon={LinkIcon} href="/admin/links" />
            <MenuButton label="Sobre a casa" icon={Building2} href="/admin/sobre" />
            <MenuButton label="Cardápio" icon={Wine} href="/admin/cardapio" />
            <MenuButton label="Configurar TV" icon={Tv} href="/admin/tv" />
            <MenuButton label="Promoters" icon={Megaphone} href="/admin/promoters" />
            <MenuButton label="Equipe (gerentes e produtores)" icon={UserCog} href="/admin/equipe" />
            <MenuButton label="Notificações" icon={BellRing} href="/admin/notificacoes" />
            <MenuButton label="Editar perfil da casa" icon={UserIcon} href="/admin/profile" />
            <MenuButton label="Check-in da portaria" icon={ScanLine} href="/portaria" />
            {ownProfileUrl && <MenuButton label="Ver minha página" href={ownProfileUrl} variant="outline" />}
        </section>
    ) : null;

    // Produtor: só os eventos dele (agenda, listas, hostess e portaria)
    const producerArea = isProducer ? (
        <section className="space-y-3">
            <SectionTitle>Área do produtor</SectionTitle>
            <HouseSwitcher
                activeId={producerClub.clubId}
                houses={producerClub.clubs.map(c => ({ ...c, role: 'Produtor' }))}
                onSelect={id => producerClub.setActiveClub(id)}
            />
            <MenuButton label="Meus eventos" icon={Calendar} href="/produtor/agenda" hint={producerClub.clubs.length === 1 ? producerClub.club?.name : undefined} />
            <MenuButton label="Listas e hostess" icon={Users} href="/produtor/listas" />
            <MenuButton label="Check-in da portaria" icon={ScanLine} href="/portaria" />
        </section>
    ) : null;

    const promoterArea = isPromoter ? (
        <section className="space-y-3">
            <SectionTitle>Área do promoter</SectionTitle>
            <MenuButton label="Meus números" icon={Megaphone} href="/promoter" hint="Seu link, seus nomes e quanto você ganhou" />
        </section>
    ) : null;

    const superAdminArea = isSuperAdmin ? (
        <section className="space-y-3">
            <SectionTitle>Super admin</SectionTitle>
            {/* Home da plataforma (no domínio próprio de uma casa, "/" é a casa: vai para o domínio da plataforma) */}
            <MenuButton label="Home do Club" icon={Globe} href={!hostname || isPlatformDomain(hostname) ? '/' : `https://${PLATFORM_HOST}/`} />
            <MenuButton label="Gerenciar clubes" icon={ShieldCheck} href="/super-admin/painel" />
            <MenuButton label="Contas e papéis" icon={UsersRound} href="/super-admin/contas" />
            <MenuButton label="Pedidos de casa" icon={Inbox} href="/super-admin/pedidos" />
            {/* Venda de ingressos em construção: por enquanto só aqui (depois vai para a área do administrador) */}
            <MenuButton label="Configurar pagamento" icon={Wallet} href="/admin/pagamentos" hint={ownClub?.name} />
        </section>
    ) : null;

    // Logado: super admin primeiro, depois administrador, promoter, hostess e por último o cliente.
    // Visitante: só a área do cliente (o Entrar fica no topo; áreas de quem trabalha só com acesso).
    const areas = (user
        ? [superAdminArea, adminArea, producerArea, promoterArea, hostessArea, clientArea]
        : [clientArea]
    ).filter(Boolean);
    // Entrar: nas páginas de uma casa, a conta do cliente da casa; fora delas, o login da plataforma
    const loginHref = clubSlug ? getClubPagePath(clubSlug, '/conta', hostname) : '/login';

    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
                {user ? (
                    <button
                        type="button"
                        aria-label="Abrir menu"
                        className="flex h-11 items-center gap-1.5 rounded-full bg-card py-1.5 pl-1.5 pr-3 text-white transition hover:bg-zinc-800 active:scale-95"
                    >
                        <Avatar className="h-8 w-8">
                            <AvatarImage src={profilePhoto} alt={triggerName} className="object-cover" />
                            <AvatarFallback className="bg-zinc-700 text-[10px] font-black">
                                {(triggerName || 'CL').substring(0, 2).toUpperCase()}
                            </AvatarFallback>
                        </Avatar>
                        {shortName && <span className="max-w-[7rem] truncate text-xs font-bold uppercase tracking-[0.06em]">{shortName}</span>}
                        <Menu className="h-5 w-5" strokeWidth={1.75} />
                    </button>
                ) : (
                    <button
                        type="button"
                        aria-label="Abrir menu"
                        className="flex h-11 w-11 items-center justify-center rounded-full text-white transition hover:bg-white/10 active:scale-95"
                    >
                        <Menu className="h-6 w-6" strokeWidth={1.75} />
                    </button>
                )}
            </SheetTrigger>

            <SheetContent
                side="right"
                // Sem foco automático: senão o painel abre já rolado até o item focado
                onOpenAutoFocus={(e) => e.preventDefault()}
                className="w-full max-w-none sm:max-w-md border-l-0 bg-black p-0 text-white [&>button:last-child]:hidden"
            >
                <div className="flex h-full flex-col overflow-y-auto">
                    {/* Topo */}
                    <div className="sticky top-0 z-10 bg-black px-6 pt-6">
                        <div className="flex items-center justify-between gap-3 pb-5">
                            {/* Marca: a da casa nas páginas de um clube; fora delas, a da plataforma */}
                            <SheetTitle className="min-w-0 text-white">
                                <span className="sr-only">Menu · </span>
                                <a href={brandHref} onClick={() => setOpen(false)} className="block transition-opacity hover:opacity-80">
                                    {brandPending ? (
                                        <span className="block h-6 w-28 animate-pulse rounded bg-zinc-800" />
                                    ) : brandClub?.headerLogoUrl ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={brandClub.headerLogoUrl} alt={brandClub.name} className="block h-6 w-auto max-w-[50vw] object-contain object-left animate-in fade-in duration-300" />
                                    ) : (
                                        <span className="block truncate text-2xl font-bold tracking-wider">
                                            {brandClub?.name ? brandClub.name.toUpperCase() : 'CLUB'}
                                        </span>
                                    )}
                                </a>
                            </SheetTitle>
                            <SheetClose asChild>
                                <button
                                    type="button"
                                    aria-label="Fechar menu"
                                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-white/10 active:scale-95"
                                >
                                    <X className="h-6 w-6" strokeWidth={1.75} />
                                </button>
                            </SheetClose>
                        </div>
                        <DashedDivider />
                    </div>

                    <nav className="flex-1 space-y-7 px-6 py-7">
                        {/* Cartão do usuário: toque leva para a página dele */}
                        {user && (
                            <a
                                href={isHostess ? '/portaria' : '/perfil'}
                                onClick={() => setOpen(false)}
                                className="flex items-center gap-3 rounded-full bg-card py-2 pl-2 pr-5 transition hover:bg-zinc-800 active:scale-[0.99]"
                            >
                                <Avatar className="h-14 w-14 shrink-0">
                                    <AvatarImage src={profilePhoto} alt={profileName} className="object-cover" />
                                    <AvatarFallback className="bg-zinc-700 text-sm font-black">{(profileName || 'CL').substring(0, 2).toUpperCase()}</AvatarFallback>
                                </Avatar>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-base font-bold uppercase leading-tight tracking-[0.02em]">{profileName}</p>
                                    <p className="truncate text-xs text-zinc-400">{profileEmail}</p>
                                </div>
                                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" />
                            </a>
                        )}
                        {/* Visitante: Entrar no topo */}
                        {!user && !isUserLoading && (
                            <a
                                href={loginHref}
                                onClick={() => setOpen(false)}
                                className="flex items-center gap-3 rounded-2xl bg-white p-4 text-black transition hover:bg-zinc-200 active:scale-[0.99]"
                            >
                                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-black text-white"><LogIn className="h-5 w-5" strokeWidth={1.75} /></span>
                                <div className="min-w-0 flex-1">
                                    <p className="text-base font-bold uppercase leading-tight tracking-[0.02em]">Entrar ou criar conta</p>
                                    <p className="truncate text-xs text-zinc-600">Seus nomes nas listas, num lugar só</p>
                                </div>
                                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
                            </a>
                        )}
                        {areas.length > 0 && <DashedDivider />}

                        {/* Áreas na ordem certa, com o divisor entre elas */}
                        {areas.map((area, i) => (
                            <Fragment key={i}>
                                {i > 0 && <DashedDivider />}
                                {area}
                            </Fragment>
                        ))}

                        {user && (
                            <>
                                <DashedDivider />
                                <MenuButton label="Sair" icon={LogOut} onClick={handleLogout} variant="outline" />
                            </>
                        )}
                    </nav>

                    {/* Rodapé com o clube */}
                    <div className="px-6 pb-8">
                        <DashedDivider />
                        {club && (
                            <div className="pt-7">
                                <ClubFooterInfo club={club} />
                            </div>
                        )}
                        <WabesSignature className="pt-7" clubName={club?.name} />
                    </div>
                </div>
            </SheetContent>
        </Sheet>
    );
}
