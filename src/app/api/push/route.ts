import { NextResponse } from 'next/server';
import { getAuth } from 'firebase-admin/auth';
import { getMessaging } from 'firebase-admin/messaging';
import { getAdminApp } from '@/firebase/server';

/**
 * Envia um aviso (notificação) aos aparelhos inscritos de um clube. Quem chama é o painel do
 * dono, logado: ele lê os aparelhos do próprio clube e manda aqui o texto e a lista. Volta
 * quantos receberam e os endereços que não valem mais (o painel apaga esses registros).
 */

const MAX_TOKENS = 5000;
const CHUNK = 500; // limite do Firebase por envio

type Body = { title?: string; body?: string; url?: string; image?: string; icon?: string; tag?: string; tokens?: string[]; dryRun?: boolean };

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const httpUrl = (v: unknown) => (typeof v === 'string' && /^https?:\/\//.test(v) && v.length <= 2000 ? v : '');

export async function POST(req: Request) {
    const idToken = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!idToken) return NextResponse.json({ error: 'auth' }, { status: 401 });

    let app;
    try {
        app = getAdminApp();
        await getAuth(app).verifyIdToken(idToken);
    } catch {
        return NextResponse.json({ error: 'auth' }, { status: 401 });
    }

    const input = (await req.json().catch(() => ({}))) as Body;
    const title = text(input.title, 80);
    const body = text(input.body, 240);
    const tokens = Array.from(new Set((input.tokens || []).filter(t => typeof t === 'string' && t.length > 20 && t.length < 4096))).slice(0, MAX_TOKENS);
    if (!title || !tokens.length) return NextResponse.json({ error: 'invalid' }, { status: 400 });

    // Só dados: quem monta a notificação é o service worker do clube (com o flyer)
    const data: Record<string, string> = { title };
    if (body) data.body = body;
    for (const [key, value] of [['url', input.url], ['image', input.image], ['icon', input.icon]] as const) {
        const v = httpUrl(value);
        if (v) data[key] = v;
    }
    const tag = text(input.tag, 60);
    if (tag) data.tag = tag;

    const messaging = getMessaging(app);
    let sent = 0;
    let failed = 0;
    const invalid: string[] = [];
    // Motivo de cada falha (contagem por código), para o painel e para o registro do servidor
    const errors: Record<string, number> = {};
    // Teste: o Firebase confere tudo, mas não entrega nada
    const dryRun = input.dryRun === true;
    try {
        for (let i = 0; i < tokens.length; i += CHUNK) {
            const chunk = tokens.slice(i, i + CHUNK);
            const res = await messaging.sendEachForMulticast({
                tokens: chunk,
                data,
                webpush: { headers: { Urgency: 'high', TTL: String(24 * 60 * 60) } },
            }, dryRun);
            sent += res.successCount;
            failed += res.failureCount;
            res.responses.forEach((r, j) => {
                const code = r.error?.code || '';
                if (code) errors[code] = (errors[code] || 0) + 1;
                if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') {
                    invalid.push(chunk[j]);
                }
            });
            // Nenhum chegou e o erro é de permissão: o servidor ainda não pode enviar
            if (!res.successCount) {
                const code = res.responses.find(r => r.error)?.error?.code || '';
                if (/third-party-auth|invalid-credential|permission|mismatched-credential/i.test(code)) {
                    return NextResponse.json({ error: 'permission', code }, { status: 503 });
                }
            }
        }
    } catch (e: any) {
        console.error('Falha ao enviar avisos:', e);
        const code = String(e?.code || e?.message || '');
        const permission = /third-party-auth|invalid-credential|permission|credential|PERMISSION_DENIED/i.test(code);
        return NextResponse.json({ error: permission ? 'permission' : 'send', code }, { status: permission ? 503 : 500 });
    }

    if (failed) console.error('Notificações com falha:', JSON.stringify(errors));
    return NextResponse.json({ sent, failed, invalid, errors, dryRun });
}
