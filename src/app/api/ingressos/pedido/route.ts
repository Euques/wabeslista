import { NextResponse } from 'next/server';
import { requestUser } from '@/lib/server/auth';
import { buyerOrder, createOrder, TicketError, type NewOrder } from '@/lib/server/tickets';

/** Compra (POST) e situação do pedido (GET ?id=). Só com login: o ingresso fica na conta. */

function failed(err: unknown) {
    if (err instanceof TicketError) return NextResponse.json({ error: err.code }, { status: err.status });
    console.error('Ingressos, pedido:', (err as Error)?.message);
    return NextResponse.json({ error: 'server' }, { status: 500 });
}

export async function POST(req: Request) {
    const user = await requestUser(req);
    if (!user) return NextResponse.json({ error: 'auth' }, { status: 401 });
    const input = (await req.json().catch(() => null)) as NewOrder | null;
    if (!input) return NextResponse.json({ error: 'invalid' }, { status: 400 });
    try {
        return NextResponse.json(await createOrder(user, input));
    } catch (err) { return failed(err); }
}

export async function GET(req: Request) {
    const user = await requestUser(req);
    if (!user) return NextResponse.json({ error: 'auth' }, { status: 401 });
    try {
        return NextResponse.json(await buyerOrder(user, new URL(req.url).searchParams.get('id') || ''), { headers: { 'Cache-Control': 'no-store' } });
    } catch (err) { return failed(err); }
}
