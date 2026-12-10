import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { ogClub, ogDateParts, ogEvent } from '@/lib/og';
import { loadClubLogo, loadImageBuffer } from '@/lib/club-app-images';
import { loadOgFont } from '@/lib/og-font';

const W = 1200, H = 630;
const RED = '#ef4444';

const asDataUrl = (buf: Buffer, type = 'jpeg') => `data:image/${type};base64,${buf.toString('base64')}`;

/**
 * Prévia de link da festa (1200×630), no estilo da TV: flyer inteiro à esquerda sobre ele
 * mesmo desfocado; à direita a data em destaque, o nome da festa, o horário e a casa (logo e nome).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string; eventId: string }> }) {
    const { slug, eventId } = await params;
    const club = await ogClub(slug);
    if (!club) return new Response('Not found', { status: 404 });
    const event = await ogEvent(club.id, eventId);
    if (!event) return new Response('Not found', { status: 404 });

    const [flyerRaw, logoRaw, coverRaw, bold] = await Promise.all([
        loadImageBuffer(event.flyerUrl),
        loadClubLogo(club),
        loadImageBuffer(club.coverPhotoUrl),
        loadOgFont(800),
    ]);

    // O gerador de imagem não lê WebP: tudo passa pelo sharp (JPEG/PNG)
    const FLYER_H = 534, FLYER_MAX_W = 470;
    let flyer: { src: string; w: number; h: number } | null = null;
    let background: string | null = null;
    let logo: string | null = null;
    try {
        const main = flyerRaw || logoRaw;
        if (main) {
            const { data, info } = await sharp(main).resize(FLYER_MAX_W, FLYER_H, { fit: flyerRaw ? 'inside' : 'cover' }).jpeg({ quality: 88 }).toBuffer({ resolveWithObject: true });
            flyer = { src: asDataUrl(data), w: info.width, h: info.height };
        }
        const bgSource = flyerRaw || coverRaw || logoRaw;
        if (bgSource) background = asDataUrl(await sharp(bgSource).resize(W, H, { fit: 'cover' }).blur(30).modulate({ brightness: 0.35 }).jpeg({ quality: 70 }).toBuffer());
        if (logoRaw) logo = asDataUrl(await sharp(logoRaw).resize(96, 96, { fit: 'cover' }).png().toBuffer(), 'png');
    } catch {
        // imagem ilegível: segue sem ela
    }

    const { weekday, day, month, time } = ogDateParts(event.date);
    const title = event.title.toUpperCase();
    const titleSize = title.length > 34 ? 46 : title.length > 20 ? 56 : title.length > 11 ? 64 : 76;
    const badges = [event.vipListEnabled ? 'Lista VIP aberta' : '', event.birthdaysEnabled !== false ? 'Aniversários' : ''].filter(Boolean);
    const font = bold ? 'Inter' : undefined;

    const png = await new ImageResponse(
        (
            <div style={{ width: W, height: H, display: 'flex', background: '#000', color: '#fff', position: 'relative', fontFamily: font }}>
                {background && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={background} width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }} alt="" />
                )}
                <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, display: 'flex', background: 'linear-gradient(90deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.75) 55%, rgba(0,0,0,0.9) 100%)' }} />

                <div style={{ display: 'flex', width: '100%', height: '100%', padding: 48, gap: 52, alignItems: 'center', position: 'relative' }}>
                    <div style={{ display: 'flex', width: FLYER_MAX_W, height: FLYER_H, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        {flyer && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={flyer.src} width={flyer.w} height={flyer.h} style={{ width: flyer.w, height: flyer.h, borderRadius: 28, boxShadow: '0 20px 60px rgba(0,0,0,0.6)' }} alt="" />
                        )}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, height: FLYER_H, justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <div style={{ display: 'flex', fontSize: 30, fontWeight: 800, letterSpacing: 6, color: '#d4d4d8' }}>{weekday}</div>
                            <div style={{ display: 'flex', fontSize: 84, fontWeight: 800, lineHeight: 1, color: RED, letterSpacing: 2, marginTop: 4 }}>{`${day} ${month}`}</div>
                            <div style={{ display: 'flex', height: 3, width: 96, background: 'rgba(255,255,255,0.35)', marginTop: 24, marginBottom: 24 }} />
                            <div style={{ display: 'flex', fontSize: titleSize, fontWeight: 800, lineHeight: 1.02, letterSpacing: -1 }}>{title}</div>
                            <div style={{ display: 'flex', fontSize: 30, fontWeight: 800, color: '#e4e4e7', letterSpacing: 3, marginTop: 16 }}>{`A PARTIR DAS ${time}`}</div>
                            {badges.length > 0 && (
                                <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
                                    {badges.map(b => (
                                        <div key={b} style={{ display: 'flex', background: b.startsWith('Lista') ? RED : 'rgba(255,255,255,0.14)', borderRadius: 999, padding: '10px 22px', fontSize: 22, fontWeight: 800, letterSpacing: 2 }}>{b.toUpperCase()}</div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                            {logo && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={logo} width={72} height={72} style={{ width: 72, height: 72, borderRadius: 999 }} alt="" />
                            )}
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                <div style={{ display: 'flex', fontSize: 30, fontWeight: 800, letterSpacing: 3 }}>{club.name.toUpperCase()}</div>
                                {club.location && <div style={{ display: 'flex', fontSize: 22, color: '#a1a1aa', letterSpacing: 2, marginTop: 4 }}>{club.location.toUpperCase()}</div>}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        ),
        { width: W, height: H, ...(bold ? { fonts: [{ name: 'Inter', data: bold, weight: 800 as const, style: 'normal' as const }] } : {}) },
    ).arrayBuffer();

    // JPEG: bem mais leve que PNG (o WhatsApp não mostra prévias pesadas)
    const jpg = await sharp(Buffer.from(png)).jpeg({ quality: 84 }).toBuffer();
    return new Response(new Uint8Array(jpg), {
        headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800' },
    });
}
