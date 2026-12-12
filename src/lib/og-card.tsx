import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { loadOgFont } from '@/lib/og-font';

const W = 1200, H = 630;
const RED = '#ef4444';
const PANEL_W = 470, PANEL_H = 534;

const asDataUrl = (buf: Buffer, type = 'jpeg') => `data:image/${type};base64,${buf.toString('base64')}`;

export type OgBadge = { text: string; strong?: boolean };
/** Data no padrão das prévias: "QUI 10 DEZ 17H", com o dia em negrito. */
export type OgDate = { weekday: string; day: string; time?: string; weekdayLong?: string };

/** Linha de data em branco: QUI **10 DEZ** 17H */
function DateLine({ date, size }: { date: OgDate; size: number }) {
    return (
        <div style={{ display: 'flex', alignItems: 'baseline', gap: Math.round(size * 0.32), fontSize: size, letterSpacing: 2, color: '#fff' }}>
            {date.weekday && <div style={{ display: 'flex', fontWeight: 500, color: '#e4e4e7' }}>{date.weekday.toUpperCase()}</div>}
            <div style={{ display: 'flex', fontWeight: 800 }}>{date.day.toUpperCase()}</div>
            {date.time && <div style={{ display: 'flex', fontWeight: 500, color: '#e4e4e7' }}>{date.time.toUpperCase()}</div>}
        </div>
    );
}

export interface OgCard {
    /** Imagem da esquerda (flyer, foto do aniversariante ou logo) */
    image?: Buffer | null;
    /** inside: inteira, sem cortar (flyer). square: quadrada cortada (foto). circle: bolinha (logo) */
    imageMode?: 'inside' | 'square' | 'circle';
    /** Fundo desfocado (sem ele, usa a própria imagem) */
    background?: Buffer | null;
    /** Linha pequena acima do destaque (ex.: "SÁBADO") */
    kicker?: string;
    /** Destaque em vermelho (ex.: "LISTA VIP", "BDAY") */
    headline?: string;
    title: string;
    subtitle?: string;
    /** Data em branco abaixo do título: QUI 10 DEZ 17H */
    date?: OgDate;
    /** Linhas de agenda (data · "RAFFA AUGUSTO") */
    rows?: { date: OgDate; right: string }[];
    badges?: OgBadge[];
    /** Rodapé com a casa */
    club?: { logo?: Buffer | null; name: string; location?: string };
}

/**
 * Prévia de link (1200×630) no estilo da TV: imagem à esquerda sobre ela mesma desfocada,
 * à direita data em destaque, título, informações e selos; embaixo a casa (logo e nome).
 * Sai em JPEG leve (o WhatsApp não mostra prévias pesadas).
 */
export async function renderOgCard(card: OgCard): Promise<Buffer> {
    const mode = card.imageMode || 'inside';
    let image: { src: string; w: number; h: number } | null = null;
    let background: string | null = null;
    let logo: string | null = null;
    try {
        if (card.image) {
            const box = mode === 'inside' ? { w: PANEL_W, h: PANEL_H } : { w: 440, h: 440 };
            const { data, info } = await sharp(card.image)
                .resize(box.w, box.h, { fit: mode === 'inside' ? 'inside' : 'cover', position: 'top' })
                .jpeg({ quality: 88 }).toBuffer({ resolveWithObject: true });
            image = { src: asDataUrl(data), w: info.width, h: info.height };
        }
        const bg = card.background || card.image;
        if (bg) background = asDataUrl(await sharp(bg).resize(W, H, { fit: 'cover' }).blur(30).modulate({ brightness: 0.35 }).jpeg({ quality: 70 }).toBuffer());
        if (card.club?.logo) logo = asDataUrl(await sharp(card.club.logo).resize(120, 120, { fit: 'cover' }).png().toBuffer(), 'png');
    } catch {
        // imagem ilegível: segue sem ela
    }

    const [bold, medium] = await Promise.all([loadOgFont(800), loadOgFont(500)]);
    const headline = card.headline?.toUpperCase() ?? '';
    const headlineSize = headline.length > 14 ? 54 : headline.length > 10 ? 66 : 84;
    const title = card.title.toUpperCase();
    const titleSize = title.length > 34 ? 46 : title.length > 20 ? 56 : title.length > 11 ? 64 : 76;
    const radius = mode === 'circle' ? 999 : mode === 'square' ? 36 : 28;

    const png = await new ImageResponse(
        (
            <div style={{ width: W, height: H, display: 'flex', background: '#000', color: '#fff', position: 'relative', fontFamily: bold ? 'Inter' : undefined }}>
                {background && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={background} width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }} alt="" />
                )}
                <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, display: 'flex', background: 'linear-gradient(90deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.75) 55%, rgba(0,0,0,0.9) 100%)' }} />

                <div style={{ display: 'flex', width: '100%', height: '100%', padding: 48, gap: 52, alignItems: 'center', position: 'relative' }}>
                    <div style={{ display: 'flex', width: PANEL_W, height: PANEL_H, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        {image && mode === 'circle' ? (
                            // Bolinha (logo da casa, foto da pessoa): o mesmo aro branco transparente do rodapé
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={image.src} width={image.w} height={image.h} style={{ width: image.w, height: image.h, borderRadius: 999, border: '10px solid rgba(255,255,255,0.3)', boxShadow: '0 20px 60px rgba(0,0,0,0.6)' }} alt="" />
                        ) : image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={image.src} width={image.w} height={image.h} style={{ width: image.w, height: image.h, borderRadius: radius, boxShadow: '0 20px 60px rgba(0,0,0,0.6)' }} alt="" />
                        ) : null}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, height: PANEL_H, justifyContent: card.club ? 'space-between' : 'center' }}>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                            {card.date?.day ? (
                                // Com data: QUI 10 DEZ 17H grande (o dia em negrito) e o que é o link (LISTA VIP, BDAY)
                                <div style={{ display: 'flex', flexDirection: 'column' }}>
                                    <DateLine date={card.date} size={64} />
                                    {headline && <div style={{ display: 'flex', fontSize: Math.min(headlineSize, 56), fontWeight: 800, lineHeight: 1, color: RED, letterSpacing: 2, marginTop: 14 }}>{headline}</div>}
                                    <div style={{ display: 'flex', height: 3, width: 96, background: 'rgba(255,255,255,0.35)', marginTop: 18, marginBottom: 18 }} />
                                </div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column' }}>
                                    {card.kicker && <div style={{ display: 'flex', fontSize: 30, fontWeight: 800, letterSpacing: 6, color: '#d4d4d8' }}>{card.kicker.toUpperCase()}</div>}
                                    {headline && <div style={{ display: 'flex', fontSize: headlineSize, fontWeight: 800, lineHeight: 1, color: RED, letterSpacing: 2, marginTop: 4 }}>{headline}</div>}
                                    {(card.kicker || card.headline) && <div style={{ display: 'flex', height: 3, width: 96, background: 'rgba(255,255,255,0.35)', marginTop: 24, marginBottom: 24 }} />}
                                </div>
                            )}
                            <div style={{ display: 'flex', fontSize: card.date?.day ? Math.min(titleSize, 60) : titleSize, fontWeight: 800, lineHeight: 1.02, letterSpacing: -1 }}>{title}</div>
                            {card.subtitle && <div style={{ display: 'flex', fontSize: 28, fontWeight: 800, color: '#e4e4e7', letterSpacing: 3, marginTop: 12 }}>{card.subtitle.toUpperCase()}</div>}
                            {!!card.rows?.length && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 24 }}>
                                    {card.rows.map((r, i) => (
                                        <div key={i} style={{ display: 'flex', alignItems: 'baseline', gap: 16, fontSize: 26, fontWeight: 800, letterSpacing: 2 }}>
                                            <div style={{ display: 'flex', width: 200, flexShrink: 0 }}><DateLine date={r.date} size={26} /></div>
                                            <div style={{ display: 'flex', color: '#f4f4f5', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: 360 }}>{r.right.toUpperCase()}</div>
                                        </div>
                                    ))}
                                </div>
                            )}
                            {!!card.badges?.length && (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 20 }}>
                                    {card.badges.map(b => (
                                        <div key={b.text} style={{ display: 'flex', background: b.strong ? RED : 'rgba(255,255,255,0.14)', borderRadius: 999, padding: '10px 22px', fontSize: 22, fontWeight: 800, letterSpacing: 2 }}>{b.text.toUpperCase()}</div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {card.club && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
                                {logo && (
                                    // Aro branco transparente: o logo não se mistura com o fundo escuro
                                    <div style={{ display: 'flex', padding: 4, borderRadius: 999, background: 'rgba(255,255,255,0.3)', boxShadow: '0 8px 24px rgba(0,0,0,0.5)' }}>
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img src={logo} width={92} height={92} style={{ width: 92, height: 92, borderRadius: 999 }} alt="" />
                                    </div>
                                )}
                                <div style={{ display: 'flex', flexDirection: 'column' }}>
                                    <div style={{ display: 'flex', fontSize: 42, fontWeight: 800, letterSpacing: 2, lineHeight: 1 }}>{card.club.name.toUpperCase()}</div>
                                    {card.club.location && <div style={{ display: 'flex', fontSize: 28, fontWeight: 500, color: '#d4d4d8', letterSpacing: 3, marginTop: 8 }}>{card.club.location.toUpperCase()}</div>}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        ),
        {
            width: W, height: H,
            fonts: [
                ...(bold ? [{ name: 'Inter', data: bold, weight: 800 as const, style: 'normal' as const }] : []),
                ...(medium ? [{ name: 'Inter', data: medium, weight: 500 as const, style: 'normal' as const }] : []),
            ],
        },
    ).arrayBuffer();

    return sharp(Buffer.from(png)).jpeg({ quality: 84 }).toBuffer();
}

export const jpegResponse = (jpg: Buffer, maxAge = 86400) => new Response(new Uint8Array(jpg), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': `public, max-age=${maxAge}, stale-while-revalidate=604800` },
});

/** "joao-silva" → "JOAO SILVA" (o código do link do promoter vem do nome dele). */
export function promoterNameFromCode(code: string): string {
    return code.replace(/-+/g, ' ').trim().toUpperCase();
}
