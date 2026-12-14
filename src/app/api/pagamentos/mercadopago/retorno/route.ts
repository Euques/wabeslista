import { NextResponse } from 'next/server';
import { PLATFORM_HOST } from '@/lib/domains';
import { finishConnection, takeState } from '@/lib/server/mercado-pago';

/** Volta do Mercado Pago depois que o dono autoriza (ou recusa): guarda as chaves e devolve ao painel. */
export async function GET(req: Request) {
    const params = new URL(req.url).searchParams;
    const back = (origin: string, result: string) => NextResponse.redirect(`${origin}/admin/pagamentos?conexao=${result}`);
    let origin = `https://${PLATFORM_HOST}`;
    try {
        const pending = await takeState(params.get('state') || '');
        if (!pending) return back(origin, 'vencida');
        origin = pending.returnOrigin;
        const code = params.get('code');
        if (!code) return back(origin, 'cancelada');
        await finishConnection(pending, code);
        return back(origin, 'ok');
    } catch (err) {
        console.error('pagamentos, retorno:', (err as Error)?.message);
        return back(origin, 'erro');
    }
}
