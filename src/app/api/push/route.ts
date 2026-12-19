import { NextResponse } from 'next/server';
import { requestUser } from '@/lib/server/auth';
import { canManageClub, notifyClub } from '@/lib/server/notify';
import { ALL_KINDS, type NotificationKind } from '@/lib/notification-kinds';

/**
 * Notificação para todos do clube, mandada pelo painel (dono, gerente ou super admin).
 * O servidor confere a equipe, guarda no histórico do clube e manda para os aparelhos inscritos
 * que deixaram esse tipo ligado (os que não valem mais saem da lista).
 */

type Body = { clubId?: string; kind?: string; title?: string; body?: string; url?: string; image?: string; tag?: string; dryRun?: boolean };

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const httpUrl = (v: unknown) => (typeof v === 'string' && /^https?:\/\//.test(v) && v.length <= 2000 ? v : '');

export async function POST(req: Request) {
    const user = await requestUser(req);
    if (!user) return NextResponse.json({ error: 'auth' }, { status: 401 });

    const input = (await req.json().catch(() => ({}))) as Body;
    const clubId = text(input.clubId, 128);
    const title = text(input.title, 80);
    const kind = (ALL_KINDS as string[]).includes(String(input.kind)) ? input.kind as NotificationKind : 'aviso';
    if (!clubId || !title || !['evento', 'promocao', 'aviso'].includes(kind)) return NextResponse.json({ error: 'invalid' }, { status: 400 });
    if (!(await canManageClub(user, clubId).catch(() => false))) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

    try {
        const result = await notifyClub(clubId, kind, {
            title,
            body: text(input.body, 240) || undefined,
            url: httpUrl(input.url) || undefined,
            image: httpUrl(input.image) || undefined,
            tag: text(input.tag, 60) || undefined,
        }, { dryRun: input.dryRun === true });
        if (result.permission && !result.sent) return NextResponse.json({ error: 'permission', code: result.permission }, { status: 503 });
        return NextResponse.json({ sent: result.sent, failed: result.failed, errors: result.errors, none: result.none });
    } catch (e: any) {
        console.error('Falha ao enviar notificações:', e);
        const code = String(e?.code || e?.message || '');
        const permission = /third-party-auth|invalid-credential|permission|credential|PERMISSION_DENIED/i.test(code);
        return NextResponse.json({ error: permission ? 'permission' : 'send', code }, { status: permission ? 503 : 500 });
    }
}
