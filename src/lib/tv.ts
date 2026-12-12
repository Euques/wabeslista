import type { TvSettings, TvSlideKind } from '@/types';

/** Slides da TV, na ordem em que passam, com o nome mostrado no painel. */
export const TV_SLIDES: { kind: TvSlideKind; label: string }[] = [
    { kind: 'tonight', label: 'Festa de hoje' },
    { kind: 'promotions', label: 'Promoções' },
    { kind: 'upcoming', label: 'Próximos eventos' },
    { kind: 'menu', label: 'Destaques do cardápio' },
    { kind: 'vip', label: 'Lista VIP' },
    { kind: 'birthdays', label: 'Aniversariantes' },
];

/** Opções de tempo de cada slide (segundos). */
export const TV_SECONDS_OPTIONS = [8, 12, 20, 30, 60];
export const TV_DEFAULT_SECONDS = 12;

/** Quantos itens de cada categoria passam na TV, um por vez (ausente = 5). */
export const TV_DEFAULT_ITEMS = 5;
export function tvItemCount(settings: TvSettings | undefined, kind: TvSlideKind): number {
    return Math.max(1, Math.round(settings?.itemsPerSlide?.[kind] || TV_DEFAULT_ITEMS));
}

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
