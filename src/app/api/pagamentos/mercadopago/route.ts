import { NextResponse } from 'next/server';
import { getFirestore } from 'firebase-admin/firestore';
import { getAdminApp } from '@/firebase/server';
import { PLATFORM_HOST } from '@/lib/domains';
import { ownsClub, requestUser } from '@/lib/server/auth';
import { connectionStatus, disconnect, mpConfigured, startConnection } from '@/lib/server/mercado-pago';

/** Conexão da casa com o Mercado Pago: ver (GET), conectar (POST) e desconectar (DELETE). Só o dono ou o super admin. */

async function authorize(req: Request) {
    const clubId = new URL(req.url).searchParams.get('clubId') || '';
    if (!/^[\w-]{1,128}$/.test(clubId)) return { error: NextResponse.json({ error: 'club' }, { status: 400 }) };
    const user = await requestUser(req);
    if (!user) return { error: NextResponse.json({ error: 'auth' }, { status: 401 }) };
    if (!(await ownsClub(user, clubId))) return { error: NextResponse.json({ error: 'permission' }, { status: 403 }) };
    return { clubId, user };
}

/** Para onde voltar depois de autorizar: o endereço do painel, só se for da plataforma ou da própria casa. */
async function returnOrigin(req: Request, clubId: string): Promise<string> {
    const fallback = `https://${PLATFORM_HOST}`;
    try {
        const url = new URL(req.headers.get('origin') || '');
        if (url.hostname === 'localhost') return url.origin;
        if (url.protocol !== 'https:') return fallback;
        if (url.hostname === PLATFORM_HOST) return url.origin;
        const club = await getFirestore(getAdminApp()).collection('nightclubProfiles').doc(clubId).get();
        const domain = String(club.data()?.customDomain || '').toLowerCase().replace(/^www\./, '');
        return domain && url.hostname.replace(/^www\./, '') === domain ? url.origin : fallback;
    } catch {
        return fallback;
    }
}

const failed = (err: unknown) => {
    console.error('pagamentos:', (err as Error)?.message);
    return NextResponse.json({ error: 'server' }, { status: 500 });
};

export async function GET(req: Request) {
    try {
        const auth = await authorize(req);
        if (auth.error) return auth.error;
        return NextResponse.json(await connectionStatus(auth.clubId), { headers: { 'Cache-Control': 'no-store' } });
    } catch (err) { return failed(err); }
}

export async function POST(req: Request) {
    try {
        const auth = await authorize(req);
        if (auth.error) return auth.error;
        if (!mpConfigured()) return NextResponse.json({ error: 'config' }, { status: 503 });
        return NextResponse.json({ url: await startConnection(auth.clubId, auth.user.uid, await returnOrigin(req, auth.clubId)) });
    } catch (err) { return failed(err); }
}

export async function DELETE(req: Request) {
    try {
        const auth = await authorize(req);
        if (auth.error) return auth.error;
        await disconnect(auth.clubId);
        return NextResponse.json({ ok: true });
    } catch (err) { return failed(err); }
}
