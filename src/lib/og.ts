import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { initializeApp, getApps } from 'firebase/app';
import { collection, doc, getDoc, getDocs, getFirestore, limit, orderBy, query, Timestamp, where } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import { EVENT_QUERY_LOOKBACK_MS, formatInBRT, getSafeDate, isEventOver } from '@/lib/utils';
import type { Event, GuestList, NightclubProfile } from '@/types';
import { clubAppBase, clubAppFile, clubShortName, IOS_SPLASH_SIZES, logoVersion, textVersion } from '@/lib/club-app';

/**
 * Tags Open Graph dinâmicas: cada link compartilhado (perfil, agenda, festa, convite,
 * aniversariante) sai com título, descrição e imagem do próprio conteúdo.
 */

const FALLBACK_IMAGE = 'https://club.wabes.com.br/tumb.jpg';

const db = () => {
    if (!getApps().length) initializeApp(firebaseConfig);
    return getFirestore();
};

export async function ogClub(identifier: string): Promise<NightclubProfile | null> {
    try {
        const id = decodeURIComponent(identifier);
        const col = collection(db(), 'nightclubProfiles');
        const [bySlug, byDomain] = await Promise.all([
            getDocs(query(col, where('slug', '==', id), limit(1))),
            getDocs(query(col, where('customDomain', '==', id), limit(1))),
        ]);
        const snap = !bySlug.empty ? bySlug : byDomain;
        if (snap.empty) return null;
        return { ...(snap.docs[0].data() as NightclubProfile), id: snap.docs[0].id };
    } catch {
        return null;
    }
}

export async function ogEvent(clubId: string, eventId: string): Promise<Event | null> {
    try {
        const snap = await getDoc(doc(db(), 'nightclubProfiles', clubId, 'agenda', eventId));
        return snap.exists() ? ({ ...(snap.data() as Event), id: snap.id }) : null;
    } catch {
        return null;
    }
}

export async function ogList(clubId: string, eventId: string, listId: string): Promise<GuestList | null> {
    try {
        const snap = await getDoc(doc(db(), 'nightclubProfiles', clubId, 'agenda', eventId, 'guestLists', listId));
        return snap.exists() ? ({ ...(snap.data() as GuestList), id: snap.id }) : null;
    } catch {
        return null;
    }
}

export async function ogUpcomingEvents(clubId: string, max = 4): Promise<Event[]> {
    try {
        // Inclui festas que já começaram e ainda não terminaram
        const since = Timestamp.fromMillis(Date.now() - EVENT_QUERY_LOOKBACK_MS);
        const snap = await getDocs(query(
            collection(db(), 'nightclubProfiles', clubId, 'agenda'),
            where('date', '>=', since), orderBy('date', 'asc'), limit(max + 6),
        ));
        return snap.docs.map(d => ({ ...(d.data() as Event), id: d.id })).filter(ev => !isEventOver(ev)).slice(0, max);
    } catch {
        return [];
    }
}

/** "qui., 03 de dez. · 23h" */
export function ogDate(date: Event['date']): string {
    const d = getSafeDate(date);
    if (!d) return '';
    const day = formatInBRT(d, { weekday: 'short', day: '2-digit', month: 'short' });
    const time = formatInBRT(d, { hour: '2-digit', minute: '2-digit', hour12: false }).replace(':00', 'h').replace(':', 'h');
    return `${day} · ${time}`;
}

/** Partes da data em maiúsculas: { weekday: "SÁBADO", day: "12", month: "DEZ", time: "17H" } */
export function ogDateParts(date: Event['date']) {
    const d = getSafeDate(date);
    if (!d) return { weekday: '', day: '', month: '', time: '' };
    const clean = (s: string) => s.replace(/\./g, '').toUpperCase();
    return {
        weekday: clean(formatInBRT(d, { weekday: 'long' })).replace(/-FEIRA$/, ''),
        day: formatInBRT(d, { day: '2-digit' }),
        month: clean(formatInBRT(d, { month: 'short' })),
        time: formatInBRT(d, { hour: '2-digit', minute: '2-digit', hour12: false }).replace(':00', 'H').replace(':', 'H'),
    };
}

/** "SÁB, 12 DEZ · 17H" */
export function ogDateUpper(date: Event['date']): string {
    const { weekday, day, month, time } = ogDateParts(date);
    return day ? `${weekday.slice(0, 3)}, ${day} ${month} · ${time}` : '';
}

/** Data curta: "03/12" */
export function ogShortDate(date: Event['date']): string {
    const d = getSafeDate(date);
    return d ? formatInBRT(d, { day: '2-digit', month: '2-digit' }) : '';
}

export function clip(text: string | undefined, max = 180): string {
    const t = (text ?? '').replace(/\s+/g, ' ').trim();
    return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** Garante pontuação no fim, para emendar com a frase seguinte. */
function sentence(text: string): string {
    return text && !/[.!?…]$/.test(text) ? `${text}.` : text;
}

/** Endereço do site atual (domínio da plataforma ou domínio próprio do clube). */
export async function siteOrigin(): Promise<string> {
    const h = await headers();
    const host = (h.get('x-forwarded-host') ?? h.get('host') ?? 'club.wabes.com.br').split(',')[0].trim();
    const proto = h.get('x-forwarded-proto')?.split(',')[0].trim()
        ?? (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
    return `${proto}://${host}`;
}

/**
 * Prévia de link gerada no tamanho certo (1200×630): o flyer da festa inteiro (ou o logo do
 * clube sobre a capa), sem sair cortado no WhatsApp, Instagram e Facebook.
 */
async function shareImage(club: NightclubProfile, event?: Event | null): Promise<string> {
    const origin = await siteOrigin();
    const base = clubAppBase(club.slug, new URL(origin).hostname);
    if (event?.id) {
        // Muda quando muda o flyer, o nome, a data, as listas ou a casa: o WhatsApp busca a prévia nova
        const key = [event.flyerUrl, event.title, getSafeDate(event.date)?.getTime(), event.vipListEnabled, event.birthdaysEnabled, club.name, club.profilePictureUrl, 'tv1'].join('|');
        return `${origin}${clubAppFile(base, `compartilhar/${event.id}`)}?v=${textVersion(key)}`;
    }
    return `${origin}${clubAppFile(base, 'compartilhar')}?v=${textVersion(`${club.profilePictureUrl}|${club.coverPhotoUrl}`)}`;
}

/** Fotos guardadas como data URL não servem de prévia: só URLs http(s). */
export function usableImage(...candidates: (string | undefined | null)[]): string | undefined {
    return candidates.find((c): c is string => !!c && /^https?:\/\//.test(c));
}

/**
 * App do clube (PWA) nas páginas dele: manifesto próprio, ícone do iPhone, nome embaixo do
 * ícone e telas de abertura — tudo gerado do logo, no domínio da plataforma ou no próprio.
 */
function clubAppMetadata(club: NightclubProfile, origin: string): Metadata {
    const base = clubAppBase(club.slug, new URL(origin).hostname);
    const v = logoVersion(club);
    return {
        manifest: clubAppFile(base, 'manifest'),
        icons: {
            // Ícone da aba (foto de perfil do clube): white label, sem o ícone da plataforma
            ...(usableImage(club.profilePictureUrl) ? { icon: usableImage(club.profilePictureUrl) } : {}),
            apple: `${clubAppFile(base, 'icone/apple')}?v=${v}`,
        },
        appleWebApp: {
            capable: true,
            title: clubShortName(club.name),
            statusBarStyle: 'black-translucent',
            startupImage: IOS_SPLASH_SIZES.map(s => ({
                url: `${clubAppFile(base, 'abertura')}?w=${s.w * s.scale}&h=${s.h * s.scale}&v=${v}`,
                media: `(device-width: ${s.w}px) and (device-height: ${s.h}px) and (-webkit-device-pixel-ratio: ${s.scale}) and (orientation: portrait)`,
            })),
        },
    };
}

export async function buildMetadata({
    title, description, image, imageAlt, siteName, club,
}: {
    title: string; description: string; image?: string; imageAlt?: string; siteName?: string;
    /** Página de um clube: ícone e app (PWA) do próprio clube. */
    club?: NightclubProfile;
}): Promise<Metadata> {
    const origin = await siteOrigin();
    const img = image || FALLBACK_IMAGE;
    return {
        metadataBase: new URL(origin),
        title,
        ...(club?.slug ? clubAppMetadata(club, origin) : {}),
        description,
        openGraph: {
            title,
            description,
            siteName: siteName || 'Club',
            locale: 'pt_BR',
            type: 'website',
            // Imagens geradas pelo site já saem em 1200×630
            images: [{ url: img, alt: imageAlt || title, ...(img.startsWith(origin) ? { width: 1200, height: 630 } : {}) }],
        },
        twitter: {
            card: 'summary_large_image',
            title,
            description,
            images: [img],
        },
    };
}

export const notFoundMetadata: Metadata = { title: 'Não encontrado | Club' };

/** Local da casa para descrições: "O Bar · Suzano - SP". */
export function clubPlace(club: NightclubProfile): string {
    return [club.name, club.location].filter(Boolean).join(' · ');
}

// ---------- Metadados prontos por tipo de página ----------

export async function clubProfileMetadata(slug: string): Promise<Metadata> {
    const club = await ogClub(slug);
    if (!club) return notFoundMetadata;
    const next = await ogUpcomingEvents(club.id, 3);
    const agenda = next.length
        ? `Próximas festas: ${next.map(e => `${e.title} (${ogShortDate(e.date)})`).join(', ')}.`
        : '';
    return buildMetadata({
        title: club.name,
        description: clip([sentence(clip(club.bio, 110)), agenda || `Agenda, listas e aniversários${club.location ? ` · ${club.location}` : ''}.`].filter(Boolean).join(' ')),
        image: await shareImage(club),
        siteName: club.name,
        club,
    });
}

export async function clubAgendaMetadata(slug: string): Promise<Metadata> {
    const club = await ogClub(slug);
    if (!club) return notFoundMetadata;
    const next = await ogUpcomingEvents(club.id, 4);
    return buildMetadata({
        title: `Agenda · ${club.name}`,
        description: next.length
            ? clip(`Próximas festas: ${next.map(e => `${e.title} (${ogShortDate(e.date)})`).join(' · ')}`)
            : `Todas as próximas festas do ${club.name} em um só lugar.`,
        image: await shareImage(club, next[0]),
        siteName: club.name,
        club,
    });
}

export async function eventMetadata(slug: string, eventId: string): Promise<Metadata> {
    const club = await ogClub(slug);
    if (!club) return notFoundMetadata;
    const event = await ogEvent(club.id, eventId);
    if (!event) return notFoundMetadata;
    const extras = [
        event.vipListEnabled ? '✅ Lista VIP aberta' : '',
        event.birthdaysEnabled !== false ? '🎂 Comemore seu aniversário' : '',
    ].filter(Boolean).join('   ');
    const place = [event.venue || club.name, event.city || club.location].filter(Boolean).join(' · ');
    // Uma informação por linha (o espaço antes da quebra evita palavras grudadas onde a quebra some)
    return buildMetadata({
        title: `${event.title} | ${ogDateUpper(event.date)}`,
        description: [
            `📍 ${place}`,
            extras,
            clip(event.description, 110),
        ].filter(Boolean).join(' \n'),
        image: await shareImage(club, event),
        imageAlt: event.title,
        siteName: club.name,
        club,
    });
}

export async function guestListMetadata(slug: string, eventId: string, listId: string): Promise<Metadata> {
    const club = await ogClub(slug);
    if (!club) return notFoundMetadata;
    const [event, list] = await Promise.all([ogEvent(club.id, eventId), ogList(club.id, eventId, listId)]);
    if (!event || !list) return notFoundMetadata;
    const when = ogDate(event.date);

    if (list.type === 'birthday' && list.birthday?.name) {
        const name = list.birthday.name;
        const origin = await siteOrigin();
        // Prévia composta: foto do aniversariante + nome + festa (a foto fica guardada no próprio documento)
        const image = `${origin}/api/og/aniversario?c=${encodeURIComponent(club.id)}&e=${encodeURIComponent(eventId)}&l=${encodeURIComponent(listId)}`;
        return buildMetadata({
            title: `Bday ${name} 🎂 · ${event.title}`,
            description: clip(`${name} vai comemorar no ${club.name} — ${when}. Coloque seu nome na lista de aniversário!${event.birthdayRules ? ` ${event.birthdayRules}` : ''}`),
            image,
            imageAlt: `Bday ${name}`,
            siteName: club.name,
            club,
        });
    }

    const rules = list.rules || (list.autoVip ? event.vipListRules : undefined);
    return buildMetadata({
        title: `${list.title} · ${event.title}`,
        description: clip(`Coloque seu nome na ${list.title.toLowerCase().startsWith('lista') ? list.title : `lista ${list.title}`} — ${event.title}, ${when} no ${club.name}.${rules ? ` ${rules}` : ''}`),
        image: await shareImage(club, event),
        imageAlt: event.title,
        siteName: club.name,
        club,
    });
}

export async function clubMenuMetadata(slug: string): Promise<Metadata> {
    const club = await ogClub(slug);
    if (!club) return notFoundMetadata;
    return buildMetadata({
        title: `Cardápio · ${club.name}`,
        description: `Bebidas, porções e preços do ${club.name}.`,
        image: await shareImage(club),
        siteName: club.name,
        club,
    });
}

export async function birthdayCreateMetadata(slug: string): Promise<Metadata> {
    const club = await ogClub(slug);
    if (!club) return notFoundMetadata;
    return buildMetadata({
        title: `Comemore seu aniversário no ${club.name} 🎂`,
        description: 'Escolha a festa, crie sua lista com foto e chame os amigos. É rápido e grátis.',
        image: await shareImage(club),
        siteName: club.name,
        club,
    });
}

export async function birthdaysListMetadata(slug: string): Promise<Metadata> {
    const club = await ogClub(slug);
    if (!club) return notFoundMetadata;
    return buildMetadata({
        title: `Aniversariantes · ${club.name}`,
        description: `Veja quem vai comemorar o aniversário nas próximas festas do ${club.name} e coloque seu nome na lista.`,
        image: await shareImage(club),
        siteName: club.name,
        club,
    });
}
