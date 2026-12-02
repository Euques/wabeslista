import { ImageResponse } from 'next/og';
import { doc, getDoc } from 'firebase/firestore';
import { ogDate, ogEvent, ogList } from '@/lib/og';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import type { NightclubProfile } from '@/types';

/** O gerador de imagem não lê WebP: converte a foto (data URL) para PNG. Sem conversão, fica sem foto. */
async function toPngDataUrl(dataUrl?: string): Promise<string | undefined> {
    if (!dataUrl) return undefined;
    if (/^data:image\/(png|jpe?g);/.test(dataUrl)) return dataUrl;
    try {
        const base64 = dataUrl.split(',')[1];
        if (!base64) return undefined;
        const sharp = (await import('sharp')).default;
        const png = await sharp(Buffer.from(base64, 'base64')).resize(440, 440, { fit: 'cover' }).png().toBuffer();
        return `data:image/png;base64,${png.toString('base64')}`;
    } catch (e) {
        console.error('Prévia do aniversário: não foi possível converter a foto', e);
        return undefined;
    }
}

/**
 * Imagem de prévia (1200×630) do link de uma lista de aniversário:
 * foto do aniversariante, nome, festa, data e clube.
 * A foto fica no documento da lista como data URL, então não serve direto como og:image.
 */
export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const clubId = searchParams.get('c') ?? '';
    const eventId = searchParams.get('e') ?? '';
    const listId = searchParams.get('l') ?? '';
    if (!clubId || !eventId || !listId) return new Response('Not found', { status: 404 });

    if (!getApps().length) initializeApp(firebaseConfig);
    const [event, list, clubSnap] = await Promise.all([
        ogEvent(clubId, eventId),
        ogList(clubId, eventId, listId),
        getDoc(doc(getFirestore(), 'nightclubProfiles', clubId)).catch(() => null),
    ]);
    if (!event || !list || list.type !== 'birthday' || !list.birthday?.name) {
        return new Response('Not found', { status: 404 });
    }
    const club = clubSnap?.exists() ? (clubSnap.data() as NightclubProfile) : null;
    const name = list.birthday.name;
    const photo = await toPngDataUrl(list.birthday.photo);
    const clubName = club?.name || event.clubName || '';

    return new ImageResponse(
        (
            <div style={{ width: '100%', height: '100%', display: 'flex', background: '#000', color: '#fff', padding: 56, gap: 56, alignItems: 'center' }}>
                <div style={{ display: 'flex', width: 440, height: 440, borderRadius: 36, overflow: 'hidden', background: '#1e1e21', flexShrink: 0 }}>
                    {photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={photo} width={440} height={440} style={{ objectFit: 'cover', width: 440, height: 440 }} alt="" />
                    ) : (
                        <div style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', fontSize: 180, fontWeight: 800, color: '#52525b' }}>{name.substring(0, 1).toUpperCase()}</div>
                    )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', fontSize: 26, letterSpacing: 6, color: '#a1a1aa', textTransform: 'uppercase' }}>
                        Aniversário de
                    </div>
                    <div style={{ display: 'flex', fontSize: name.length > 16 ? 64 : 84, fontWeight: 800, lineHeight: 1.05, marginTop: 12, textTransform: 'uppercase' }}>
                        {name}
                    </div>
                    <div style={{ display: 'flex', height: 2, width: 120, background: '#3f3f46', marginTop: 36, marginBottom: 36 }} />
                    <div style={{ display: 'flex', fontSize: 36, fontWeight: 700, textTransform: 'uppercase' }}>{event.title}</div>
                    <div style={{ display: 'flex', fontSize: 28, color: '#d4d4d8', marginTop: 12 }}>{ogDate(event.date)}</div>
                    <div style={{ display: 'flex', fontSize: 26, color: '#a1a1aa', marginTop: 8, textTransform: 'uppercase', letterSpacing: 3 }}>{clubName}</div>
                    <div style={{ display: 'flex', marginTop: 40, alignSelf: 'flex-start', background: '#fff', color: '#000', borderRadius: 999, padding: '16px 32px', fontSize: 26, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2 }}>
                        Coloque seu nome na lista
                    </div>
                </div>
            </div>
        ),
        {
            width: 1200,
            height: 630,
            headers: { 'Cache-Control': 'public, max-age=600, s-maxage=3600' },
        },
    );
}
