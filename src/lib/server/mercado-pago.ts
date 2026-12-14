import 'server-only';
import { createHash, randomBytes } from 'crypto';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { getAdminApp } from '@/firebase/server';
import { PLATFORM_HOST } from '@/lib/domains';

/**
 * Conexão de cada casa com o Mercado Pago (OAuth): o dono autoriza na conta dele e o dinheiro dos
 * ingressos cai direto lá. As chaves ficam em "paymentAccounts/{casa}", que só o servidor lê.
 */

/** Precisa ser igual ao endereço cadastrado na aplicação do Mercado Pago. */
export const MP_REDIRECT_URI = `https://${PLATFORM_HOST}/api/pagamentos/mercadopago/retorno`;
const API = 'https://api.mercadopago.com';
const STATE_TTL_MS = 10 * 60 * 1000;
/** A chave vale 180 dias: renova quando faltam menos de 30. */
const RENEW_BEFORE_MS = 30 * 24 * 60 * 60 * 1000;

const db = () => getFirestore(getAdminApp());
const account = (clubId: string) => db().collection('paymentAccounts').doc(clubId);

function credentials() {
    const id = process.env.MP_CLIENT_ID?.trim();
    const secret = process.env.MP_CLIENT_SECRET?.trim();
    return id && secret ? { id, secret } : null;
}
export const mpConfigured = () => !!credentials();

type TokenResponse = { access_token: string; refresh_token?: string; public_key?: string; user_id: number; expires_in: number; live_mode?: boolean };

async function requestToken(body: Record<string, string>): Promise<TokenResponse> {
    const app = credentials();
    if (!app) throw new Error('Mercado Pago não configurado');
    const res = await fetch(`${API}/oauth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_id: app.id, client_secret: app.secret, ...body }),
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    // Só o código do erro vai para o registro (nunca as chaves)
    if (!res.ok || !data.access_token) throw new Error(`Mercado Pago recusou a conexão (${res.status} ${data.error || ''})`);
    return data as TokenResponse;
}

const tokenFields = (t: TokenResponse) => ({
    accessToken: t.access_token,
    // A renovação é de uso único: guarda sempre a nova
    ...(t.refresh_token ? { refreshToken: t.refresh_token } : {}),
    ...(t.public_key ? { publicKey: t.public_key } : {}),
    mpUserId: String(t.user_id),
    liveMode: t.live_mode !== false,
    expiresAt: Timestamp.fromMillis(Date.now() + t.expires_in * 1000),
    updatedAt: FieldValue.serverTimestamp(),
});

/** Começa a conexão: guarda um código de uso único e devolve o endereço de autorização do Mercado Pago. */
export async function startConnection(clubId: string, uid: string, returnOrigin: string): Promise<string> {
    const app = credentials();
    if (!app) throw new Error('Mercado Pago não configurado');
    const state = randomBytes(32).toString('base64url');
    const verifier = randomBytes(48).toString('base64url');
    await db().collection('paymentStates').doc(state).set({
        clubId, uid, verifier, returnOrigin, expiresAt: Timestamp.fromMillis(Date.now() + STATE_TTL_MS),
    });
    const params = new URLSearchParams({
        client_id: app.id,
        response_type: 'code',
        platform_id: 'mp',
        state,
        redirect_uri: MP_REDIRECT_URI,
        code_challenge: createHash('sha256').update(verifier).digest('base64url'),
        code_challenge_method: 'S256',
    });
    return `https://auth.mercadopago.com/authorization?${params}`;
}

export type PendingConnection = { clubId: string; uid: string; verifier: string; returnOrigin: string };

/** Lê e apaga o código de uso único da volta. null = não existe, já usado ou vencido. */
export async function takeState(state: string): Promise<PendingConnection | null> {
    if (!/^[\w-]{20,100}$/.test(state)) return null;
    const ref = db().collection('paymentStates').doc(state);
    return db().runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists) return null;
        tx.delete(ref);
        const data = snap.data() as PendingConnection & { expiresAt: Timestamp };
        return data.expiresAt.toMillis() > Date.now() ? data : null;
    });
}

/** Termina a conexão: troca o código da autorização pelas chaves da casa. */
export async function finishConnection(pending: PendingConnection, code: string): Promise<void> {
    const token = await requestToken({
        grant_type: 'authorization_code', code, redirect_uri: MP_REDIRECT_URI, code_verifier: pending.verifier,
    });
    await account(pending.clubId).set({
        provider: 'mercadopago', ...tokenFields(token), connectedBy: pending.uid, connectedAt: FieldValue.serverTimestamp(),
    });
}

/** Chave da casa para cobrar, renovada quando está perto de vencer. null = casa não conectada. */
export async function clubAccessToken(clubId: string): Promise<string | null> {
    const snap = await account(clubId).get();
    if (!snap.exists) return null;
    const data = snap.data()!;
    if ((data.expiresAt as Timestamp).toMillis() - Date.now() > RENEW_BEFORE_MS || !data.refreshToken) return data.accessToken;
    try {
        const token = await requestToken({ grant_type: 'refresh_token', refresh_token: data.refreshToken });
        await account(clubId).update(tokenFields(token));
        return token.access_token;
    } catch (err) {
        // A atual ainda pode valer (ou outra chamada já renovou): segue com a que está guardada
        console.error('Mercado Pago, renovar:', clubId, (err as Error).message);
        return (await account(clubId).get()).data()?.accessToken ?? null;
    }
}

export type ConnectionStatus = {
    configured: boolean;
    connected: boolean;
    /** Conectada, mas o Mercado Pago não aceita mais a chave (autorização cancelada ou vencida) */
    expired?: boolean;
    accountName?: string;
    liveMode?: boolean;
};

export async function connectionStatus(clubId: string): Promise<ConnectionStatus> {
    const configured = mpConfigured();
    const token = configured ? await clubAccessToken(clubId) : null;
    if (!token) return { configured, connected: false };
    const liveMode = (await account(clubId).get()).data()?.liveMode !== false;
    const res = await fetch(`${API}/users/me`, {
        headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(10000),
    }).catch(() => null);
    if (res?.status === 401 || res?.status === 403) return { configured, connected: true, expired: true, liveMode };
    const me = res?.ok ? await res.json().catch(() => null) : null;
    return { configured, connected: true, liveMode, accountName: me?.nickname || me?.email || undefined };
}

export const disconnect = (clubId: string) => account(clubId).delete();
