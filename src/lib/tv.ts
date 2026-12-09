import type { TvSettings, TvSlideKind } from '@/types';

/** Slides da TV, na ordem em que passam, com o nome e a explicação mostrados no painel. */
export const TV_SLIDES: { kind: TvSlideKind; label: string; hint: string }[] = [
    { kind: 'tonight', label: 'Festa de hoje', hint: 'Flyer e horário da festa do dia, com "Agora" quando estiver rolando.' },
    { kind: 'promotions', label: 'Promoções', hint: 'Cada promoção que vale hoje, uma por vez, com o preço normal riscado.' },
    { kind: 'upcoming', label: 'Próximos eventos', hint: 'As próximas festas, uma por vez.' },
    { kind: 'menu', label: 'Cardápio', hint: 'Os destaques do cardápio, um por vez.' },
    { kind: 'vip', label: 'Lista VIP', hint: 'Carrossel com os flyers das festas com lista VIP e QR code para o perfil.' },
    { kind: 'birthdays', label: 'Aniversariantes', hint: 'Carrossel com as fotos dos aniversariantes das próximas festas e QR code para cadastrar aniversário.' },
];

/** Opções de tempo de cada slide (segundos). */
export const TV_SECONDS_OPTIONS = [8, 12, 20, 30];
export const TV_DEFAULT_SECONDS = 12;

/** O slide está ligado? (ausente = ligado) */
export function tvSlideEnabled(settings: TvSettings | undefined, kind: TvSlideKind): boolean {
    return settings?.slides?.[kind] !== false;
}

/** Tempo de cada slide em segundos (mínimo 5). */
export function tvSeconds(settings: TvSettings | undefined): number {
    return Math.max(5, settings?.seconds || TV_DEFAULT_SECONDS);
}

/** "Julia", "Julia e Pedro", "Julia, Pedro e Ana". */
export function joinNames(names: string[]): string {
    if (names.length <= 1) return names[0] || '';
    return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}
