import type { MenuItem, Promotion } from '@/types';

/** Horário das promoções: sempre o de Brasília, em qualquer aparelho. */
const TIME_ZONE = 'America/Sao_Paulo';

/** Nomes curtos dos dias (0 = domingo). */
export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
/** Ordem de exibição dos dias: segunda a domingo. */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Promoção junto com o item do cardápio dela. */
export type ResolvedPromotion = { promo: Promotion; item: MenuItem };

const toMinutes = (time: string) => {
    const [h, m] = time.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
};

/** Dia da semana e minutos do dia, no horário de Brasília. */
function brasiliaClock(date: Date): { day: number; minutes: number } {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: TIME_ZONE, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(date);
    const get = (type: string) => parts.find(p => p.type === type)?.value || '';
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
    return { day, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

/** A promoção está valendo agora? (horário que cruza a meia-noite conta na madrugada seguinte) */
export function isPromotionLive(promo: Promotion, now: Date = new Date()): boolean {
    const { day, minutes } = brasiliaClock(now);
    const start = toMinutes(promo.start);
    const end = toMinutes(promo.end);
    if (end > start) return promo.days.includes(day) && minutes >= start && minutes < end;
    // Cruza a meia-noite (ou dia inteiro, se início = fim)
    const previousDay = (day + 6) % 7;
    return (promo.days.includes(day) && minutes >= start) || (promo.days.includes(previousDay) && minutes < end);
}

/**
 * Texto vermelho acima da foto: "Agora" (valendo agora), "Hoje" (ainda vai valer hoje), "Amanhã" (vale amanhã)
 * ou null (outros dias: os dias aparecem no texto da promoção).
 */
export function promotionDayLabel(promo: Promotion, now: Date): 'Agora' | 'Hoje' | 'Amanhã' | null {
    if (isPromotionLive(promo, now)) return 'Agora';
    const { day, minutes } = brasiliaClock(now);
    const start = toMinutes(promo.start);
    const end = toMinutes(promo.end);
    // Hoje é dia da promoção e o horário ainda não acabou (cruzando a meia-noite, termina só amanhã)
    if (promo.days.includes(day) && (end > start ? minutes < end : true)) return 'Hoje';
    if (promo.days.includes((day + 1) % 7)) return 'Amanhã';
    return null;
}

/**
 * Separa as promoções de hoje ("Agora" ou "Hoje": ficam à mostra) das dos outros dias
 * (ficam no "Confira as promoções dos outros dias"). Antes de saber a hora, tudo vai para outros dias.
 */
export function splitPromotionsByToday<T extends { promo: Promotion }>(list: T[], now: Date | null): { today: T[]; others: T[] } {
    const today: T[] = [];
    const others: T[] = [];
    for (const entry of list) {
        const label = now && promotionDayLabel(entry.promo, now);
        (label === 'Agora' || label === 'Hoje' ? today : others).push(entry);
    }
    return { today, others };
}

/**
 * Promoções do cardápio público. Sem busca: todas, as de hoje à mostra e as outras no card fechado.
 * Com busca: só as dos itens encontrados, todas à mostra. Com categoria escolhida: nenhuma.
 */
export function promotionsForMenu<T extends { promo: Promotion; item: { id: string } }>(
    list: T[], found: { id: string }[], search: string, category: string | null, now: Date | null,
): { all: T[]; today: T[]; others: T[] } {
    if (category) return { all: [], today: [], others: [] };
    if (!search.trim()) {
        const { today, others } = splitPromotionsByToday(list, now);
        return { all: list, today: sortByNearest(today, now), others };
    }
    const ids = new Set(found.map(i => i.id));
    // Na busca também: Agora, Hoje e Amanhã primeiro; depois as que voltam antes
    const matches = sortByNearest(list.filter(p => ids.has(p.item.id)), now);
    return { all: matches, today: matches, others: [] };
}

/** Ordem de proximidade: Agora (0), Hoje (1), Amanhã (2), depois pelos dias até voltar. */
function promotionRank(promo: Promotion, now: Date): number {
    const label = promotionDayLabel(promo, now);
    if (label === 'Agora') return 0;
    if (label === 'Hoje') return 1;
    if (label === 'Amanhã') return 2;
    return 2 + promotionNextOffset(promo, now);
}

/** Ordena da mais próxima para a mais distante (empates mantêm a ordem do cardápio). */
function sortByNearest<T extends { promo: Promotion }>(list: T[], now: Date | null): T[] {
    if (!now) return list;
    return list
        .map((entry, i) => ({ entry, i, rank: promotionRank(entry.promo, now) }))
        .sort((a, b) => a.rank - b.rank || a.i - b.i)
        .map(x => x.entry);
}

/**
 * Promoções que valem na noite de um evento (pelo dia da semana da festa).
 * Festa que começa de madrugada (até 6h) conta como a noite do dia anterior.
 */
export function promotionsForNight<T extends { promo: Promotion }>(list: T[], eventDate: Date | null | undefined): T[] {
    if (!eventDate) return [];
    const { day } = brasiliaClock(new Date(eventDate.getTime() - 6 * 60 * 60 * 1000));
    return list.filter(({ promo }) => promo.days.includes(day));
}

/** Em quantos dias a promoção volta (1 = amanhã ... 7 = hoje de novo só na semana que vem). */
export function promotionNextOffset(promo: Promotion, now: Date): number {
    const { day } = brasiliaClock(now);
    const offsets = promo.days.map(d => ((d - day + 7) % 7) || 7);
    return offsets.length ? Math.min(...offsets) : 8;
}

/** "Todos os dias" / "Sex e Sáb" / "Qui, Sex e Sáb". */
export function formatPromotionDays(days: number[]): string {
    if (days.length >= 7) return 'Todos os dias';
    const ordered = WEEKDAY_ORDER.filter(d => days.includes(d));
    const names = ordered.map(d => WEEKDAY_SHORT[d]);
    if (names.length <= 1) return names[0] || '';
    // 3 ou mais dias seguidos: "Seg a Sex"
    const first = WEEKDAY_ORDER.indexOf(ordered[0]);
    if (names.length >= 3 && ordered.every((d, i) => WEEKDAY_ORDER[first + i] === d)) return `${names[0]} a ${names[names.length - 1]}`;
    return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

/** "22:00" -> "22h", "18:30" -> "18h30". */
const formatTime = (time: string) => {
    const [h, m] = time.split(':');
    return `${Number(h)}h${m && m !== '00' ? m : ''}`;
};

/** "22h às 2h" (ou "o dia todo"). */
export function formatPromotionHours(promo: Promotion): string {
    if (promo.start === promo.end) return 'o dia todo';
    return `${formatTime(promo.start)} às ${formatTime(promo.end)}`;
}

/** "Sex e Sáb · 22h às 2h" */
export function formatPromotionSchedule(promo: Promotion): string {
    return `${formatPromotionDays(promo.days)} · ${formatPromotionHours(promo)}`;
}

/** Junta cada promoção ao item (só itens que existem na lista dada; o resto é ignorado). */
export function resolvePromotions(promos: Promotion[] | null | undefined, items: MenuItem[]): ResolvedPromotion[] {
    const byId = new Map(items.map(i => [i.id, i]));
    return (promos || []).flatMap(promo => {
        const item = byId.get(promo.itemId);
        // Promoção pausada (desligada no admin) não aparece
        return item && promo.days.length && promo.active !== false ? [{ promo, item }] : [];
    });
}
