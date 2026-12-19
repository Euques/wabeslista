import 'server-only';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { getAdminApp } from '@/firebase/server';
import { PLATFORM_HOST } from '@/lib/domains';
import { isSuperAdmin } from '@/lib/server/auth';
import type { NotificationKind } from '@/lib/notification-kinds';

/**
 * Notificações do clube, do lado do servidor.
 * - Para todos (festas, promoções, avisos): ficam no histórico do clube (nightclubProfiles/{id}/notifications)
 *   e vão para os aparelhos inscritos que deixaram esse tipo ligado.
 * - Para pessoas (aniversariante, dono e gerente): ficam na caixa da conta (accounts/{uid}/notifications)
 *   e vão para os aparelhos inscritos no clube com essa conta.
 * Cada aparelho fica em nightclubProfiles/{id}/pushTokens/{hash}: { token, uid?, topics? }.
 */

const db = () => getFirestore(getAdminApp());
const CHUNK = 500; // limite do Firebase por envio

export type NotifyMessage = { title: string; body?: string; url?: string; image?: string; tag?: string };

type TokenDoc = { id: string; token: string; uid?: string; topics?: Record<string, boolean> };

type ClubInfo = { slug?: string; customDomain?: string; adminUids?: string[] };

/** Endereço do app do clube: domínio próprio ou club.wabes.com.br/<slug>. */
export function clubSite(clubId: string, club: ClubInfo): string {
    if (club.customDomain) return `https://${club.customDomain}`;
    return `https://${PLATFORM_HOST}/${club.slug || clubId}`;
}

export async function clubInfo(clubId: string): Promise<ClubInfo | null> {
    const snap = await db().collection('nightclubProfiles').doc(clubId).get();
    return snap.exists ? (snap.data() as ClubInfo) : null;
}

/** Dono, gerente ou super admin da casa: pode mandar notificações para todos. */
export async function canManageClub(user: DecodedIdToken, clubId: string): Promise<boolean> {
    const club = await clubInfo(clubId);
    if (!club) return false;
    if (club.adminUids ? club.adminUids.includes(user.uid) : user.uid === clubId) return true;
    const manager = await db().collection('nightclubProfiles').doc(clubId).collection('managers').doc(user.uid).get();
    if (manager.exists) return true;
    return isSuperAdmin(user);
}

/** Contas da equipe que recebem as notificações da casa: donos e gerentes. */
export async function clubStaffUids(clubId: string, club: ClubInfo): Promise<string[]> {
    const managers = await db().collection('nightclubProfiles').doc(clubId).collection('managers').get();
    return Array.from(new Set([...(club.adminUids?.length ? club.adminUids : [clubId]), ...managers.docs.map(d => d.id)]));
}

async function clubTokens(clubId: string): Promise<TokenDoc[]> {
    const snap = await db().collection('nightclubProfiles').doc(clubId).collection('pushTokens').get();
    return snap.docs
        .map(d => ({ id: d.id, ...(d.data() as Omit<TokenDoc, 'id'>) }))
        .filter(t => typeof t.token === 'string' && t.token.length > 20);
}

/** Tipo ligado no aparelho (sem escolha guardada: ligado). */
const wants = (t: TokenDoc, kind: NotificationKind) => t.topics?.[kind] !== false;

export type PushResult = { sent: number; failed: number; errors: Record<string, number>; permission?: string };

/** Manda para os aparelhos e tira da lista os que não valem mais. */
async function pushToTokens(clubId: string, club: ClubInfo, tokens: TokenDoc[], msg: NotifyMessage, dryRun = false): Promise<PushResult> {
    const result: PushResult = { sent: 0, failed: 0, errors: {} };
    if (!tokens.length) return result;
    const site = clubSite(clubId, club);
    // Só dados: quem monta a notificação é o service worker do clube (com o flyer)
    const data: Record<string, string> = { title: msg.title.slice(0, 80), url: msg.url || site, icon: `${site}/app/icone/192` };
    if (msg.body) data.body = msg.body.slice(0, 240);
    if (msg.image) data.image = msg.image;
    if (msg.tag) data.tag = msg.tag.slice(0, 60);

    const messaging = getMessaging(getAdminApp());
    const invalid: string[] = [];
    for (let i = 0; i < tokens.length; i += CHUNK) {
        const chunk = tokens.slice(i, i + CHUNK);
        const res = await messaging.sendEachForMulticast({
            tokens: chunk.map(t => t.token),
            data,
            webpush: { headers: { Urgency: 'high', TTL: String(24 * 60 * 60) } },
        }, dryRun);
        result.sent += res.successCount;
        result.failed += res.failureCount;
        res.responses.forEach((r, j) => {
            const code = r.error?.code || '';
            if (!code) return;
            result.errors[code] = (result.errors[code] || 0) + 1;
            if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') invalid.push(chunk[j].id);
            if (/third-party-auth|invalid-credential|permission|mismatched-credential/i.test(code)) result.permission = code;
        });
    }
    // Aparelhos que desativaram ou desinstalaram: sai da lista
    if (invalid.length && !dryRun) {
        const col = db().collection('nightclubProfiles').doc(clubId).collection('pushTokens');
        await Promise.all(invalid.map(id => col.doc(id).delete().catch(() => {})));
    }
    if (result.failed) console.error('Notificações com falha:', clubId, JSON.stringify(result.errors));
    return result;
}

/** Para todos do clube: guarda no histórico e manda para quem deixou esse tipo ligado. */
export async function notifyClub(clubId: string, kind: NotificationKind, msg: NotifyMessage, opts: { dryRun?: boolean; club?: ClubInfo } = {}): Promise<PushResult & { none?: boolean }> {
    const club = opts.club || await clubInfo(clubId);
    if (!club) return { sent: 0, failed: 0, errors: {}, none: true };
    const tokens = (await clubTokens(clubId)).filter(t => wants(t, kind));
    const result = await pushToTokens(clubId, club, tokens, msg, opts.dryRun);
    if (!opts.dryRun) {
        await db().collection('nightclubProfiles').doc(clubId).collection('notifications').add({
            kind, title: msg.title.slice(0, 80), body: (msg.body || '').slice(0, 240), url: msg.url || clubSite(clubId, club),
            image: msg.image || null, createdAt: FieldValue.serverTimestamp(),
        });
    }
    return { ...result, none: !tokens.length };
}

/** Para contas específicas (aniversariante, equipe): caixa de cada conta e os aparelhos dela no clube. */
export async function notifyUsers(clubId: string, uids: string[], kind: NotificationKind, msg: NotifyMessage, club?: ClubInfo): Promise<PushResult> {
    const people = Array.from(new Set(uids.filter(Boolean)));
    const info = club || await clubInfo(clubId);
    if (!people.length || !info) return { sent: 0, failed: 0, errors: {} };
    // Sem endereço: abre a página Notificações do clube
    const url = msg.url || `${clubSite(clubId, info)}/notificacoes`;
    const batch = db().batch();
    for (const uid of people) {
        batch.set(db().collection('accounts').doc(uid).collection('notifications').doc(), {
            clubId, kind, title: msg.title.slice(0, 80), body: (msg.body || '').slice(0, 240), url,
            createdAt: FieldValue.serverTimestamp(),
        });
    }
    await batch.commit();
    const tokens = (await clubTokens(clubId)).filter(t => t.uid && people.includes(t.uid) && wants(t, kind));
    return pushToTokens(clubId, info, tokens, { ...msg, url });
}

/** Marca um acontecimento como avisado (uma vez só). false: já tinha sido avisado. */
export async function claimOnce(clubId: string, key: string): Promise<boolean> {
    try {
        await db().collection('nightclubProfiles').doc(clubId).collection('notifyLog').doc(key).create({ at: FieldValue.serverTimestamp() });
        return true;
    } catch {
        return false;
    }
}

const GROUP_WINDOW = 15 * 60 * 1000;

/**
 * Nomes nas listas para o dono e o gerente: agrupados. Junta os nomes e manda no máximo um aviso a cada
 * 15 minutos ("8 nomes novos nas listas"). Os que chegam dentro da janela entram no próximo aviso.
 */
export async function notifyStaffListGrouped(clubId: string, club: ClubInfo, added: number, eventTitle: string): Promise<void> {
    const ref = db().collection('nightclubProfiles').doc(clubId).collection('notifyLog').doc('listas-agrupado');
    const toSend = await db().runTransaction(async tx => {
        const snap = await tx.get(ref);
        const d = snap.data() || {};
        const pending = Number(d.pending || 0) + added;
        const events: string[] = Array.from(new Set([...(d.events || []), eventTitle].filter(Boolean))).slice(-5);
        const last = d.lastSentAt?.toMillis?.() || 0;
        if (Date.now() - last < GROUP_WINDOW) {
            tx.set(ref, { pending, events }, { merge: true });
            return null;
        }
        tx.set(ref, { pending: 0, events: [], lastSentAt: FieldValue.serverTimestamp() }, { merge: true });
        return { pending, events };
    });
    if (!toSend) return;
    const staff = await clubStaffUids(clubId, club);
    const n = toSend.pending;
    await notifyUsers(clubId, staff, 'lista', {
        title: n === 1 ? '1 nome novo na lista' : `${n} nomes novos nas listas`,
        body: toSend.events.length ? toSend.events.join(' · ') : undefined,
        tag: 'listas-equipe',
    }, club);
}

/**
 * Teste: manda uma notificação só para um aparelho (o da própria pessoa, pelo id que ela guarda).
 * Volta o motivo da falha, para descobrir o que impede a entrega.
 */
export async function pushToDevice(clubId: string, deviceId: string): Promise<PushResult & { missing?: boolean }> {
    const club = await clubInfo(clubId);
    const snap = await db().collection('nightclubProfiles').doc(clubId).collection('pushTokens').doc(deviceId).get();
    if (!club || !snap.exists) return { sent: 0, failed: 0, errors: {}, missing: true };
    const t = { id: snap.id, ...(snap.data() as Omit<TokenDoc, 'id'>) };
    return pushToTokens(clubId, club, [t], {
        title: 'Teste de notificação',
        body: 'Se chegou, está tudo certo neste aparelho.',
        url: `${clubSite(clubId, club)}/notificacoes`,
        tag: 'teste',
    });
}
