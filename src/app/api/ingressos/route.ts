import { NextResponse } from 'next/server';
import { ticketInfo, TicketError } from '@/lib/server/tickets';

/** Lotes da festa e qual está à venda (público). */
export async function GET(req: Request) {
    const params = new URL(req.url).searchParams;
    try {
        const info = await ticketInfo(params.get('clubId') || '', params.get('eventId') || '');
        return NextResponse.json(info, { headers: { 'Cache-Control': 'no-store' } });
    } catch (err) {
        if (err instanceof TicketError) return NextResponse.json({ error: err.code }, { status: err.status });
        console.error('Ingressos:', (err as Error)?.message);
        return NextResponse.json({ error: 'server' }, { status: 500 });
    }
}
