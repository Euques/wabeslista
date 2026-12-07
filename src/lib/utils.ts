import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { format, toDate } from 'date-fns';
import { Timestamp } from 'firebase/firestore';
import { ptBR } from 'date-fns/locale';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Duração usada só em eventos antigos, salvos sem horário de término: 5 horas depois do início.
 * Eventos com término (endDate) somem exatamente no horário de término.
 */
export const EVENT_VISIBLE_HOURS = 5;
export const EVENT_VISIBLE_MS = EVENT_VISIBLE_HOURS * 60 * 60 * 1000;

/**
 * Buscas por data de início: volta 24h para pegar festas longas que ainda não terminaram
 * (o resultado é filtrado depois com isEventOver).
 */
export const EVENT_QUERY_LOOKBACK_MS = 24 * 60 * 60 * 1000;

/** Fim do evento: o término salvo ou, em eventos antigos sem ele, início + 5h. */
export function getEventEnd(event: { date: any; endDate?: any }): Date | null {
  const end = getSafeDate(event.endDate);
  if (end) return end;
  const start = getSafeDate(event.date);
  return start ? new Date(start.getTime() + EVENT_VISIBLE_MS) : null;
}

/** O evento já terminou? (sem data = considera terminado) */
export function isEventOver(event: { date: any; endDate?: any }, now: Date = new Date()): boolean {
  const end = getEventEnd(event);
  return !end || end.getTime() < now.getTime();
}

/** O evento está acontecendo agora (entre o início e o término)? */
export function isEventHappening(event: { date: any; endDate?: any }, now: Date = new Date()): boolean {
  const start = getSafeDate(event.date);
  return !!start && now.getTime() >= start.getTime() && !isEventOver(event, now);
}

/** "2026-12-06": o dia no horário de Brasília (igual em qualquer aparelho). */
const brtDayKey = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(date);

/**
 * Selo do dia nos cards: 'agora' entre o início e o término; 'hoje' no dia do evento
 * (horário de Brasília) antes de começar; null nos outros casos.
 */
export function eventDayStatus(event: { date: any; endDate?: any }, now: Date): 'agora' | 'hoje' | null {
  if (isEventHappening(event, now)) return 'agora';
  const start = getSafeDate(event.date);
  if (!start || isEventOver(event, now)) return null;
  return brtDayKey(start) === brtDayKey(now) ? 'hoje' : null;
}

/**
 * Texto abaixo do título do evento nos cards: o subtítulo do produtor e o que a
 * festa oferece ("VIP · Ingresso"). Vazio = o card não mostra a linha.
 */
export function eventSubtitle(event: { subtitle?: string; url?: string; birthdaysEnabled?: boolean }, hasOpenList: boolean): string {
  return [(event.subtitle || '').trim(), hasOpenList ? 'VIP' : '', event.url ? 'Ingresso' : '', event.birthdaysEnabled !== false ? 'Aniversário' : '']
    .filter(Boolean)
    .join(' · ');
}

/** Nome de quem faz aniversário, no padrão do site: "Bday Julia Andrade". */
export function bdayLabel(name: string): string {
  return `Bday ${name.trim()}`;
}

/**
 * Nome da lista para mostrar na tela: lista de aniversário vira "Bday Nome"
 * (inclusive as antigas, salvas como "Aniversário de Nome"); as demais usam o próprio título.
 */
export function listDisplayTitle(list: { title: string; type?: string; birthday?: { name?: string } | null }): string {
  const name = list.type === 'birthday' ? (list.birthday?.name || '').trim() : '';
  return name ? bdayLabel(name) : list.title;
}

/**
 * Cards da lista de eventos: se o perfil do clube tem endereço, não mostram local nem cidade.
 * `clubAddress` (perfil carregado na página) tem prioridade sobre a cópia salva no evento.
 */
export function cardHidesVenue(event: { clubAddress?: string }, clubAddress?: string): boolean {
  return !!(clubAddress ?? event.clubAddress ?? '').trim();
}

export function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) {
    return "00:00";
  }
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  const formattedMinutes = String(minutes).padStart(2, '0');
  const formattedSeconds = String(remainingSeconds).padStart(2, '0');
  return `${formattedMinutes}:${formattedSeconds}`;
}

export const getSafeDate = (date: any): Date | null => {
    if (!date) return null;
    try {
        if (date instanceof Timestamp) {
            return date.toDate();
        }
        if (date && typeof date.seconds === 'number' && typeof date.nanoseconds === 'number') {
            return new Timestamp(date.seconds, date.nanoseconds).toDate();
        }
        if (typeof date.toDate === 'function') {
            return date.toDate();
        }
        const d = toDate(new Date(date));
        if (!isNaN(d.getTime())) {
            return d;
        }
        return null;
    } catch (e) {
        return null;
    }
};

/**
 * Formata uma data para exibição respeitando o fuso horário de Brasília (America/Sao_Paulo).
 * Isso evita discrepâncias entre Servidor (UTC) e Cliente (Local).
 */
export const formatInBRT = (date: any, options: Intl.DateTimeFormatOptions) => {
    const d = getSafeDate(date);
    if (!d) return '';
    return new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        ...options
    }).format(d);
};

export const formatFullDateBRT = (date: any) => {
    return formatInBRT(date, { day: '2-digit', month: 'long', year: 'numeric' });
};

export const formatTimeBRT = (date: any) => {
    return formatInBRT(date, { hour: '2-digit', minute: '2-digit', hour12: false });
};

/** Hora no padrão do site: "17H", ou "23H30" quando há minutos. */
export const formatHourBRT = (date: any) => {
    const [h, m] = formatTimeBRT(date).split(':');
    if (!h) return '';
    return m && m !== '00' ? `${h}H${m}` : `${h}H`;
};

/** Data no padrão do site, em texto simples: "TER 02 JAN 17H" (para dicas, títulos e textos). */
export const formatEventDateBRT = (date: any, withTime = true) => {
    const dayOfWeek = formatDayOfWeekBRT(date);
    if (!dayOfWeek) return '';
    const base = `${dayOfWeek} ${formatDayBRT(date)} ${formatMonthBRT(date)}`;
    return withTime ? `${base} ${formatHourBRT(date)}` : base;
};

export const formatDayBRT = (date: any) => {
    return formatInBRT(date, { day: '2-digit' });
};

export const formatMonthBRT = (date: any) => {
    return formatInBRT(date, { month: 'short' }).toUpperCase().replace('.', '');
};

export const formatDayOfWeekBRT = (date: any) => {
    const d = getSafeDate(date);
    if (!d) return '';
    const day = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long' }).format(d);
    const abbreviations: { [key: string]: string } = {
        'domingo': 'DOM',
        'segunda-feira': 'SEG',
        'terça-feira': 'TER',
        'quarta-feira': 'QUA',
        'quinta-feira': 'QUI',
        'sexta-feira': 'SEX',
        'sábado': 'SAB',
    };
    return abbreviations[day.toLowerCase()] || day.substring(0, 3).toUpperCase();
};

export const formatForInput = (date: any): string => {
  const d = getSafeDate(date);
  if (!d) return '';
  return format(d, "yyyy-MM-dd'T'HH:mm");
};

export const generateSlug = (name: string) => {
  if (!name) return '';
  return name
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
};

export const MAIN_DOMAINS = [
  'localhost',
  'club.wabes.com.br',
  'hotel-18335577-9b035.web.app',
  'hotel-18335577-9b035.firebaseapp.com',
  'vercel.app', 
  'workstations.google.com',
  'cloudworkstations.dev',
];

export const isPlatformDomain = (hostname: string) => {
    if (!hostname) return true;
    const h = hostname.toLowerCase();
    return MAIN_DOMAINS.some(domain => h === domain || h.endsWith('.' + domain) || h.includes(domain));
};

export const getClubUrl = (club: { slug: string, customDomain?: string }, currentHostname?: string) => {
    const isPlatform = !currentHostname || isPlatformDomain(currentHostname);
    const isDev = currentHostname?.includes('localhost') || currentHostname?.includes('cloudworkstations.dev') || currentHostname?.includes('workstations.google.com');
    
    if (club.customDomain && isPlatform && !isDev) {
        return `https://${club.customDomain}`;
    }
    if (isPlatform) {
        return `/clubes/${club.slug}`;
    }
    return `/`;
};

export const getEventUrl = (club: { slug: string, customDomain?: string }, eventId: string, eventTitle: string, currentHostname?: string) => {
    const titleSlug = generateSlug(eventTitle);
    const isPlatform = !currentHostname || isPlatformDomain(currentHostname);
    const isDev = currentHostname?.includes('localhost') || currentHostname?.includes('cloudworkstations.dev') || currentHostname?.includes('workstations.google.com');

    if (!isPlatform) {
        return `/eventos/${eventId}/${titleSlug}`;
    }

    if (club.customDomain && !isDev) {
        return `https://${club.customDomain}/eventos/${eventId}/${titleSlug}`;
    }

    return `/clubes/${club.slug}/eventos/${eventId}/${titleSlug}`;
};
