'use client';

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { useParams } from 'next/navigation';
import { doc } from 'firebase/firestore';
import { QRCodeSVG } from 'qrcode.react';
import { Cake, Calendar, Crown, Loader2, Wine } from 'lucide-react';
import { useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { useClubBySlug } from '@/hooks/use-club-by-slug';
import { useNow } from '@/hooks/use-now';
import { useTvContent } from '@/hooks/use-tv-content';
import { eventDayStatus, formatEventDateBRT, formatHourBRT, getClubUrl, cn } from '@/lib/utils';
import { formatPrice } from '@/lib/menu';
import { formatPromotionSchedule, promotionDayLabel } from '@/lib/promotions';
import { getBirthdayPath, getClubPagePath } from '@/lib/guest-list';
import { chunkItems, TV_MENU_SLIDES_PER_ROUND, tvItemsPerSlide, tvSeconds, tvSlideEnabled } from '@/lib/tv';
import type { Event, NightclubProfile } from '@/types';

/**
 * TV da casa (/tv): em tela cheia, um conteúdo por vez — festa de hoje, cada promoção,
 * cada próximo evento, os destaques do cardápio, a lista VIP e os aniversariantes.
 * Duas colunas (imagem quadrada | informações) com a TV deitada; empilhado com a TV em pé.
 * Fundo com a capa da casa e degradê preto. Atualiza sozinha.
 */
export default function ClubTvPage() {
    const { slug } = useParams();
    const firestore = useFirestore();
    const { club: initialClub, isLoading } = useClubBySlug(slug);

    // Perfil em tempo real: mudou no painel, muda na TV
    const profileRef = useMemoFirebase(
        () => (firestore && initialClub?.id ? doc(firestore, 'nightclubProfiles', initialClub.id) : null),
        [firestore, initialClub?.id],
    );
    const { data: liveClub } = useDoc<NightclubProfile>(profileRef);
    const club = liveClub ? { ...liveClub, id: initialClub!.id } : initialClub;

    useTvScreen();

    if (isLoading && !club) {
        return <TvShell><div className="flex h-full items-center justify-center"><Loader2 className="h-[8vmin] w-[8vmin] animate-spin text-zinc-600" /></div></TvShell>;
    }
    if (!club) {
        return <TvShell><div className="flex h-full items-center justify-center text-[4vmin] font-bold uppercase tracking-[0.08em] text-zinc-500">Clube não encontrado</div></TvShell>;
    }
    return <TvSlideshow club={club} />;
}

/** Tela cheia preta, por cima de tudo, sem cursor; com a capa da casa ao fundo. */
function TvShell({ children, cover }: { children: ReactNode; cover?: string }) {
    const showFullscreenHint = useTvFullscreen();
    return (
        <div className="fixed inset-0 z-[100] cursor-none select-none overflow-hidden bg-black text-white">
            {cover && (
                <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={cover} alt="" className="absolute inset-0 h-full w-full scale-105 object-cover opacity-60 blur-[2px]" />
                    <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/80 to-black" />
                    <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-transparent to-black/60" />
                </>
            )}
            <div className="relative h-full">{children}</div>
            {showFullscreenHint && (
                <div className="absolute left-1/2 top-[2vmin] z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-red-600 px-[3vmin] py-[1.4vmin] text-[2.2vmin] font-black uppercase tracking-[0.06em] text-white shadow-2xl shadow-black/60 animate-in fade-in duration-700">
                    Aperte OK ou Enter para tela cheia
                </div>
            )}
        </div>
    );
}

/**
 * Tela cheia pelo OK do controle, Enter do teclado ou um clique/toque: o navegador só deixa entrar em
 * tela cheia depois de uma tecla ou clique. Fora da tela cheia, mostra o aviso por 10 segundos.
 * Fora na prévia do painel (dentro de iframe) e em navegador sem tela cheia.
 */
function useTvFullscreen(): boolean {
    const [showHint, setShowHint] = useState(false);
    useEffect(() => {
        if (window.self !== window.top || !document.fullscreenEnabled) return;
        // O aviso aparece por alguns segundos ao abrir (e ao sair da tela cheia) e some sozinho
        let timer: ReturnType<typeof setTimeout> | undefined;
        const sync = () => {
            clearTimeout(timer);
            const show = !document.fullscreenElement;
            setShowHint(show);
            if (show) timer = setTimeout(() => setShowHint(false), 10_000);
        };
        sync();
        const enter = () => {
            if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
        };
        const onKey = (e: KeyboardEvent) => {
            // Enter (teclado e a maioria dos controles), "Select"/DPAD central (Android TV)
            const ok = e.key === 'Enter' || e.key === 'Select' || e.keyCode === 13 || e.keyCode === 23;
            if (!ok || document.fullscreenElement) return;
            e.preventDefault();
            enter();
        };
        document.addEventListener('keydown', onKey);
        document.addEventListener('click', enter);
        document.addEventListener('fullscreenchange', sync);
        return () => {
            document.removeEventListener('keydown', onKey);
            document.removeEventListener('click', enter);
            document.removeEventListener('fullscreenchange', sync);
            clearTimeout(timer);
        };
    }, []);
    return showHint;
}

/** Sem rolagem e, quando o navegador deixa, sem a TV entrar em descanso. */
function useTvScreen() {
    useEffect(() => {
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        let lock: { release: () => Promise<void> } | null = null;
        const request = async () => {
            try {
                const nav = navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } };
                lock = (await nav.wakeLock?.request('screen')) ?? null;
            } catch { /* navegador sem suporte: tudo bem */ }
        };
        request();
        // O bloqueio cai quando a aba fica oculta; pede de novo ao voltar
        const onVisible = () => { if (document.visibilityState === 'visible') request(); };
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            document.body.style.overflow = previous;
            document.removeEventListener('visibilitychange', onVisible);
            lock?.release().catch(() => {});
        };
    }, []);
}

/** Um slide: a seção a que pertence (para os "slides dentro dos slides") e o conteúdo. */
type Slide = { key: string; section: string; node: ReactNode; url?: string };

function TvSlideshow({ club }: { club: NightclubProfile }) {
    const now = useNow(30_000);
    const [hostname, setHostname] = useState('');
    const [origin, setOrigin] = useState('');
    useEffect(() => { setHostname(window.location.hostname); setOrigin(window.location.origin); }, []);
    const absolute = (path: string) => (path.startsWith('http') ? path : `${origin}${path}`);
    const settings = club.tv;
    const seconds = tvSeconds(settings);
    const profileUrl = hostname ? absolute(getClubUrl(club, hostname)) : '';
    // Cardápio escondido: o QR code das promoções e do cardápio leva ao perfil da casa
    const menuUrl = !hostname ? '' : club.menuHidden ? profileUrl : absolute(getClubPagePath(club.slug, '/cardapio', hostname));
    const menuLabel = club.menuHidden ? 'Agenda e novidades' : 'Veja o cardápio completo';

    const { tonight, upcoming, vipEvents, birthdays, todayPromos, menuItems, menuFeatured } = useTvContent(club, now);

    // Slide atual e a volta (cada volta mostra a próxima parte de um cardápio grande)
    const [index, setIndex] = useState(0);
    const [round, setRound] = useState(0);

    const slides: Slide[] = [];
    if (tvSlideEnabled(settings, 'tonight') && now) {
        const badge = (ev: Event) => (eventDayStatus(ev, now) === 'agora' ? 'Agora' : 'Hoje');
        chunkItems(tonight, tvItemsPerSlide(settings, 'tonight')).forEach(group => slides.push({
            key: `tonight-${group[0].id}`, section: 'Hoje', url: profileUrl,
            node: group.length > 1
                ? <EventsGroupSlide events={group} eyebrow={badge} qrUrl={profileUrl} />
                : <EventSlide event={group[0]} badge={badge(group[0])} qrUrl={profileUrl} />,
        }));
    }
    if (tvSlideEnabled(settings, 'promotions')) {
        chunkItems(todayPromos, tvItemsPerSlide(settings, 'promotions')).forEach(group => {
            const { promo, item } = group[0];
            slides.push({
                key: `promo-${promo.id}`, section: 'Promoções', url: menuUrl,
                node: group.length > 1 ? (
                    <GroupSlide
                        qrUrl={menuUrl}
                        qrLabel={menuLabel}
                        fallback={<Wine />}
                        items={group.map(g => ({
                            id: g.promo.id,
                            image: g.item.photoUrl,
                            eyebrow: now ? promotionDayLabel(g.promo, now) : null,
                            title: g.item.name,
                            price: formatPrice(g.promo.price),
                            oldPrice: g.item.price != null && g.item.price !== g.promo.price ? formatPrice(g.item.price) : '',
                            detail: formatPromotionSchedule(g.promo),
                        }))}
                    />
                ) : (
                    <MediaSlide image={item.photoUrl} fallback={<Wine />} badge={now ? promotionDayLabel(promo, now) : null}>
                        <Title>{item.name}</Title>
                        {item.description && <Subtitle>{item.description}</Subtitle>}
                        <p className="flex flex-wrap items-baseline gap-x-[2vmin]">
                            <span className="text-[9vmin] font-black leading-none">{formatPrice(promo.price)}</span>
                            {item.price != null && item.price !== promo.price && (
                                <s className="text-[3.6vmin] font-semibold text-zinc-400">{formatPrice(item.price)}</s>
                            )}
                        </p>
                        <Meta>{formatPromotionSchedule(promo)}</Meta>
                        {menuUrl && <TvQr url={menuUrl} label={menuLabel} />}
                    </MediaSlide>
                ),
            });
        });
    }
    if (tvSlideEnabled(settings, 'upcoming')) {
        chunkItems(upcoming, tvItemsPerSlide(settings, 'upcoming')).forEach(group => slides.push({
            key: `event-${group[0].id}`, section: 'Próximos eventos', url: profileUrl,
            node: group.length > 1
                ? <EventsGroupSlide events={group} eyebrow={ev => formatEventDateBRT(ev.date, false)} qrUrl={profileUrl} />
                : <EventSlide event={group[0]} qrUrl={profileUrl} />,
        }));
    }
    if (tvSlideEnabled(settings, 'menu')) {
        const groups = chunkItems(menuItems, tvItemsPerSlide(settings, 'menu'));
        const perRound = Math.min(TV_MENU_SLIDES_PER_ROUND, groups.length);
        Array.from({ length: perRound }, (_, i) => groups[(round * perRound + i) % groups.length]).forEach(group => {
            const item = group[0];
            slides.push({
                key: `menu-${item.id}`, section: menuFeatured ? 'Cardápio · Destaques' : 'Cardápio', url: menuUrl,
                node: group.length > 1 ? (
                    <GroupSlide
                        qrUrl={menuUrl}
                        qrLabel={menuLabel}
                        fallback={<Wine />}
                        items={group.map(i => ({ id: i.id, image: i.photoUrl, title: i.name, price: formatPrice(i.price), detail: i.category }))}
                    />
                ) : (
                    <MediaSlide image={item.photoUrl} fallback={<Wine />}>
                        <Meta className="text-zinc-400">{item.category}</Meta>
                        <Title>{item.name}</Title>
                        {item.description && <Subtitle>{item.description}</Subtitle>}
                        {formatPrice(item.price) && <p className="text-[9vmin] font-black leading-none">{formatPrice(item.price)}</p>}
                        {menuUrl && <TvQr url={menuUrl} label={menuLabel} />}
                    </MediaSlide>
                ),
            });
        });
    }
    if (tvSlideEnabled(settings, 'vip') && vipEvents.length && hostname) {
        chunkItems(vipEvents, tvItemsPerSlide(settings, 'vip')).forEach(group => slides.push({
            key: `vip-${group[0].id}`, section: 'Lista VIP', url: profileUrl,
            node: (
                <MediaSlide
                    media={
                        <Carousel
                            seconds={seconds}
                            items={group.map(ev => ({ id: ev.id, image: ev.flyerUrl, fallback: <Calendar /> }))}
                            caption={i => (
                                <>
                                    <span className="mb-[1vmin] block text-[5vmin] text-red-500">{formatEventDateBRT(group[i].date, false)}</span>
                                    {group[i].title}
                                </>
                            )}
                        />
                    }
                >
                    <Crown className="h-[7vmin] w-[7vmin]" fill="currentColor" strokeWidth={0} />
                    <Title>Lista VIP</Title>
                    <Subtitle>Escolha a festa e coloque seu nome na lista.</Subtitle>
                    <TvQr url={profileUrl} label="Coloque seu nome na lista" />
                </MediaSlide>
            ),
        }));
    }
    if (tvSlideEnabled(settings, 'birthdays') && hostname && (!tonight.length || tonight.some(ev => ev.birthdaysEnabled !== false))) {
        const url = absolute(getBirthdayPath(club.slug, hostname));
        const everyone = birthdays.map(l => ({ id: l.id, name: l.birthday!.name.trim(), photo: l.birthday?.photo || '' }));
        const firstName = (name: string) => name.split(' ')[0];
        // Sem aniversariante ainda: um slide só, com o convite
        const groups = everyone.length ? chunkItems(everyone, tvItemsPerSlide(settings, 'birthdays')) : [[]];
        groups.forEach(people => slides.push({
            key: `birthdays-${people[0]?.id ?? 'convite'}`, section: 'Aniversariantes', url,
            node: people.length ? (
                <MediaSlide
                    media={
                        <Carousel
                            round
                            seconds={seconds}
                            header={<p className="text-[5vmin] font-black uppercase tracking-[0.12em] text-red-500">Parabéns!</p>}
                            items={people.map(p => ({
                                id: p.id,
                                image: p.photo,
                                fallback: <span className="text-[10vmin] font-black uppercase text-zinc-400">{p.name.split(' ').map(w => w[0]).slice(0, 2).join('')}</span>,
                            }))}
                            caption={i => <><span className="text-red-500">Bday</span> {firstName(people[i].name)}</>}
                        />
                    }
                >
                    <Cake className="h-[7vmin] w-[7vmin] text-red-500" strokeWidth={1.75} />
                    <Title className="text-[6vmin]">Faça seu aniversário com a gente</Title>
                    <TvQr url={url} label="Cadastre seu aniversário" />
                </MediaSlide>
            ) : (
                <MediaSlide image={club.profilePictureUrl} fallback={<Cake />}>
                    <Cake className="h-[7vmin] w-[7vmin] text-red-500" strokeWidth={1.75} />
                    <Title className="line-clamp-3 text-[6vmin]">Comemore seu aniversário conosco</Title>
                    <TvQr url={url} label="Crie sua lista e chame os amigos" />
                </MediaSlide>
            ),
        }));
    }

    // Troca de slide no tempo escolhido no painel
    const count = slides.length;
    useEffect(() => {
        if (count <= 1) return;
        const t = setInterval(() => setIndex(i => (i + 1) % count), seconds * 1000);
        return () => clearInterval(t);
    }, [count, seconds]);
    useEffect(() => { if (index === 0) setRound(r => r + 1); }, [index]);
    const active = count ? index % count : 0;
    const current = count ? slides[active] : null;

    // Posição dentro da seção atual ("slides dentro dos slides")
    const sectionSlides = current ? slides.filter(s => s.section === current.section) : [];
    const sectionPos = current ? sectionSlides.indexOf(current) : 0;

    return (
        <TvShell cover={club.coverPhotoUrl}>
            <style>{`@keyframes tv-progress { from { transform: scaleX(0); } to { transform: scaleX(1); } }`}</style>
            <div className="flex h-full flex-col">
                {/* Topo: seção atual e a posição dentro dela */}
                <div className="flex shrink-0 items-center justify-between gap-[3vmin] px-[5vmin] pt-[4vmin]">
                    <p className="truncate text-[2.8vmin] font-black uppercase tracking-[0.14em] text-white/80">{current?.section ?? club.name}</p>
                    {sectionSlides.length > 1 && (
                        <div className="flex shrink-0 items-center gap-[1vmin]">
                            {sectionSlides.map((s, i) => (
                                <span key={s.key} className={cn('h-[0.8vmin] rounded-full transition-all duration-500', i === sectionPos ? 'w-[5vmin] bg-white' : 'w-[1.6vmin] bg-white/30')} />
                            ))}
                        </div>
                    )}
                </div>

                <div className="relative min-h-0 flex-1">
                    {/* Todos os slides ficam carregados (fotos prontas): só o atual aparece */}
                    {current ? slides.map((slide, i) => (
                        <div
                            key={slide.key}
                            aria-hidden={i !== active}
                            className={cn(
                                'absolute inset-0 transition-all duration-700 ease-out',
                                i === active ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-[2vmin] opacity-0',
                            )}
                        >
                            {slide.node}
                        </div>
                    )) : (
                        <MediaSlide image={club.profilePictureUrl} fallback={<Calendar />}>
                            <Title>{club.name}</Title>
                            {profileUrl && <TvQr url={profileUrl} label="Agenda, cardápio e listas" />}
                        </MediaSlide>
                    )}
                </div>

                {/* Rodapé: a casa, o endereço do QR code e o tempo do slide */}
                <div className="relative flex shrink-0 items-center gap-[2vmin] px-[5vmin] py-[3vmin]">
                    {club.profilePictureUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={club.profilePictureUrl} alt="" className="h-[6vmin] w-[6vmin] rounded-full object-cover" />
                    )}
                    <span className="shrink-0 text-[2.8vmin] font-black uppercase tracking-[0.08em]">{club.name}</span>
                    {(current?.url || profileUrl) && (
                        <span className="ml-auto min-w-0 truncate text-[3vmin] font-black tracking-[0.02em] text-white">
                            {(current?.url || profileUrl).replace(/^https?:\/\/(www\.)?/, '')}
                        </span>
                    )}
                    {count > 1 && current && (
                        <span
                            key={`bar-${current.key}-${index}`}
                            className="absolute inset-x-[5vmin] top-0 h-[0.4vmin] origin-left rounded-full bg-white/60"
                            style={{ animation: `tv-progress ${seconds}s linear` }}
                        />
                    )}
                </div>
            </div>
        </TvShell>
    );
}

/**
 * Slide em duas colunas: imagem quadrada com cantos arredondados (ou outra mídia) | informações.
 * Com a TV em pé, a imagem fica em cima e as informações embaixo.
 */
function MediaSlide({ image, fallback, badge, media, children }: {
    image?: string; fallback?: ReactNode; badge?: string | null; media?: ReactNode; children: ReactNode;
}) {
    return (
        <div className="flex h-full flex-col items-center gap-[4vmin] px-[5vmin] py-[3vmin] landscape:flex-row landscape:gap-[6vmin]">
            <div className="flex min-h-0 w-full flex-1 items-center justify-center landscape:h-full landscape:flex-none landscape:basis-[46%]">
                {media ?? (
                    <div className="relative aspect-square max-h-full w-full overflow-hidden rounded-[3vmin] bg-zinc-900 shadow-2xl shadow-black/60 portrait:max-w-full landscape:h-full landscape:w-auto landscape:max-w-full">
                        {image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
                        ) : (
                            <div className="flex h-full w-full items-center justify-center text-zinc-600 [&>svg]:h-[14vmin] [&>svg]:w-[14vmin]">{fallback}</div>
                        )}
                        {badge && (
                            <span className="absolute left-[2vmin] top-[2vmin] rounded-full bg-red-600 px-[2vmin] py-[0.9vmin] text-[2.6vmin] font-black uppercase tracking-[0.08em] shadow-lg shadow-black/40">
                                {badge}
                            </span>
                        )}
                    </div>
                )}
            </div>
            <div className="flex min-w-0 shrink-0 flex-col items-center gap-[2vmin] text-center landscape:flex-1 landscape:items-start landscape:text-left">
                {children}
            </div>
        </div>
    );
}

/**
 * Melhor grade para N itens numa área (vmin): testa de 1 a 4 colunas e fica com a que deixa os itens
 * maiores. "scale" 1 = item de 62 x 23 vmin.
 */
function bestGrid(n: number, width: number, height: number): { cols: number; scale: number } {
    const gap = 3;
    let best = { cols: 1, scale: 0 };
    for (let cols = 1; cols <= 4; cols++) {
        const rows = Math.ceil(n / cols);
        const w = (width - gap * (cols - 1)) / cols;
        const h = (height - gap * (rows - 1)) / rows;
        const scale = Math.min(w / 62, h / 23, 1.45);
        if (scale > best.scale + 0.01) best = { cols, scale };
    }
    return best;
}

type GroupItem = { id: string; image?: string; eyebrow?: string | null; title: string; price?: string; oldPrice?: string; detail?: string };

/** Slide com vários itens (foto, nome e preço) e um QR code só: ao lado com a TV deitada, embaixo com ela em pé. */
function GroupSlide({ items, fallback, qrUrl, qrLabel }: { items: GroupItem[]; fallback: ReactNode; qrUrl: string; qrLabel: string }) {
    const lying = bestGrid(items.length, 122, 72);
    const standing = bestGrid(items.length, 90, 116);
    const vars = { '--ul': lying.scale, '--cl': lying.cols, '--up': standing.scale, '--cp': standing.cols } as CSSProperties;
    const u = (vmin: number) => `calc(var(--u) * ${vmin}vmin)`;
    return (
        <div className="flex h-full flex-col items-center gap-[4vmin] px-[5vmin] py-[3vmin] landscape:flex-row landscape:gap-[5vmin]">
            <ul
                style={{ ...vars, gridTemplateColumns: 'repeat(var(--cols), minmax(0, 1fr))' }}
                className="grid min-h-0 w-full min-w-0 flex-1 content-center gap-[3vmin] [--cols:var(--cp)] [--u:var(--up)] landscape:[--cols:var(--cl)] landscape:[--u:var(--ul)]"
            >
                {items.map(item => (
                    <li key={item.id} className="flex min-w-0 items-center" style={{ gap: u(3) }}>
                        <div className="shrink-0 overflow-hidden bg-zinc-900 shadow-xl shadow-black/50" style={{ width: u(23), height: u(23), borderRadius: u(2.4) }}>
                            {item.image ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={item.image} alt="" className="h-full w-full object-cover object-top" />
                            ) : (
                                <div className="flex h-full w-full items-center justify-center text-zinc-600 [&>svg]:h-1/3 [&>svg]:w-1/3">{fallback}</div>
                            )}
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col" style={{ gap: u(1) }}>
                            {item.eyebrow && <p className="font-black uppercase leading-none tracking-[0.08em] text-red-500" style={{ fontSize: u(2.6) }}>{item.eyebrow}</p>}
                            <p className="line-clamp-2 font-black uppercase leading-[1] tracking-tight" style={{ fontSize: u(4) }}>{item.title}</p>
                            {item.price && (
                                <p className="flex flex-wrap items-baseline" style={{ columnGap: u(1.4) }}>
                                    <span className="font-black leading-none" style={{ fontSize: u(4.8) }}>{item.price}</span>
                                    {item.oldPrice && <s className="font-semibold leading-none text-zinc-400" style={{ fontSize: u(2.5) }}>{item.oldPrice}</s>}
                                </p>
                            )}
                            {item.detail && <p className="truncate font-bold uppercase leading-tight tracking-[0.06em] text-zinc-300" style={{ fontSize: u(2.2) }}>{item.detail}</p>}
                        </div>
                    </li>
                ))}
            </ul>
            {qrUrl && <div className="shrink-0 landscape:w-[40vmin]"><TvQr url={qrUrl} label={qrLabel} stacked /></div>}
        </div>
    );
}

function Title({ children, className }: { children: ReactNode; className?: string }) {
    return <h1 className={cn('line-clamp-2 text-[7.5vmin] font-black uppercase leading-[0.95] tracking-tight', className)}>{children}</h1>;
}
function Subtitle({ children }: { children: ReactNode }) {
    return <p className="line-clamp-2 text-[3.2vmin] font-medium leading-snug text-zinc-300">{children}</p>;
}
function Meta({ children, className }: { children: ReactNode; className?: string }) {
    return <p className={cn('text-[2.6vmin] font-bold uppercase tracking-[0.1em] text-zinc-300', className)}>{children}</p>;
}

/** Festa (hoje ou próxima): flyer | data, nome, subtítulo e horário. */
function EventSlide({ event, badge, qrUrl }: { event: Event; badge?: string; qrUrl?: string }) {
    const end = formatHourBRT(event.endDate);
    return (
        <MediaSlide image={event.flyerUrl} fallback={<Calendar />} badge={badge}>
            <p className="text-[6.5vmin] font-black uppercase leading-none tracking-[0.04em] text-red-500">{formatEventDateBRT(event.date, false)}</p>
            <Title>{event.title}</Title>
            {event.subtitle && <Meta>{event.subtitle}</Meta>}
            <p className="text-[4vmin] font-bold uppercase tracking-[0.06em]">{formatHourBRT(event.date)}{end ? ` às ${end}` : ''}</p>
            {qrUrl && <TvQr url={qrUrl} label="Agenda, cardápio e listas" />}
        </MediaSlide>
    );
}

/** Várias festas num slide só: data (ou "Agora"/"Hoje"), nome e horário de cada uma. */
function EventsGroupSlide({ events, eyebrow, qrUrl }: { events: Event[]; eyebrow: (ev: Event) => string; qrUrl: string }) {
    return (
        <GroupSlide
            qrUrl={qrUrl}
            qrLabel="Agenda, cardápio e listas"
            fallback={<Calendar />}
            items={events.map(ev => {
                const end = formatHourBRT(ev.endDate);
                return {
                    id: ev.id,
                    image: ev.flyerUrl,
                    eyebrow: eyebrow(ev),
                    title: ev.title,
                    detail: `${formatHourBRT(ev.date)}${end ? ` às ${end}` : ''}`,
                };
            })}
        />
    );
}

/** QR code com fundo branco e a chamada ao lado ("stacked": embaixo, com a TV deitada). */
function TvQr({ url, label, stacked }: { url: string; label: string; stacked?: boolean }) {
    if (!url) return null;
    return (
        <div className={cn('mt-[1vmin] flex items-center gap-[3vmin]', stacked && 'landscape:mt-0 landscape:flex-col landscape:[&>p]:text-center')}>
            <div className="shrink-0 rounded-[2vmin] bg-white p-[1.6vmin]">
                <QRCodeSVG value={url} size={512} style={{ width: '20vmin', height: '20vmin' }} />
            </div>
            <p className="max-w-[30vmin] text-left text-[3vmin] font-black uppercase leading-tight tracking-[0.04em]">
                {label}
                <span className="mt-[1vmin] block text-[2vmin] font-bold tracking-[0.1em] text-zinc-400">Aponte a câmera do celular</span>
            </p>
        </div>
    );
}

/**
 * Carrossel dentro da imagem do slide: o item maior no centro e os vizinhos menores
 * nas laterais, girando sozinho. Bolinhas (aniversariantes) ou quadrados arredondados (flyers).
 */
function Carousel({ items, seconds, round, header, caption }: {
    items: { id: string; image?: string; fallback: ReactNode }[];
    seconds: number;
    round?: boolean;
    header?: ReactNode;
    caption: (index: number) => ReactNode;
}) {
    const n = items.length;
    const [cur, setCur] = useState(0);
    useEffect(() => {
        if (n <= 1) return;
        const t = setInterval(() => setCur(c => (c + 1) % n), Math.max(1.5, seconds / n) * 1000);
        return () => clearInterval(t);
    }, [n, seconds]);
    if (!n) return null;
    const center = cur % n;
    const size = round ? 32 : 38; // vmin
    return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-[3vmin]">
            {header}
            <div className="relative w-full max-w-[80vmin]" style={{ height: `${size + 2}vmin` }}>
                {items.map((item, i) => {
                    const rel = (i - center + n) % n;
                    const pos = rel === 0 ? 0 : rel === 1 ? 1 : rel === n - 1 ? -1 : null;
                    const style = pos === 0
                        ? { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, zIndex: 3 }
                        : pos !== null
                            ? { transform: `translate(-50%, -50%) translateX(${pos * size * 0.78}vmin) scale(0.55)`, opacity: 0.55, zIndex: 2 }
                            : { transform: 'translate(-50%, -50%) scale(0.3)', opacity: 0, zIndex: 1 };
                    return (
                        <div
                            key={item.id}
                            style={{ ...style, width: `${size}vmin`, height: `${size}vmin` }}
                            className={cn(
                                'absolute left-1/2 top-1/2 overflow-hidden bg-zinc-800 shadow-2xl shadow-black/60 transition-all duration-700 ease-out',
                                round ? 'rounded-full border-[0.7vmin]' : 'rounded-[3vmin]',
                                round && (pos === 0 ? 'border-red-500' : 'border-white/30'),
                            )}
                        >
                            {item.image ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={item.image} alt="" className="h-full w-full object-cover object-top" />
                            ) : (
                                <div className="flex h-full w-full items-center justify-center text-zinc-600 [&>svg]:h-[12vmin] [&>svg]:w-[12vmin]">{item.fallback}</div>
                            )}
                        </div>
                    );
                })}
            </div>
            <p key={items[center].id} className="line-clamp-2 max-w-full text-center text-[6vmin] font-black uppercase leading-none tracking-tight animate-in fade-in duration-700">
                {caption(center)}
            </p>
        </div>
    );
}
