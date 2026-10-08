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
  'workstations.google.com',
  'cloudworkstations.dev',
];

export const isPlatformDomain = (hostname: string) => {
    if (!hostname) return true;
    const h = hostname.toLowerCase();
    // Verificação mais robusta que inclui subdomínios dinâmicos (como no Firebase Studio)
    return MAIN_DOMAINS.some(domain => h === domain || h.endsWith('.' + domain) || h.includes(domain));
};

/**
 * Gera a URL do perfil do clube baseada no domínio de acesso.
 */
export const getClubUrl = (club: { slug: string, customDomain?: string }, currentHostname?: string) => {
    const isPlatform = !currentHostname || isPlatformDomain(currentHostname);
    const isDev = currentHostname?.includes('localhost') || currentHostname?.includes('cloudworkstations.dev') || currentHostname?.includes('workstations.google.com');
    
    // Se o clube tem domínio próprio e NÃO estamos em dev, redireciona para o domínio externo
    if (club.customDomain && isPlatform && !isDev) {
        return `https://${club.customDomain}`;
    }
    
    // Se estamos no portal, usa o caminho oficial
    if (isPlatform) {
        return `/clubes/${club.slug}`;
    }
    
    // Se já estamos em um domínio personalizado, a home é /
    return `/`;
};

/**
 * Gera a URL do evento baseada no domínio de acesso e na existência de domínio personalizado.
 */
export const getEventUrl = (club: { slug: string, customDomain?: string }, eventId: string, eventTitle: string, currentHostname?: string) => {
    const titleSlug = generateSlug(eventTitle);
    const isPlatform = !currentHostname || isPlatformDomain(currentHostname);
    const isDev = currentHostname?.includes('localhost') || currentHostname?.includes('cloudworkstations.dev') || currentHostname?.includes('workstations.google.com');

    // Cenário 1: No domínio personalizado (Masking), links são sempre curtos e relativos
    if (!isPlatform) {
        return `/eventos/${eventId}/${titleSlug}`;
    }

    // Cenário 2: No portal principal, se o clube tem domínio próprio e NÃO estamos em dev (Salto para domínio externo)
    if (club.customDomain && !isDev) {
        return `https://${club.customDomain}/eventos/${eventId}/${titleSlug}`;
    }

    // Cenário 3: No portal principal ou ambiente de teste (Caminho completo oficial)
    return `/clubes/${club.slug}/eventos/${eventId}/${titleSlug}`;
};