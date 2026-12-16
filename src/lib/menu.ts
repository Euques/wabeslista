import type { MenuItem } from '@/types';

/** "R$ 24,90" */
export function formatPrice(price?: number | null): string {
    if (price == null || !Number.isFinite(price)) return '';
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(price);
}

/** Preço em partes, para estilos diferentes: { currency: "R$", integer: "1.234", decimal: ",90" }. */
export function priceParts(price?: number | null): { currency: string; integer: string; decimal: string } | null {
    if (price == null || !Number.isFinite(price)) return null;
    const parts = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).formatToParts(price);
    const pick = (types: string[]) => parts.filter(p => types.includes(p.type)).map(p => p.value).join('');
    return { currency: pick(['currency']), integer: pick(['integer', 'group']), decimal: pick(['decimal', 'fraction']) };
}

/** "24,90" / "24.90" / "R$ 24" -> 24.9. Vazio = null. Inválido = undefined. */
export function parsePrice(value: string): number | null | undefined {
    const clean = value.replace(/[R$\s]/g, '').trim();
    if (!clean) return null;
    // Aceita "1.234,56" e "1234.56"
    const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean;
    const n = Number(normalized);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : undefined;
}

/** Preço para o campo de edição: 24.9 -> "24,90". */
export function priceToInput(price?: number | null): string {
    if (price == null || !Number.isFinite(price)) return '';
    return price.toFixed(2).replace('.', ',');
}

/** Categorias na ordem em que aparecem no cardápio. */
export function menuCategories(items: MenuItem[]): string[] {
    const seen: string[] = [];
    for (const item of items) {
        const c = item.category.trim();
        if (c && !seen.some(s => s.toLowerCase() === c.toLowerCase())) seen.push(c);
    }
    return seen;
}

/** Valor especial de categoria: "Destaques" (itens marcados, de qualquer categoria). */
export const FEATURED_CATEGORY = '__destaques__';

/** Nome da categoria para mostrar (o valor especial vira "Destaques"). */
export function categoryLabel(category: string): string {
    return category === FEATURED_CATEGORY ? 'Destaques' : category;
}

/** Opções do menu de categorias: "Destaques" primeiro (se houver), depois as categorias na ordem do cardápio. */
export function menuFilterCategories(items: MenuItem[]): string[] {
    const categories = menuCategories(items);
    return items.some(i => i.featured) ? [FEATURED_CATEGORY, ...categories] : categories;
}

/** Texto sem acento e em minúsculas, para a busca. */
export function normalizeSearch(text: string): string {
    return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Itens do cardápio que batem com a busca (sem acento) e a categoria escolhida (null = todas; FEATURED_CATEGORY = destaques). */
export function filterMenu(items: MenuItem[], search: string, category: string | null): MenuItem[] {
    const term = normalizeSearch(search);
    return items.filter(item =>
        (!category || (category === FEATURED_CATEGORY ? !!item.featured : item.category.toLowerCase() === category.toLowerCase()))
        && (!term || normalizeSearch(`${item.name} ${item.description || ''} ${(item.options || []).join(' ')} ${item.category}`).includes(term)),
    );
}

/** Itens marcados como destaque, na ordem escolhida no admin (aparecem no topo, acima das categorias). */
export function featuredItems(items: MenuItem[]): MenuItem[] {
    // sort é estável: sem posição definida, ficam na ordem do cardápio, depois dos organizados
    return items.filter(i => i.featured).sort((a, b) => (a.featuredOrder ?? Infinity) - (b.featuredOrder ?? Infinity));
}

/** Itens visíveis no cardápio público. */
export function visibleMenuItems(items?: MenuItem[] | null): MenuItem[] {
    return (items || []).filter(i => i.available !== false && i.name?.trim());
}

/** Opções que aparecem no cardápio (sem as esgotadas). */
export function availableOptions(item: { options?: string[]; optionsOff?: string[] }): string[] {
    const off = new Set(item.optionsOff || []);
    return (item.options || []).filter(o => !off.has(o));
}
