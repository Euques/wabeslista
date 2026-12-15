/**
 * Venda de ingressos (comum ao navegador e ao servidor): lotes da festa, qual lote está à venda,
 * preço e CPF. O dinheiro cai na conta do Mercado Pago da casa.
 */

/** Lote da festa (fica no evento, em "ticketLots"). Abre um de cada vez, na ordem. */
export type TicketLot = {
    id: string;
    /** Ex.: "1º lote", "Pista", "Meia-entrada" */
    name: string;
    /** Preço em reais */
    price: number;
    /** Quantos ingressos o lote tem */
    quantity: number;
    /** Até quando vende (data ISO). Vazio = até esgotar ou a festa começar. */
    endsAt?: string | null;
};

export const TICKET_MAX_PER_ORDER = 10;
export const TICKET_MIN_PRICE = 1;
export const TICKET_MAX_PRICE = 5000;
export const TICKET_MAX_LOTS = 10;
/** Tempo para pagar o Pix (o ingresso fica reservado enquanto isso). */
export const PIX_MINUTES = 30;

/** Lista da festa onde ficam os ingressos pagos de um lote (o QR e a portaria são os da lista). */
export const ticketListId = (lotId: string) => `ingresso-${lotId}`;

export const formatBRL = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const roundMoney = (value: number) => Math.round(value * 100) / 100;

export type LotStatus = 'open' | 'soldout' | 'ended' | 'waiting';
export type PublicLot = { id: string; name: string; price: number; status: LotStatus; available: number };

/**
 * Situação de cada lote: um só fica à venda por vez (o primeiro que não esgotou nem passou da data);
 * os de antes aparecem esgotados ou encerrados e os de depois "em breve".
 * used = vendidos + reservados (Pix esperando pagamento) por lote.
 */
export function lotStatuses(lots: TicketLot[], used: Record<string, number>, now = Date.now()): PublicLot[] {
    let opened = false;
    return lots.map(lot => {
        const available = Math.max(0, lot.quantity - (used[lot.id] || 0));
        const ended = !!lot.endsAt && new Date(lot.endsAt).getTime() <= now;
        let status: LotStatus;
        if (opened) status = 'waiting';
        else if (!available) status = 'soldout';
        else if (ended) status = 'ended';
        else { status = 'open'; opened = true; }
        return { id: lot.id, name: lot.name, price: lot.price, status, available: status === 'open' ? available : 0 };
    });
}

/** Lotes válidos (o que o dono salvou pode vir de qualquer jeito: o servidor confere de novo). */
export function cleanLots(value: unknown): TicketLot[] {
    if (!Array.isArray(value)) return [];
    return value.slice(0, TICKET_MAX_LOTS).flatMap(raw => {
        const l = raw as Partial<TicketLot>;
        const id = typeof l.id === 'string' && /^[\w-]{1,40}$/.test(l.id) ? l.id : '';
        const name = typeof l.name === 'string' ? l.name.trim().slice(0, 40) : '';
        const price = roundMoney(Number(l.price));
        const quantity = Math.floor(Number(l.quantity));
        if (!id || !name || !(price >= TICKET_MIN_PRICE && price <= TICKET_MAX_PRICE) || !(quantity >= 1 && quantity <= 100000)) return [];
        const endsAt = typeof l.endsAt === 'string' && !isNaN(new Date(l.endsAt).getTime()) ? l.endsAt : null;
        return [{ id, name, price, quantity, endsAt }];
    });
}

export const onlyDigits = (v: string) => (v || '').replace(/\D/g, '');

/** CPF com os dígitos verificadores certos. */
export function isValidCpf(value: string): boolean {
    const cpf = onlyDigits(value);
    if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
    const check = (len: number) => {
        let sum = 0;
        for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i);
        const rest = (sum * 10) % 11;
        return rest === 10 ? 0 : rest;
    };
    return check(9) === Number(cpf[9]) && check(10) === Number(cpf[10]);
}

export const formatCpf = (value: string) => {
    const d = onlyDigits(value).slice(0, 11);
    return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
};

/** Situação do pedido como o comprador vê. */
export type OrderStatus = 'pending' | 'approved' | 'rejected' | 'expired' | 'failed' | 'refunded';

export type OrderView = {
    id: string;
    status: OrderStatus;
    amount: number;
    quantity: number;
    lotName: string;
    method: 'pix' | 'card';
    /** Motivo da recusa do cartão (texto para o cliente) */
    message?: string;
    pix?: { code: string; expiresAt: number };
    /** Ingressos emitidos: caminho da página com o QR (sem o endereço da casa) */
    tickets?: { guestId: string; listId: string; name: string }[];
    eventId: string;
};

/** Texto para o cliente quando o cartão é recusado (status_detail do Mercado Pago). */
export function cardRejectMessage(detail?: string): string {
    switch (detail) {
        case 'cc_rejected_insufficient_amount': return 'Saldo ou limite insuficiente.';
        case 'cc_rejected_bad_filled_security_code': return 'Código de segurança errado.';
        case 'cc_rejected_bad_filled_date': return 'Data de validade errada.';
        case 'cc_rejected_bad_filled_card_number':
        case 'cc_rejected_bad_filled_other': return 'Confira os dados do cartão.';
        case 'cc_rejected_call_for_authorize': return 'O banco pediu para você autorizar a compra. Ligue para ele e tente de novo.';
        case 'cc_rejected_card_disabled': return 'Cartão bloqueado. Fale com o banco ou use outro.';
        case 'cc_rejected_duplicated_payment': return 'Você já fez um pagamento igual agora há pouco.';
        case 'cc_rejected_high_risk': return 'Pagamento recusado pela análise de segurança. Tente o Pix.';
        case 'cc_rejected_max_attempts': return 'Muitas tentativas. Use outro cartão ou o Pix.';
        default: return 'O cartão foi recusado. Tente outro cartão ou o Pix.';
    }
}
