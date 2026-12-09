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
 * - "maskable" (Android com ícone redondo/gota): tudo dentro da área segura (círculo de 80%).
 */
export async function renderAppIcon(logo: Buffer | null, size: number, purpose: 'any' | 'maskable' | 'apple'): Promise<Buffer> {
    if (!logo) return onBackground(size, size);
    try {
        const { square, transparent } = await logoShape(logo);
        if (purpose === 'maskable') {
            // A foto de perfil aparece em bolinha no site: o círculo dela cabe na área segura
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
