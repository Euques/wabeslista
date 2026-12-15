import { NextResponse } from 'next/server';
import { syncOrder, TicketError } from '@/lib/server/tickets';

/**
 * Aviso do Mercado Pago quando um pagamento muda. Não confia no conteúdo do aviso: pergunta ao
 * Mercado Pago (com a chave da casa) como está o pagamento e confere se ele é deste pedido.
 */
export async function POST(req: Request) {
    const url = new URL(req.url);
    const orderId = url.searchParams.get('pedido') || '';
    const body = (await req.json().catch(() => ({}))) as { type?: string; topic?: string; data?: { id?: string | number } };
    const type = body.type || body.topic || url.searchParams.get('type') || url.searchParams.get('topic') || '';
    const paymentId = String(body.data?.id || url.searchParams.get('data.id') || url.searchParams.get('id') || '');
    if (!/^[a-f0-9]{32}$/.test(orderId) || (type && type !== 'payment') || !/^\d{1,30}$/.test(paymentId)) {
        return NextResponse.json({ ok: true });
    }
    try {
        await syncOrder(orderId, paymentId);
        return NextResponse.json({ ok: true });
    } catch (err) {
        if (err instanceof TicketError && err.status < 500) return NextResponse.json({ ok: true });
        console.error('Ingressos, aviso do Mercado Pago:', orderId, (err as Error)?.message);
        // Erro nosso: o Mercado Pago tenta de novo depois
        return NextResponse.json({ error: 'server' }, { status: 500 });
    }
}
