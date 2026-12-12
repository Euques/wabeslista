import { isPlatformDomain } from '@/lib/domains';
import type { Promoter } from '@/types';

/** Cartão público do promoter (nightclubProfiles/{clubId}/promoterProfiles/{código}): nome e foto. */
export interface PromoterCard {
    name: string;
    photo?: string;
}


/**
 * Programa de promoter: cada promoter tem um link pessoal do clube com "?p=<código>".
 * Quem chega por esse link e coloca o nome numa lista fica marcado com o código dele,
 * e o dono vê no painel quantos nomes e quantas entradas cada promoter trouxe e quanto
 * ele ganhou (por nome na lista ou por pessoa que entrou).
 */

export const PROMOTER_CODE_RE = /^[a-z0-9-]{2,30}$/;

/** Quanto tempo o link do promoter vale depois de aberto (dias). */
const PROMOTER_LINK_DAYS = 7;

/** "João Silva" → "joao-silva" (sugestão de código do link). */
export function promoterCodeFrom(text: string): string {
    return text
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
        .slice(0, 30);
}

/** Chave do promoter guardado no aparelho: uma por clube (domínio próprio ou "/<slug>"). */
function storageKey(): string {
    const host = window.location.hostname;
    const slug = isPlatformDomain(host) ? window.location.pathname.split('/').filter(Boolean)[0] || '' : host;
    return `club-promoter:${slug}`;
}

/** Guarda o código do link "?p=<código>" ao abrir qualquer página do clube. */
export function capturePromoterFromUrl(): void {
    try {
        const code = new URLSearchParams(window.location.search).get('p')?.trim().toLowerCase();
        if (!code || !PROMOTER_CODE_RE.test(code)) return;
        localStorage.setItem(storageKey(), JSON.stringify({ code, at: Date.now() }));
    } catch { /* sem localStorage */ }
}

/** Código do promoter que trouxe a pessoa (se o link foi aberto nos últimos dias). */
export function currentPromoterCode(): string | null {
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey()) || 'null') as { code?: string; at?: number } | null;
        if (!saved?.code || !saved.at) return null;
        if (Date.now() - saved.at > PROMOTER_LINK_DAYS * 24 * 60 * 60 * 1000) return null;
        return saved.code;
    } catch {
        return null;
    }
}

/** Link pessoal do promoter (endereço do perfil do clube + ?p=<código>). */
export function promoterLink(clubUrl: string, code: string): string {
    return `${clubUrl.replace(/\/$/, '')}?p=${encodeURIComponent(code)}`;
}

/** Quanto o promoter ganhou numa festa. */
export function promoterEarnings(promoter: Pick<Promoter, 'reward'>, names: number, checkins: number): number {
    const amount = promoter.reward?.amount || 0;
    return (promoter.reward?.type === 'name' ? names : checkins) * amount;
}
