'use client';

import { getAuth, type User } from 'firebase/auth';
import { collection, deleteDoc, doc, getDocs, type Firestore } from 'firebase/firestore';
import { eventKey, getClubUrl } from '@/lib/utils';
import type { NightclubProfile } from '@/types';

/**
 * Envio das notificações do clube (painel do dono): lê os aparelhos inscritos, manda pela
 * rota /api/push e tira da lista os que saíram. Usado na tela Notificações e nos envios
 * automáticos (festa nova, promoção nova).
 */

export type PushMessage = {
    title: string;
    body?: string;
    /** Página aberta ao tocar (padrão: perfil do clube) */
    url?: string;
    /** Imagem grande (Android e computador) */
    image?: string;
    /** Mesma tag substitui a notificação anterior em vez de empilhar */
    tag?: string;
};

export type PushResult = { sent: number; failed?: number } | { error: 'none' | 'permission' | 'send' };

/** Endereço completo do app do clube: domínio próprio ou "<origem>/<slug>". */
export function clubSiteUrl(club: Pick<NightclubProfile, 'slug' | 'customDomain'>): string {
    const base = getClubUrl(club, window.location.hostname);
    return (base.startsWith('http') ? base : `${window.location.origin}${base}`).replace(/\/$/, '');
}

/** Flyer da festa no tamanho certo para a notificação (1200×630). */
export const eventPushImage = (site: string, eventId: string) => `${site}/app/compartilhar/${eventId}`;
/** Endereço da festa: "<site>/entre-amigos-16-12" (sem data: o link antigo, que leva ao novo). */
export const eventPushUrl = (site: string, event: { id: string; title?: string; date?: unknown }) => {
    const key = event.date ? eventKey(event.title || '', event.date) : '';
    return key ? `${site}/${key}` : `${site}/eventos/${event.id}`;
};

export async function sendClubPush(firestore: Firestore, user: User, club: NightclubProfile, message: PushMessage): Promise<PushResult> {
    const snap = await getDocs(collection(firestore, 'nightclubProfiles', club.id, 'pushTokens'));
    const subscribers = snap.docs.map(d => ({ id: d.id, token: String(d.data().token || '') })).filter(s => s.token);
    if (!subscribers.length) return { error: 'none' };

    const site = clubSiteUrl(club);
    const res = await fetch('/api/push', {
        method: 'POST',
        // Quem está logado de verdade (o super admin edita a casa com um "user" que só tem o uid da casa)
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await (getAuth(firestore.app).currentUser ?? user).getIdToken()}` },
        body: JSON.stringify({
            ...message,
            url: message.url || site,
            icon: `${site}/app/icone/192`,
            tokens: subscribers.map(s => s.token),
        }),
    });
    const result = await res.json().catch(() => ({}));
    if (!res.ok) return { error: result.error === 'permission' ? 'permission' : 'send' };

    // Aparelhos que desativaram ou desinstalaram: sai da lista
    const invalid = new Set<string>(result.invalid || []);
    await Promise.all(subscribers.filter(s => invalid.has(s.token)).map(s =>
        deleteDoc(doc(firestore, 'nightclubProfiles', club.id, 'pushTokens', s.id)).catch(() => {})));
    if (Number(result.failed)) console.error('Notificações com falha:', result.errors);
    return { sent: Number(result.sent) || 0, failed: Number(result.failed) || 0 };
}

/** Texto curto do resultado, para o aviso na tela. */
export function pushResultText(result: PushResult): string {
    if ('sent' in result) {
        if (!result.sent && result.failed) return 'A notificação não chegou a nenhum aparelho. Tente de novo pela tela Notificações.';
        const failed = result.failed ? ` ${result.failed} não ${result.failed === 1 ? 'recebeu' : 'receberam'}.` : '';
        return `Notificação enviada para ${result.sent} ${result.sent === 1 ? 'aparelho' : 'aparelhos'}.${failed}`;
    }
    if (result.error === 'none') return 'Ninguém ativou as notificações ainda.';
    if (result.error === 'permission') return 'O servidor ainda não tem permissão para enviar notificações.';
    return 'A notificação não foi enviada. Tente de novo pela tela Notificações.';
}
