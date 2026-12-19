import { NextResponse } from 'next/server';
import { pushToDevice } from '@/lib/server/notify';

/** Notificação de teste para o próprio aparelho (página Notificações). Só vai para o aparelho do id informado. */
export async function POST(req: Request) {
    const input = (await req.json().catch(() => ({}))) as { clubId?: unknown; deviceId?: unknown };
    const clubId = typeof input.clubId === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(input.clubId) ? input.clubId : '';
    const deviceId = typeof input.deviceId === 'string' && /^[a-f0-9]{64}$/.test(input.deviceId) ? input.deviceId : '';
    if (!clubId || !deviceId) return NextResponse.json({ error: 'invalid' }, { status: 400 });
    try {
        const r = await pushToDevice(clubId, deviceId);
        if (r.missing) return NextResponse.json({ missing: true });
        return NextResponse.json({ sent: r.sent, failed: r.failed, errors: r.errors });
    } catch (e: any) {
        console.error('Teste de notificação:', e);
        return NextResponse.json({ error: 'send', code: String(e?.code || e?.message || '') }, { status: 500 });
    }
}
