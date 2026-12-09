import sharp from 'sharp';
import type { NightclubProfile } from '@/types';

/**
 * Imagens do app de cada clube, geradas a partir do logo (foto de perfil):
 * ícones do Android/iPhone e telas de abertura do iPhone. O clube não precisa enviar nada.
 */

const BACKGROUND = { r: 0, g: 0, b: 0, alpha: 1 };

/** Logo do clube em bytes (URL, data URL ou avatar padrão com as cores do slug). */
export async function loadClubLogo(club: Pick<NightclubProfile, 'profilePictureUrl' | 'slug' | 'name'>): Promise<Buffer | null> {
    const url = club.profilePictureUrl || '';
    try {
        if (url.startsWith('data:')) return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
        const src = /^https?:\/\//.test(url) ? url : `https://avatar.vercel.sh/${encodeURIComponent(club.slug || club.name)}.png`;
        const res = await fetch(src, { next: { revalidate: 3600 } });
        if (!res.ok) return null;
        return Buffer.from(await res.arrayBuffer());
    } catch {
        return null;
    }
}

const circleMask = (size: number) =>
    Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`);

/** O logo ocupa um quadrado (foto de perfil comum) ou é retangular (logo com texto)? */
async function logoShape(logo: Buffer) {
    const meta = await sharp(logo).metadata();
    const ratio = (meta.width || 1) / (meta.height || 1);
    return { square: ratio > 0.85 && ratio < 1.18, transparent: !!meta.hasAlpha };
}

/** Logo redimensionado para caber em `box` px, sem cortar, sobre fundo preto se for transparente. */
async function fitted(logo: Buffer, box: number, cover: boolean, circle = false): Promise<Buffer> {
    let img = sharp(logo).resize(box, box, { fit: cover ? 'cover' : 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } });
    if (circle) {
        img = sharp(await img.png().toBuffer()).composite([{ input: circleMask(box), blend: 'dest-in' }]);
    }
    return img.png().toBuffer();
}

/** Fundo preto do tamanho pedido com a imagem no centro. */
async function onBackground(width: number, height: number, inner?: Buffer): Promise<Buffer> {
    const base = sharp({ create: { width, height, channels: 4, background: BACKGROUND } });
    return (inner ? base.composite([{ input: inner, gravity: 'center' }]) : base).flatten({ background: BACKGROUND }).png().toBuffer();
}

/**
 * Ícone do app.
 * - "any" (Android/navegador) e "apple" (iPhone, sem transparência): foto quadrada ocupa tudo
 *   (o sistema arredonda os cantos); logo retangular fica centralizado com margem.
 * - "maskable" (Android com ícone redondo/gota): foto quadrada ocupa tudo (o Android recorta no
 *   formato do aparelho, sem sobrar borda preta); logo transparente fica na área segura (80%).
 */
export async function renderAppIcon(logo: Buffer | null, size: number, purpose: 'any' | 'maskable' | 'apple'): Promise<Buffer> {
    if (!logo) return onBackground(size, size);
    try {
        const { square, transparent } = await logoShape(logo);
        if (purpose === 'maskable') {
            // Foto quadrada (fundo cheio): ocupa o ícone inteiro, como no iPhone
            if (square && !transparent) return onBackground(size, size, await fitted(logo, size, true));
            const box = Math.round(size * (square ? 0.8 : 0.56));
            return onBackground(size, size, await fitted(logo, box, square, square));
        }
        if (square && !transparent) return onBackground(size, size, await fitted(logo, size, true));
        return onBackground(size, size, await fitted(logo, Math.round(size * (square ? 0.86 : 0.8)), false));
    } catch {
        return onBackground(size, size);
    }
}

/** Tela de abertura do iPhone/iPad: fundo preto com o logo em bolinha no centro. */
export async function renderSplash(logo: Buffer | null, width: number, height: number): Promise<Buffer> {
    if (!logo) return onBackground(width, height);
    try {
        const { square } = await logoShape(logo);
        const box = Math.round(Math.min(width, height) * (square ? 0.4 : 0.5));
        return onBackground(width, height, await fitted(logo, box, square, square));
    } catch {
        return onBackground(width, height);
    }
}

/** Baixa uma imagem (URL http(s) ou data URL). */
export async function loadImageBuffer(url?: string | null): Promise<Buffer | null> {
    if (!url) return null;
    try {
        if (url.startsWith('data:')) return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
        if (!/^https?:\/\//.test(url)) return null;
        const res = await fetch(url, { next: { revalidate: 3600 } });
        return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
    } catch {
        return null;
    }
}

const roundedMask = (w: number, h: number, r: number) =>
    Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${r}" ry="${r}" fill="#fff"/></svg>`);

/**
 * Prévia de link (1200×630) para WhatsApp, Instagram e Facebook: a imagem inteira no centro,
 * sem cortar (flyer com cantos arredondados, logo em bolinha), sobre ela mesma desfocada e
 * escurecida nas laterais. Assim um flyer em pé não sai cortado na prévia larga.
 */
export async function renderShareImage(foreground: Buffer | null, background: Buffer | null, round = false): Promise<Buffer> {
    const W = 1200, H = 630;
    const layers: sharp.OverlayOptions[] = [];
    const bgSource = background || foreground;
    let base = sharp({ create: { width: W, height: H, channels: 4, background: BACKGROUND } });
    try {
        if (bgSource) {
            const bg = await sharp(bgSource).resize(W, H, { fit: 'cover' }).blur(28).modulate({ brightness: 0.45 }).png().toBuffer();
            layers.push({ input: bg, left: 0, top: 0 });
        }
        if (foreground) {
            if (round) {
                const side = 470;
                layers.push({ input: await fitted(foreground, side, true, true), gravity: 'center' });
            } else {
                // Cabe em 1100×566 sem cortar, com cantos arredondados
                const fg = sharp(foreground).resize(1100, 566, { fit: 'inside' });
                const { data, info } = await fg.png().toBuffer({ resolveWithObject: true });
                const rounded = await sharp(data).composite([{ input: roundedMask(info.width, info.height, 28), blend: 'dest-in' }]).png().toBuffer();
                layers.push({ input: rounded, gravity: 'center' });
            }
        }
        base = sharp(await base.composite(layers).png().toBuffer());
    } catch {
        // imagem ilegível: fica só o fundo preto
    }
    return base.flatten({ background: BACKGROUND }).jpeg({ quality: 86 }).toBuffer();
}
