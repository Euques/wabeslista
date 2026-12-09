'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useParams } from 'next/navigation';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { QRCodeSVG } from 'qrcode.react';
import { Cake, Crown, Loader2, Wine } from 'lucide-react';
import { useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { useClubBySlug } from '@/hooks/use-club-by-slug';
import { useClubEvents } from '@/hooks/use-club-events';
import { useNow } from '@/hooks/use-now';
import { useClubPromotions } from '@/components/club/promotions';
import { usePublicGuestLists } from '@/components/club/guest-list-buttons';
import { eventDayStatus, formatEventDateBRT, formatHourBRT, getClubUrl, isEventOver, cn } from '@/lib/utils';
import { formatPrice } from '@/lib/menu';
import { formatPromotionSchedule, promotionDayLabel, splitPromotionsByToday, type ResolvedPromotion } from '@/lib/promotions';
import { getBirthdayPath, getGuestListPath, isListOpen } from '@/lib/guest-list';
import { joinNames, tvSeconds, tvSlideEnabled } from '@/lib/tv';
import type { Event, GuestList, NightclubProfile } from '@/types';

/**
 * TV da casa (/tv): slides em tela cheia com o que já está no perfil — festa de hoje,
 * promoções, próximos eventos, lista VIP e aniversariantes. Funciona com a TV deitada
 * (horizontal) ou em pé (vertical) e atualiza sozinha.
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

/** Tela cheia preta, por cima de tudo, sem cursor. */
function TvShell({ children }: { children: ReactNode }) {
    return <div className="fixed inset-0 z-[100] cursor-none select-none overflow-hidden bg-black text-white">{children}</div>;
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

/** Aniversariantes (listas de aniversário ativas) de uma festa, em tempo real. */
function useBirthdayLists(clubId?: string, eventId?: string): GuestList[] {
    const firestore = useFirestore();
    const [lists, setLists] = useState<GuestList[]>([]);
    useEffect(() => {
        if (!firestore || !clubId || !eventId) { setLists([]); return; }
        const q = query(collection(firestore, 'nightclubProfiles', clubId, 'agenda', eventId, 'guestLists'), where('type', '==', 'birthday'));
        return onSnapshot(q, snap => {
            setLists(snap.docs.map(d => ({ ...(d.data() as GuestList), id: d.id })).filter(l => l.isActive && l.birthday?.name));
        }, () => setLists([]));
    }, [firestore, clubId, eventId]);
    return lists;
}

/** Endereço completo (para o QR code), no domínio da plataforma ou no próprio do clube. */
function useAbsoluteUrl(): (path: string) => string {
    const [origin, setOrigin] = useState('');
    useEffect(() => setOrigin(window.location.origin), []);
    return (path: string) => (path.startsWith('http') ? path : `${origin}${path}`);
}

type Slide = { key: string; node: ReactNode };

function TvSlideshow({ club }: { club: NightclubProfile }) {
    const now = useNow(30_000);
    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);
    const absolute = useAbsoluteUrl();
    const settings = club.tv;
    const seconds = tvSeconds(settings);

    // Festas que ainda não terminaram (a TV fica ligada por horas: refiltra com o relógio)
    const { events: allEvents } = useClubEvents(club.id);
    const events = useMemo(() => (now ? allEvents.filter(ev => !isEventOver(ev, now)) : allEvents), [allEvents, now]);
    const tonight = now ? events.find(ev => eventDayStatus(ev, now)) : undefined;
    const upcoming = events.filter(ev => ev.id !== tonight?.id).slice(0, 4);
    const vipEvent = tonight ?? events[0];

    const vipList = usePublicGuestLists(club.id, vipEvent?.id)
        .filter(l => l.type !== 'birthday' && isListOpen(l, now?.getTime()))[0];
    const birthdays = useBirthdayLists(club.id, tonight?.id);

    const promotions = useClubPromotions(club.id, club);
    const todayPromos = useMemo(() => splitPromotionsByToday(promotions, now).today, [promotions, now]);

    const slides: Slide[] = [];
    if (tvSlideEnabled(settings, 'tonight') && tonight && now) {
        slides.push({ key: `tonight-${tonight.id}`, node: <TonightSlide event={tonight} status={eventDayStatus(tonight, now)} /> });
    }
    if (tvSlideEnabled(settings, 'promotions')) {
        // Até 4 promoções por slide
        for (let i = 0; i < todayPromos.length; i += 4) {
            const chunk = todayPromos.slice(i, i + 4);
            slides.push({ key: `promos-${i}`, node: <PromotionsSlide promotions={chunk} now={now} /> });
        }
    }
    if (tvSlideEnabled(settings, 'upcoming') && upcoming.length) {
        slides.push({ key: 'upcoming', node: <UpcomingSlide events={upcoming} /> });
    }
    if (tvSlideEnabled(settings, 'vip') && vipEvent && vipList && hostname) {
        slides.push({
            key: `vip-${vipList.id}`,
            node: <VipSlide event={vipEvent} list={vipList} url={absolute(getGuestListPath(club.slug, vipEvent.id, vipList.id, hostname))} />,
        });
    }
    if (tvSlideEnabled(settings, 'birthdays') && hostname && (!tonight || tonight.birthdaysEnabled !== false)) {
        slides.push({
            key: 'birthdays',
            node: <BirthdaysSlide names={birthdays.map(l => l.birthday!.name.trim())} photos={birthdays.map(l => l.birthday?.photo || '').filter(Boolean)} url={absolute(getBirthdayPath(club.slug, hostname))} />,
        });
    }

    // Troca de slide no tempo escolhido no painel
    const [index, setIndex] = useState(0);
    const count = slides.length;
    useEffect(() => {
        if (count <= 1) return;
        const t = setInterval(() => setIndex(i => (i + 1) % count), seconds * 1000);
        return () => clearInterval(t);
    }, [count, seconds]);
    const current = count ? slides[index % count] : null;

    return (
        <TvShell>
            <style>{`@keyframes tv-progress { from { transform: scaleX(0); } to { transform: scaleX(1); } }`}</style>
            <div className="flex h-full flex-col">
                <div className="relative min-h-0 flex-1">
                    {/* Todos os slides ficam carregados (fotos prontas): só o atual aparece */}
                    {current ? slides.map((slide, i) => (
                        <div
                            key={slide.key}
                            aria-hidden={i !== index % count}
                            className={cn('absolute inset-0 transition-opacity duration-700', i === index % count ? 'opacity-100' : 'pointer-events-none opacity-0')}
                        >
                            {slide.node}
                        </div>
                    )) : (
                        <IdleSlide club={club} url={hostname ? absolute(getClubUrl(club, hostname)) : ''} />
                    )}
                </div>
                {/* Rodapé: a casa e o tempo do slide */}
                <div className="relative flex shrink-0 items-center gap-[2vmin] px-[4vmin] py-[2.5vmin]">
                    {club.profilePictureUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={club.profilePictureUrl} alt="" className="h-[6vmin] w-[6vmin] rounded-full object-cover" />
                    )}
                    <span className="truncate text-[3vmin] font-black uppercase tracking-[0.06em]">{club.name}</span>
                    {count > 1 && (
                        <span className="ml-auto flex gap-[1vmin]">
                            {slides.map((s, i) => (
                                <span key={s.key} className={cn('h-[1vmin] w-[1vmin] rounded-full', i === index % count ? 'bg-white' : 'bg-zinc-700')} />
                            ))}
                        </span>
                    )}
                    {count > 1 && current && (
                        <span
                            key={`bar-${current.key}-${index}`}
                            className="absolute inset-x-0 top-0 h-[0.5vmin] origin-left bg-white/70"
                            style={{ animation: `tv-progress ${seconds}s linear` }}
                        />
                    )}
                </div>
            </div>
        </TvShell>
    );
}

/** Largura dos cards com a TV deitada, pela quantidade (poucos cards ficam centralizados). */
const TV_CARD_WIDTH: Record<number, string> = {
    1: 'landscape:w-[42%]',
    2: 'landscape:w-[34%]',
    3: 'landscape:w-[28%]',
    4: 'landscape:w-[23%]',
};

/** Título pequeno em cima de cada slide. */
function Kicker({ children, className }: { children: ReactNode; className?: string }) {
    return <p className={cn('text-[2.6vmin] font-bold uppercase tracking-[0.12em] text-zinc-400', className)}>{children}</p>;
}

/** QR code com fundo branco e a chamada embaixo. */
function TvQr({ url, label }: { url: string; label: string }) {
    return (
        <div className="flex shrink-0 flex-col items-center gap-[1.5vmin]">
            <div className="rounded-[2vmin] bg-white p-[2vmin]">
                <QRCodeSVG value={url} size={512} style={{ width: '28vmin', height: '28vmin' }} />
            </div>
            <p className="text-center text-[2.4vmin] font-bold uppercase tracking-[0.1em] text-zinc-300">{label}</p>
        </div>
    );
}

/** "TER 02 JAN 17H às 04H" */
function eventWhen(event: Event) {
    const end = formatHourBRT(event.endDate);
    return `${formatEventDateBRT(event.date)}${end ? ` às ${end}` : ''}`;
}

function TonightSlide({ event, status }: { event: Event; status: 'agora' | 'hoje' | null }) {
    return (
        <div className="flex h-full flex-col items-center gap-[4vmin] p-[5vmin] landscape:flex-row">
            {event.flyerUrl && (
                <div className="flex min-h-0 w-full flex-1 items-center justify-center landscape:h-full landscape:w-auto landscape:flex-none landscape:basis-1/2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={event.flyerUrl} alt={event.title} className="max-h-full max-w-full rounded-[3vmin] object-contain" />
                </div>
            )}
            <div className="flex shrink-0 flex-col items-center gap-[2vmin] text-center landscape:flex-1 landscape:items-start landscape:text-left">
                <p className="text-[5vmin] font-black uppercase tracking-[0.08em] text-red-500">{status === 'agora' ? 'Agora' : 'Hoje'}</p>
                <h1 className="text-[9vmin] font-black uppercase leading-[0.95] tracking-tight">{event.title}</h1>
                {event.subtitle && <p className="text-[3.4vmin] font-semibold uppercase tracking-[0.08em] text-zinc-400">{event.subtitle}</p>}
                <p className="text-[4vmin] font-bold uppercase tracking-[0.06em]">{eventWhen(event)}</p>
            </div>
        </div>
    );
}

function PromotionsSlide({ promotions, now }: { promotions: ResolvedPromotion[]; now: Date | null }) {
    return (
        <div className="flex h-full flex-col p-[5vmin]">
            <Kicker>{promotions.length === 1 ? 'Promoção de hoje' : 'Promoções de hoje'}</Kicker>
            {/* Em pé: grade de 1 ou 2 colunas. Deitada: lado a lado, centralizado */}
            <div className={cn(
                'mt-[3vmin] grid min-h-0 flex-1 gap-[3vmin] landscape:flex landscape:justify-center',
                promotions.length === 1 ? 'grid-cols-1' : 'grid-cols-2',
            )}>
                {promotions.map(({ promo, item }) => {
                    const original = formatPrice(item.price);
                    return (
                        <div key={promo.id} className={cn('flex min-h-0 flex-col overflow-hidden rounded-[3vmin] bg-zinc-900', TV_CARD_WIDTH[promotions.length])}>
                            <div className="relative min-h-0 flex-1 bg-zinc-800">
                                {item.photoUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={item.photoUrl} alt={item.name} className="absolute inset-0 h-full w-full object-cover" />
                                ) : (
                                    <div className="flex h-full items-center justify-center"><Wine className="h-[10vmin] w-[10vmin] text-zinc-600" /></div>
                                )}
                                <PromoNowBadge promo={promo} now={now} />
                            </div>
                            <div className="space-y-[1vmin] p-[2.5vmin]">
                                <p className="line-clamp-2 text-[3.2vmin] font-black uppercase leading-tight">{item.name}</p>
                                <p className="flex flex-wrap items-baseline gap-x-[1.5vmin]">
                                    <span className="text-[6vmin] font-black leading-none">{formatPrice(promo.price)}</span>
                                    {original && item.price !== promo.price && <s className="text-[2.6vmin] font-semibold text-zinc-500">{original}</s>}
                                </p>
                                <p className="text-[2vmin] font-semibold uppercase tracking-[0.06em] text-zinc-400">{formatPromotionSchedule(promo)}</p>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

/** Selo "Agora" / "Hoje" em cima da foto da promoção. */
function PromoNowBadge({ promo, now }: { promo: ResolvedPromotion['promo']; now: Date | null }) {
    // Mesmo texto do cardápio: "Agora" (valendo) ou "Hoje"
    const label = now ? promotionDayLabel(promo, now) : null;
    if (!label) return null;
    return (
        <span className="absolute left-[1.5vmin] top-[1.5vmin] rounded-full bg-red-600 px-[1.8vmin] py-[0.8vmin] text-[2.2vmin] font-black uppercase tracking-[0.06em]">
            {label}
        </span>
    );
}

function UpcomingSlide({ events }: { events: Event[] }) {
    return (
        <div className="flex h-full flex-col p-[5vmin]">
            <Kicker>Próximos eventos</Kicker>
            <div className="mt-[3vmin] grid min-h-0 flex-1 grid-cols-1 gap-[3vmin] landscape:flex landscape:justify-center">
                {events.map(ev => (
                    <div key={ev.id} className={cn('flex min-h-0 items-center gap-[3vmin] overflow-hidden rounded-[3vmin] bg-zinc-900 p-[2vmin] landscape:flex-col landscape:items-stretch landscape:p-0', TV_CARD_WIDTH[Math.max(3, events.length)])}>
                        <div className="relative aspect-square h-full shrink-0 overflow-hidden rounded-[2vmin] bg-zinc-800 landscape:aspect-auto landscape:h-auto landscape:min-h-0 landscape:flex-1 landscape:rounded-none">
                            {ev.flyerUrl && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={ev.flyerUrl} alt={ev.title} className="absolute inset-0 h-full w-full object-cover object-top" />
                            )}
                        </div>
                        <div className="min-w-0 space-y-[1vmin] landscape:p-[2.5vmin]">
                            <p className="text-[2.6vmin] font-bold uppercase tracking-[0.08em] text-red-500">{formatEventDateBRT(ev.date)}</p>
                            <p className="line-clamp-2 text-[3.6vmin] font-black uppercase leading-tight">{ev.title}</p>
                            {ev.subtitle && <p className="truncate text-[2.2vmin] font-semibold uppercase tracking-[0.06em] text-zinc-400">{ev.subtitle}</p>}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

function VipSlide({ event, list, url }: { event: Event; list: GuestList; url: string }) {
    return (
        <div className="flex h-full flex-col items-center justify-center gap-[5vmin] p-[5vmin] text-center landscape:flex-row landscape:text-left">
            <div className="flex flex-col items-center gap-[2vmin] landscape:flex-1 landscape:items-start">
                <Crown className="h-[9vmin] w-[9vmin]" fill="currentColor" strokeWidth={0} />
                <h1 className="text-[8vmin] font-black uppercase leading-[0.95] tracking-tight">{list.title}</h1>
                <p className="text-[3.6vmin] font-semibold uppercase tracking-[0.08em] text-zinc-400">{event.title} · {formatEventDateBRT(event.date)}</p>
                <p className="text-[4vmin] font-bold uppercase tracking-[0.06em]">Coloque seu nome na lista</p>
            </div>
            <TvQr url={url} label="Aponte a câmera do celular" />
        </div>
    );
}

function BirthdaysSlide({ names, photos, url }: { names: string[]; photos: string[]; url: string }) {
    return (
        <div className="flex h-full flex-col items-center justify-center gap-[5vmin] p-[5vmin] text-center landscape:flex-row landscape:text-left">
            <div className="flex min-w-0 flex-col items-center gap-[2.5vmin] landscape:flex-1 landscape:items-start">
                <Cake className="h-[9vmin] w-[9vmin] text-red-500" strokeWidth={1.75} />
                {names.length > 0 ? (
                    <>
                        <p className="text-[4vmin] font-bold uppercase tracking-[0.08em] text-red-500">Parabéns pelo seu dia</p>
                        {photos.length > 0 && (
                            <div className="flex -space-x-[2vmin]">
                                {photos.slice(0, 6).map((src, i) => (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img key={i} src={src} alt="" className="h-[12vmin] w-[12vmin] rounded-full border-[0.6vmin] border-black object-cover" />
                                ))}
                            </div>
                        )}
                        <h1 className="line-clamp-3 text-[7vmin] font-black uppercase leading-[1] tracking-tight">{joinNames(names)}</h1>
                        <p className="text-[4vmin] font-bold uppercase tracking-[0.06em] text-zinc-300">Comemore conosco</p>
                    </>
                ) : (
                    <>
                        <h1 className="text-[8vmin] font-black uppercase leading-[0.95] tracking-tight">Comemore seu aniversário conosco</h1>
                        <p className="text-[3.6vmin] font-semibold uppercase tracking-[0.08em] text-zinc-400">Crie sua lista e chame os amigos</p>
                    </>
                )}
            </div>
            <TvQr url={url} label="Aponte a câmera do celular" />
        </div>
    );
}

/** Sem nada para mostrar: a casa e o QR code do perfil. */
function IdleSlide({ club, url }: { club: NightclubProfile; url: string }) {
    return (
        <div className="flex h-full flex-col items-center justify-center gap-[4vmin] p-[5vmin] text-center">
            {club.profilePictureUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={club.profilePictureUrl} alt="" className="h-[24vmin] w-[24vmin] rounded-full object-cover" />
            )}
            <h1 className="text-[8vmin] font-black uppercase tracking-tight">{club.name}</h1>
            {url && <TvQr url={url} label="Agenda, cardápio e listas" />}
        </div>
    );
}
