import { NextResponse } from 'next/server';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, type Timestamp } from 'firebase-admin/firestore';
import { getAdminApp } from '@/firebase/server';
import { requestUser } from '@/lib/server/auth';
import { claimOnce, clubInfo, clubSite, clubStaffUids, notifyStaffListGrouped, notifyUsers } from '@/lib/server/notify';

/**
 * Acontecimentos que geram notificação, avisados pelo navegador. O servidor não confia no aviso:
 * lê no banco o que aconteceu (nomes recém-criados, conta recém-criada) e avisa uma vez só.
 *  - convidados: o aniversariante (cada leva de nomes na lista dele) e o dono/gerente (agrupado).
 *  - aniversario: o dono/gerente, a cada lista de aniversário criada (uma por uma).
 *  - cadastro: o dono/gerente, quando a conta é criada pela casa.
 */

const RECENT = 10 * 60 * 1000;
const db = () => getFirestore(getAdminApp());
const id = (v: unknown) => (typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v) ? v : '');
const names = (list: string[]) => list.length <= 2 ? list.join(' e ') : `${list.slice(0, 2).join(', ')} e mais ${list.length - 2}`;

export async function POST(req: Request) {
    const input = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const clubId = id(input.clubId);
    if (!clubId) return NextResponse.json({ error: 'invalid' }, { status: 400 });
    try {
        const club = await clubInfo(clubId);
        if (!club) return NextResponse.json({ error: 'invalid' }, { status: 400 });

        if (input.type === 'convidados') {
            const eventId = id(input.eventId);
            const listId = id(input.listId);
            const guestIds = Array.isArray(input.guestIds) ? input.guestIds.map(id).filter(Boolean).slice(0, 100) : [];
            if (!eventId || !listId || !guestIds.length) return NextResponse.json({ error: 'invalid' }, { status: 400 });
            const eventRef = db().collection('nightclubProfiles').doc(clubId).collection('agenda').doc(eventId);
            const listRef = eventRef.collection('guestLists').doc(listId);
            const [eventSnap, listSnap, ...guestSnaps] = await Promise.all([
                eventRef.get(), listRef.get(), ...guestIds.map(g => listRef.collection('guests').doc(g).get()),
            ]);
            const list = listSnap.data() || {};
            // Ingressos vendidos têm aviso próprio (venda)
            if (!listSnap.exists || list.type === 'ticket') return NextResponse.json({ ok: true });

            // Só nomes de verdade, criados agora há pouco e ainda não avisados
            const fresh: { name: string; uid?: string; addedByUid?: string; isBirthdayPerson?: boolean }[] = [];
            for (const g of guestSnaps) {
                const d = g.data();
                const at = (d?.createdAt as Timestamp | undefined)?.toMillis?.() || 0;
                if (!d || Date.now() - at > RECENT) continue;
                if (!(await claimOnce(clubId, `convidado_${g.id}`))) continue;
                fresh.push(d as typeof fresh[number]);
            }
            if (!fresh.length) return NextResponse.json({ ok: true });
            const eventTitle = String(eventSnap.data()?.title || '');

            // Aniversariante: os nomes que outras pessoas colocaram na lista dela
            const ownerUid = typeof list.ownerUid === 'string' ? list.ownerUid : '';
            if (list.type === 'birthday' && ownerUid) {
                const others = fresh.filter(g => !g.isBirthdayPerson && g.uid !== ownerUid && g.addedByUid !== ownerUid);
                if (others.length) {
                    const total = Number(list.guestCount || 0);
                    await notifyUsers(clubId, [ownerUid], 'aniversario', {
                        title: `${names(others.map(g => g.name))} ${others.length === 1 ? 'entrou' : 'entraram'} na sua lista`.slice(0, 80),
                        body: [total ? `${total} ${total === 1 ? 'nome' : 'nomes'} na lista` : '', eventTitle].filter(Boolean).join(' · '),
                        url: `${clubSite(clubId, club)}/listas/${eventId}/${listId}`,
                        tag: `aniversario-${listId}`,
                    }, club);
                }
            }
            // Dono e gerente: agrupado
            await notifyStaffListGrouped(clubId, club, fresh.length, eventTitle);
            return NextResponse.json({ ok: true });
        }

        if (input.type === 'aniversario') {
            const eventId = id(input.eventId);
            const listId = id(input.listId);
            if (!eventId || !listId) return NextResponse.json({ error: 'invalid' }, { status: 400 });
            const eventRef = db().collection('nightclubProfiles').doc(clubId).collection('agenda').doc(eventId);
            const [eventSnap, listSnap] = await Promise.all([eventRef.get(), eventRef.collection('guestLists').doc(listId).get()]);
            const list = listSnap.data();
            const at = (list?.createdAt as Timestamp | undefined)?.toMillis?.() || 0;
            if (!list || list.type !== 'birthday' || Date.now() - at > RECENT) return NextResponse.json({ ok: true });
            if (!(await claimOnce(clubId, `aniversario_${listId}`))) return NextResponse.json({ ok: true });
            const person = String(list.birthday?.name || 'Aniversariante').slice(0, 50);
            const staff = await clubStaffUids(clubId, club);
            await notifyUsers(clubId, staff.filter(uid => uid !== list.ownerUid), 'lista', {
                title: `Nova lista de aniversário: ${person}`.slice(0, 80),
                body: String(eventSnap.data()?.title || ''),
                tag: `aniversario-nova-${listId}`,
            }, club);
            return NextResponse.json({ ok: true });
        }

        if (input.type === 'cadastro') {
            const user = await requestUser(req);
            if (!user) return NextResponse.json({ error: 'auth' }, { status: 401 });
            const record = await getAuth(getAdminApp()).getUser(user.uid);
            const created = Date.parse(record.metadata.creationTime || '') || 0;
            if (Date.now() - created > RECENT) return NextResponse.json({ ok: true });
            if (!(await claimOnce(clubId, `cadastro_${user.uid}`))) return NextResponse.json({ ok: true });
            const account = (await db().collection('accounts').doc(user.uid).get()).data() || {};
            const name = String(account.nickname || account.name || record.displayName || user.email || 'Alguém').slice(0, 50);
            const staff = await clubStaffUids(clubId, club);
            await notifyUsers(clubId, staff.filter(uid => uid !== user.uid), 'cadastro', {
                title: `Novo cadastro: ${name}`.slice(0, 80),
                body: 'Conta criada pelo site da casa',
                tag: `cadastro-${user.uid}`,
            }, club);
            return NextResponse.json({ ok: true });
        }

        return NextResponse.json({ error: 'invalid' }, { status: 400 });
    } catch (e) {
        console.error('notificar:', e);
        return NextResponse.json({ error: 'server' }, { status: 500 });
    }
}
