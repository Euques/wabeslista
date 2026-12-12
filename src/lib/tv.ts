import type { TvSettings, TvSlideKind } from '@/types';

/** Slides da TV, na ordem em que passam, com o nome e a explicação mostrados no painel. */
export const TV_SLIDES: { kind: TvSlideKind; label: string; hint: string }[] = [
    { kind: 'tonight', label: 'Festa de hoje', hint: 'Flyer e horário da festa do dia, com "Agora" quando estiver rolando.' },
    { kind: 'promotions', label: 'Promoções', hint: 'As promoções que valem hoje, com o preço normal riscado e QR code.' },
    { kind: 'upcoming', label: 'Próximos eventos', hint: 'As próximas festas, com QR code para a agenda.' },
    { kind: 'menu', label: 'Cardápio', hint: 'Os destaques do cardápio, com QR code para o cardápio completo.' },
    { kind: 'vip', label: 'Lista VIP', hint: 'Carrossel com os flyers das festas com lista VIP e QR code para o perfil.' },
    { kind: 'birthdays', label: 'Aniversariantes', hint: 'Carrossel com as fotos dos aniversariantes das próximas festas e QR code para cadastrar aniversário.' },
];

/** Opções de tempo de cada slide (segundos). */
export const TV_SECONDS_OPTIONS = [8, 12, 20, 30];
export const TV_DEFAULT_SECONDS = 12;

/** Slides em que dá para escolher quantos itens aparecem juntos, e as opções. */
export const TV_GROUPED_SLIDES: TvSlideKind[] = ['promotions', 'upcoming', 'menu'];
export const TV_ITEMS_OPTIONS = [1, 2, 3, 4];

/** Quantos itens aparecem juntos no slide (1 a 4; ausente = 1). */
export function tvItemsPerSlide(settings: TvSettings | undefined, kind: TvSlideKind): number {
    if (!TV_GROUPED_SLIDES.includes(kind)) return 1;
    return Math.min(4, Math.max(1, Math.round(settings?.itemsPerSlide?.[kind] || 1)));
}

/** Divide a lista em grupos de até "size" itens, um grupo por slide. */
export function chunkItems<T>(list: T[], size: number): T[][] {
    const groups: T[][] = [];
    for (let i = 0; i < list.length; i += size) groups.push(list.slice(i, i + size));
    return groups;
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
