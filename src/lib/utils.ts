
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { format, toDate } from 'date-fns';
import { Timestamp } from 'firebase/firestore';
import { ptBR } from 'date-fns/locale';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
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
        // Firestore Timestamps in server components are often serialized differently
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

export const formatForInput = (date: any): string => {
  const d = getSafeDate(date);
  if (!d) return '';
  // Formats to 'YYYY-MM-DDTHH:mm' which is required by datetime-local input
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

export const formatDayOfWeek = (date: Date) => {
    const day = format(date, 'EEEE', { locale: ptBR });
    const abbreviations: { [key: string]: string } = {
        'Domingo': 'DOM',
        'Segunda-feira': 'SEG',
        'Terça-feira': 'TER',
        'Quarta-feira': 'QUA',
        'Quinta-feira': 'QUI',
        'Sexta-feira': 'SEX',
        'Sábado': 'SAB',
    };
    return abbreviations[day] || day.substring(0, 3).toUpperCase();
};

export const MAIN_DOMAINS = [
  'localhost',
  'club.wabes.com.br',
  'hotel-18335577-9b035.web.app',
  'hotel-18335577-9b035.firebaseapp.com',
  'vercel.app', 
];

export const isPlatformDomain = (hostname: string) => {
    if (!hostname) return true; // Default to platform logic if hostname is unknown
    return MAIN_DOMAINS.some(domain => hostname.endsWith(domain));
};

export const getClubUrl = (club: { slug: string, customDomain?: string }, currentHostname?: string) => {
    const isPlatform = !currentHostname || isPlatformDomain(currentHostname);
    
    // Se tem domínio personalizado e não estamos nele, link absoluto
    if (club.customDomain && club.customDomain !== currentHostname) {
        return `https://${club.customDomain}`;
    }
    
    // Se estamos no portal e o clube NÃO tem domínio personalizado
    if (isPlatform) {
        return `/clubes/${club.slug}`;
    }
    
    // Se já estamos no domínio personalizado
    return `/`;
};

export const getEventUrl = (club: { slug: string, customDomain?: string }, eventId: string, eventTitle: string, currentHostname?: string) => {
    const titleSlug = generateSlug(eventTitle);
    
    const isPlatform = !currentHostname || isPlatformDomain(currentHostname);
    const hasCustomDomain = !!club.customDomain;

    // Caso 1: Acesso via Domínio Personalizado
    if (!isPlatform) {
        return `/eventos/${eventId}/${titleSlug}`;
    }

    // Caso 2: Acesso via Portal com clube que tem domínio próprio
    if (hasCustomDomain) {
        return `https://${club.customDomain}/eventos/${eventId}/${titleSlug}`;
    }

    // Caso 3: Acesso via Portal padrão (Usamos o slug do clube na URL)
    return `/clubes/${club.slug}/eventos/${eventId}/${titleSlug}`;
};

export const extractEventId = (param: string) => {
    // Agora o ID vem limpo como um segmento, mas mantemos suporte a hifens por precaução
    if (param.includes('-')) {
        return param.split('-')[0];
    }
    return param;
};
