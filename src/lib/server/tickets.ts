import 'server-only';
import { randomUUID } from 'crypto';
import { FieldValue, getFirestore, Timestamp, type DocumentReference, type Transaction } from 'firebase-admin/firestore';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { getAdminApp } from '@/firebase/server';
import { PLATFORM_HOST } from '@/lib/domains';
import { clubAccessToken } from '@/lib/server/mercado-pago';
import {
    cardRejectMessage, cleanLots, isValidCpf, lotStatuses, onlyDigits, PIX_MINUTES, roundMoney,
    TICKET_MAX_PER_ORDER, ticketListId, type OrderStatus, type OrderView, type PublicLot, type TicketLot,
} from '@/lib/tickets';
import { claimOnce, clubInfo, clubStaffUids, notifyUsers } from '@/lib/server/notify';

/**
 * Venda de ingressos (servidor). O pagamento é feito na conta do Mercado Pago da casa; quando ele
 * é aprovado, cada ingresso vira um nome na lista "Ingresso · <lote>" da festa (o QR, a página do
 * ingresso, "Minhas listas" e a portaria são os mesmos das listas).
 *
 * - ticketStock/{casa}__{festa}: vendidos por lote e reservas (Pix esperando pagamento). Só o servidor.
 * - ticketOrders/{pedido}: cada compra. Só o servidor (o comprador vê pela rota /api/ingressos/pedido).
 */

const API = 'https://api.mercadopago.com';
/** Cartão: a reserva só precisa durar o tempo de o Mercado Pago responder */
const CARD_HOLD_MS = 5 * 60 * 1000;

const db = () => getFirestore(getAdminApp());
const stockRef = (clubId: string, eventId: string) => db().collection('ticketStock').doc(`${clubId}__${eventId}`);
const orderRef = (orderId: string) => db().collection('ticketOrders').doc(orderId);

type Hold = { lot: string; qty: number; until: number; uid: string };
type Stock = { sold?: Record<string, number>; holds?: Record<string, Hold> };

type Order = {
    clubId: string; eventId: string; lotId: string; lotName: string; quantity: number; amount: number; fee: number;
    uid: string; email: string; name: string; method: 'pix' | 'card';
    status: OrderStatus | 'creating'; paymentId?: string; statusDetail?: string;
    pixCode?: string; pixExpiresAt?: number;
    tickets?: { guestId: string; listId: string; name: string }[];
    createdAt: FieldValue | Timestamp; updatedAt?: FieldValue | Timestamp; lastSyncAt?: number;
};

export class TicketError extends Error {
    constructor(public code: string, public status = 400) { super(code); }
}

const toMillis = (v: unknown): number | null => {
    if (!v) return null;
    if (typeof (v as Timestamp).toMillis === 'function') return (v as Timestamp).toMillis();
    const t = new Date(v as string).getTime();
    return isNaN(t) ? null : t;
};

/** Até quando a festa vende: até começar o término (festa acabada não vende). */
function eventEnd(event: Record<string, unknown>): number {
    return toMillis(event.endDate) ?? ((toMillis(event.date) ?? 0) + 5 * 60 * 60 * 1000);
}

function usedByLot(stock: Stock, now: number, skipOrder?: string): Record<string, number> {
    const used: Record<string, number> = { ...(stock.sold || {}) };
    for (const [id, h] of Object.entries(stock.holds || {})) {
        if (id !== skipOrder && h.until > now) used[h.lot] = (used[h.lot] || 0) + h.qty;
    }
    return used;
}

/** Reservas vencidas saem (para o mapa não crescer). */
function expiredHolds(stock: Stock, now: number): Record<string, FieldValue> {
    const out: Record<string, FieldValue> = {};
    for (const [id, h] of Object.entries(stock.holds || {})) if (h.until <= now) out[`holds.${id}`] = FieldValue.delete();
    return out;
}

async function loadEvent(clubId: string, eventId: string) {
    if (!/^[\w-]{1,128}$/.test(clubId) || !/^[\w-]{1,128}$/.test(eventId)) throw new TicketError('not-found', 404);
    const clubRef = db().collection('nightclubProfiles').doc(clubId);
    const [club, event] = await Promise.all([clubRef.get(), clubRef.collection('agenda').doc(eventId).get()]);
    if (!club.exists || !event.exists) throw new TicketError('not-found', 404);
    return { club: club.data()!, event: event.data()!, eventRef: event.ref };
}

export type TicketInfo = {
    enabled: boolean;
    /** off = venda desligada; closed = festa acabou; not-connected = casa sem Mercado Pago */
    reason?: 'off' | 'closed' | 'not-connected';
    lots: PublicLot[];
    publicKey?: string;
    maxPerOrder: number;
};

/** O que a página da festa mostra: lotes, qual está à venda e quantos restam. */
export async function ticketInfo(clubId: string, eventId: string): Promise<TicketInfo> {
    const { event } = await loadEvent(clubId, eventId);
    const lots = cleanLots(event.ticketLots);
    const base = { lots: [] as PublicLot[], maxPerOrder: TICKET_MAX_PER_ORDER };
    if (event.ticketSales !== true || !lots.length) return { ...base, enabled: false, reason: 'off' };
    if (eventEnd(event) <= Date.now()) return { ...base, enabled: false, reason: 'closed' };
    const [stock, account] = await Promise.all([stockRef(clubId, eventId).get(), db().collection('paymentAccounts').doc(clubId).get()]);
    const statuses = lotStatuses(lots, usedByLot((stock.data() || {}) as Stock, Date.now()));
    const publicKey = account.data()?.publicKey as string | undefined;
    if (!account.exists || !publicKey) return { ...base, lots: statuses, enabled: false, reason: 'not-connected' };
    return { ...base, lots: statuses, enabled: true, publicKey };
}

export type CardData = { token: string; payment_method_id: string; issuer_id?: string | number; installments: number; payer?: { identification?: { type?: string; number?: string } } };
export type NewOrder = { clubId: string; eventId: string; lotId: string; quantity: number; name: string; cpf: string; method: 'pix' | 'card'; card?: CardData };

/** Horário do Mercado Pago com o fuso de Brasília (ex.: 2026-12-18T21:30:00.000-03:00). */
const mpDate = (ms: number) => new Date(ms - 3 * 60 * 60 * 1000).toISOString().replace('Z', '-03:00');

async function mpFetch(token: string, path: string, init: RequestInit & { idempotency?: string } = {}) {
    const res = await fetch(`${API}${path}`, {
        ...init,
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            ...(init.idempotency ? { 'X-Idempotency-Key': init.idempotency } : {}),
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(25000),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
}

/** Compra: reserva os ingressos e cobra no Mercado Pago da casa (Pix ou cartão). */
export async function createOrder(user: DecodedIdToken, input: NewOrder): Promise<OrderView> {
    const quantity = Math.floor(Number(input.quantity));
    const name = String(input.name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    const cpf = onlyDigits(input.cpf);
    const method = input.method === 'card' ? 'card' : 'pix';
    if (!(quantity >= 1 && quantity <= TICKET_MAX_PER_ORDER)) throw new TicketError('quantity');
    if (name.length < 3 || !name.includes(' ')) throw new TicketError('name');
    if (!isValidCpf(cpf)) throw new TicketError('cpf');
    if (!user.email) throw new TicketError('email');
    if (method === 'card' && !(input.card?.token && input.card.payment_method_id)) throw new TicketError('card');

    const { club, event } = await loadEvent(input.clubId, input.eventId);
    const lots = cleanLots(event.ticketLots);
    const lot = lots.find(l => l.id === input.lotId);
    if (event.ticketSales !== true || !lot) throw new TicketError('off', 409);
    if (eventEnd(event) <= Date.now()) throw new TicketError('closed', 409);
    const token = await clubAccessToken(input.clubId);
    if (!token) throw new TicketError('not-connected', 409);

    const amount = roundMoney(lot.price * quantity);
    const feePercent = Math.min(30, Math.max(0, Number(club.ticketFeePercent) || 0));
    const fee = roundMoney(amount * feePercent / 100);
    const order = orderRef(randomUUID().replace(/-/g, ''));
    const now = Date.now();
    const until = now + (method === 'pix' ? PIX_MINUTES * 60 * 1000 : CARD_HOLD_MS);

    // Reserva: o lote tem que ser o que está à venda e ter ingressos sobrando
    await db().runTransaction(async tx => {
        const stockDoc = stockRef(input.clubId, input.eventId);
        const stockSnap = await tx.get(stockDoc);
        const stock = (stockSnap.data() || {}) as Stock;
        // Um Pix esperando por pessoa nesta festa: o novo pedido libera o anterior
        const mine = Object.entries(stock.holds || {}).filter(([, h]) => h.uid === user.uid).map(([id]) => id);
        const used = usedByLot({ ...stock, holds: Object.fromEntries(Object.entries(stock.holds || {}).filter(([id]) => !mine.includes(id))) }, now);
        const status = lotStatuses(lots, used, now).find(l => l.id === lot.id)!;
        if (status.status !== 'open') throw new TicketError('lot-closed', 409);
        if (status.available < quantity) throw new TicketError('sold-out', 409);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const updates: Record<string, any> = { ...expiredHolds(stock, now), [`holds.${order.id}`]: { lot: lot.id, qty: quantity, until, uid: user.uid } };
        mine.forEach(id => { updates[`holds.${id}`] = FieldValue.delete(); });
        if (!stockSnap.exists) tx.set(stockDoc, { clubId: input.clubId, eventId: input.eventId, sold: {}, holds: {} });
        tx.update(stockDoc, updates);
        const data: Order = {
            clubId: input.clubId, eventId: input.eventId, lotId: lot.id, lotName: lot.name, quantity, amount, fee,
            uid: user.uid, email: user.email!, name, method, status: 'creating', createdAt: FieldValue.serverTimestamp(),
        };
        tx.set(order, data);
    });

    const [firstName, ...rest] = name.split(' ');
    const title = `Ingresso ${lot.name} · ${String(event.title || 'Festa')}`.slice(0, 120);
    const body: Record<string, unknown> = {
        transaction_amount: amount,
        description: title,
        external_reference: order.id,
        notification_url: `https://${PLATFORM_HOST}/api/ingressos/aviso?pedido=${order.id}`,
        statement_descriptor: String(club.name || 'INGRESSO').normalize('NFD').replace(/[^\w ]/g, '').slice(0, 13) || undefined,
        payer: {
            email: user.email,
            first_name: firstName,
            last_name: rest.join(' '),
            identification: { type: 'CPF', number: cpf },
        },
        additional_info: {
            items: [{ id: lot.id, title, description: String(event.title || '').slice(0, 120), category_id: 'tickets', quantity, unit_price: lot.price }],
            payer: { first_name: firstName, last_name: rest.join(' ') },
        },
        metadata: { club_id: input.clubId, event_id: input.eventId, order_id: order.id },
    };
    if (fee > 0) body.application_fee = fee;
    if (method === 'pix') {
        body.payment_method_id = 'pix';
        body.date_of_expiration = mpDate(until);
    } else {
        const card = input.card!;
        body.token = card.token;
        body.payment_method_id = card.payment_method_id;
        body.installments = Math.min(12, Math.max(1, Math.floor(Number(card.installments) || 1)));
        if (card.issuer_id) body.issuer_id = Number(card.issuer_id) || card.issuer_id;
        // Aprova ou recusa na hora (sem "em análise" com o ingresso preso)
        body.binary_mode = true;
    }

    const res = await mpFetch(token, '/v1/payments', { method: 'POST', body: JSON.stringify(body), idempotency: order.id });
    if (!res.ok || !res.data?.id) {
        // Só o código do erro vai para o registro (nunca dados do cartão)
        console.error('Ingresso, pagamento recusado pelo Mercado Pago:', res.status, res.data?.message, JSON.stringify(res.data?.cause || []).slice(0, 300));
        await releaseOrder(order.id, 'failed', String(res.data?.message || res.status));
        throw new TicketError(res.status === 401 || res.status === 403 ? 'not-connected' : 'payment', 502);
    }
    await order.update({ paymentId: String(res.data.id) });
    await applyPayment(order.id, res.data);
    return orderView(order.id);
}

/** Pedido que não vai mais ser pago: libera a reserva. */
async function releaseOrder(orderId: string, status: OrderStatus, detail?: string) {
    await db().runTransaction(async tx => {
        const snap = await tx.get(orderRef(orderId));
        if (!snap.exists) return;
        const o = snap.data() as Order;
        if (o.status === 'approved') return;
        tx.update(stockRef(o.clubId, o.eventId), { [`holds.${orderId}`]: FieldValue.delete() });
        tx.update(snap.ref, { status, ...(detail ? { statusDetail: detail.slice(0, 120) } : {}), updatedAt: FieldValue.serverTimestamp() });
    });
}

type Payment = {
    id: number | string; status: string; status_detail?: string; external_reference?: string; transaction_amount?: number;
    date_of_expiration?: string;
    point_of_interaction?: { transaction_data?: { qr_code?: string } };
};

/** Aplica o que o Mercado Pago diz do pagamento. Aprovado: emite os ingressos (uma vez só). */
export async function applyPayment(orderId: string, payment: Payment): Promise<void> {
    if (String(payment.external_reference || '') !== orderId) throw new TicketError('mismatch', 400);
    const status = payment.status;

    if (status === 'approved') {
        const sold = await db().runTransaction(async tx => {
            const snap = await tx.get(orderRef(orderId));
            if (!snap.exists) throw new TicketError('not-found', 404);
            const o = snap.data() as Order;
            if (o.status === 'approved') return null;
            if (Math.abs(Number(payment.transaction_amount) - o.amount) > 0.01) {
                console.error('Ingresso: valor pago diferente do pedido', orderId, payment.transaction_amount, o.amount);
                throw new TicketError('amount', 409);
            }
            const clubRef = db().collection('nightclubProfiles').doc(o.clubId);
            const eventRef = clubRef.collection('agenda').doc(o.eventId);
            const [club, event] = await Promise.all([tx.get(clubRef), tx.get(eventRef)]);
            issueTickets(tx, o, orderId, club.data() || {}, event.data() || {}, eventRef);
            return { o, eventTitle: String(event.data()?.title || '') };
        });
        // Dono e gerente: um aviso por venda (não atrapalha o pagamento se falhar)
        if (sold) await notifySale(orderId, sold.o, sold.eventTitle).catch(e => console.error('Aviso de venda:', e));
        return;
    }
    if (status === 'rejected' || status === 'cancelled') {
        await releaseOrder(orderId, status === 'cancelled' ? 'expired' : 'rejected', payment.status_detail);
        return;
    }
    if (status === 'refunded' || status === 'charged_back') {
        await orderRef(orderId).update({ status: 'refunded', statusDetail: status, updatedAt: FieldValue.serverTimestamp() });
        return;
    }
    // pending / in_process / authorized: segue esperando (Pix: guarda o código para pagar)
    const pixCode = payment.point_of_interaction?.transaction_data?.qr_code;
    await orderRef(orderId).update({
        status: 'pending',
        ...(pixCode ? { pixCode, pixExpiresAt: toMillis(payment.date_of_expiration) ?? Date.now() + PIX_MINUTES * 60 * 1000 } : {}),
        updatedAt: FieldValue.serverTimestamp(),
    });
}

/** Aviso de venda para a equipe da casa. */
async function notifySale(orderId: string, o: Order, eventTitle: string) {
    if (!(await claimOnce(o.clubId, `venda_${orderId}`))) return;
    const club = await clubInfo(o.clubId);
    if (!club) return;
    const staff = await clubStaffUids(o.clubId, club);
    const qty = o.quantity === 1 ? '1 ingresso' : `${o.quantity} ingressos`;
    await notifyUsers(o.clubId, staff, 'venda', {
        title: `Venda: ${qty} · ${o.lotName}`.slice(0, 80),
        body: [o.name, o.amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), eventTitle].filter(Boolean).join(' · '),
        tag: `venda-${orderId}`,
    }, club);
}

/** Ingressos: um nome por ingresso na lista do lote, e uma cópia em "Minhas listas" do comprador. */
function issueTickets(tx: Transaction, o: Order, orderId: string, club: Record<string, unknown>, event: Record<string, unknown>, eventRef: DocumentReference) {
    const listId = ticketListId(o.lotId);
    const listRef = eventRef.collection('guestLists').doc(listId);
    const listTitle = `Ingresso · ${o.lotName}`.slice(0, 60);
    // Lista fechada para o público (ninguém coloca nome nela): só o servidor emite
    tx.set(listRef, {
        title: listTitle, type: 'ticket', isActive: false, isPublic: false, maxGuests: null, closesAt: null,
        guestCount: FieldValue.increment(o.quantity), createdAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    const tickets: { guestId: string; listId: string; name: string }[] = [];
    for (let i = 0; i < o.quantity; i++) {
        const guestRef = listRef.collection('guests').doc();
        const name = o.quantity > 1 ? `${o.name} · ${i + 1}/${o.quantity}` : o.name;
        tx.set(guestRef, {
            name, createdAt: FieldValue.serverTimestamp(), checkedIn: false, submissionId: orderId,
            uid: o.uid, ticketOrderId: orderId, ticketLot: o.lotName,
        });
        tx.set(db().collection('accounts').doc(o.uid).collection('tickets').doc(guestRef.id), {
            clubId: o.clubId, clubSlug: String(club.slug || ''), clubName: String(club.name || ''),
            eventId: o.eventId, eventTitle: String(event.title || ''), eventDate: event.date ?? null,
            listId, listTitle, guestId: guestRef.id, name, createdAt: FieldValue.serverTimestamp(),
        });
        tickets.push({ guestId: guestRef.id, listId, name });
    }
    tx.update(stockRef(o.clubId, o.eventId), {
        [`sold.${o.lotId}`]: FieldValue.increment(o.quantity),
        [`holds.${orderId}`]: FieldValue.delete(),
    });
    tx.update(orderRef(orderId), { status: 'approved', tickets, paidAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
}

/** Pergunta ao Mercado Pago como está o pagamento (aviso do Mercado Pago, ou o comprador esperando o Pix). */
export async function syncOrder(orderId: string, paymentId?: string): Promise<void> {
    const snap = await orderRef(orderId).get();
    if (!snap.exists) throw new TicketError('not-found', 404);
    const o = snap.data() as Order;
    const id = paymentId || o.paymentId;
    if (!id || o.status === 'approved' || o.status === 'refunded') return;
    if (paymentId && o.paymentId && paymentId !== o.paymentId) return;
    const token = await clubAccessToken(o.clubId);
    if (!token) throw new TicketError('not-connected', 409);
    const res = await mpFetch(token, `/v1/payments/${encodeURIComponent(id)}`);
    if (!res.ok) throw new TicketError('payment', 502);
    await applyPayment(orderId, res.data as Payment);
}

/** Pedido como o comprador vê (confere o dono). Pix esperando: pergunta ao Mercado Pago de vez em quando. */
export async function buyerOrder(user: DecodedIdToken, orderId: string): Promise<OrderView> {
    if (!/^[a-f0-9]{32}$/.test(orderId)) throw new TicketError('not-found', 404);
    const snap = await orderRef(orderId).get();
    if (!snap.exists || (snap.data() as Order).uid !== user.uid) throw new TicketError('not-found', 404);
    const o = snap.data() as Order;
    if (o.status === 'pending' && Date.now() - (o.lastSyncAt || 0) > 8000) {
        await orderRef(orderId).update({ lastSyncAt: Date.now() });
        await syncOrder(orderId).catch(err => console.error('Ingresso, conferir pagamento:', orderId, (err as Error).message));
    }
    return orderView(orderId);
}

async function orderView(orderId: string): Promise<OrderView> {
    const o = (await orderRef(orderId).get()).data() as Order;
    let status = o.status === 'creating' ? 'pending' : o.status;
    // Pix vencido sem aviso do Mercado Pago: para o cliente, já venceu
    if (status === 'pending' && o.pixExpiresAt && o.pixExpiresAt < Date.now() - 60000) status = 'expired';
    return {
        id: orderId, status, amount: o.amount, quantity: o.quantity, lotName: o.lotName, method: o.method, eventId: o.eventId,
        ...(status === 'rejected' && o.method === 'card' ? { message: cardRejectMessage(o.statusDetail) } : {}),
        ...(status === 'pending' && o.pixCode ? { pix: { code: o.pixCode, expiresAt: o.pixExpiresAt || 0 } } : {}),
        ...(o.tickets ? { tickets: o.tickets } : {}),
    };
}
