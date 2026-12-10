import { NextResponse } from 'next/server';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getAdminApp } from '@/firebase/server';
import { isPlatformDomain } from '@/lib/domains';

/**
 * Login único entre domínios: a pessoa logada na plataforma pede um "passe" para entrar no
 * domínio próprio de uma casa (o navegador guarda o login separado por endereço).
 * Só vale para domínios cadastrados por alguma casa, para o passe nunca ir para um site qualquer.
 */
export async function POST(req: Request) {
    const idToken = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!idToken) return NextResponse.json({ error: 'auth' }, { status: 401 });

    const { target } = (await req.json().catch(() => ({}))) as { target?: string };
    let host = '';
    try {
        const url = new URL(String(target || ''));
        if (url.protocol !== 'https:') throw new Error('protocol');
        host = url.hostname.toLowerCase();
    } catch {
        return NextResponse.json({ error: 'target' }, { status: 400 });
    }
    if (isPlatformDomain(host)) return NextResponse.json({ error: 'target' }, { status: 400 });

    try {
        const app = getAdminApp();
        const decoded = await getAuth(app).verifyIdToken(idToken);

        // O domínio precisa ser de uma casa (com e sem "www.")
        const bare = host.replace(/^www\./, '');
        const candidates = Array.from(new Set([host, bare, `www.${bare}`]));
        const snap = await getFirestore(app).collection('nightclubProfiles').where('customDomain', 'in', candidates).limit(1).get();
        if (snap.empty) return NextResponse.json({ error: 'target' }, { status: 400 });

        const token = await getAuth(app).createCustomToken(decoded.uid);
        return NextResponse.json({ token });
    } catch (err) {
        const code = (err as { code?: string })?.code || '';
        console.error('handoff:', code, (err as Error)?.message);
        return NextResponse.json({ error: code.startsWith('auth/id-token') || code === 'auth/argument-error' ? 'auth' : 'server' }, { status: code.startsWith('auth/id-token') ? 401 : 500 });
    }
}
