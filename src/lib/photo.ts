/**
 * Fluxo único das fotos enviadas no site: a pessoa ajusta o enquadramento e o sistema
 * guarda num tamanho padrão, em formato leve (WebP; JPEG onde o navegador não gera WebP).
 * O dono do clube (ou o aniversariante) não precisa se preocupar com tamanho nem formato.
 */

export type PhotoPreset = 'logo' | 'cover' | 'flyer' | 'product' | 'birthday' | 'list';

export const PHOTO_PRESETS: Record<PhotoPreset, {
    /** Proporção do recorte (largura/altura); sem valor = sem recorte (ex.: flyer). */
    aspect?: number;
    /** Recorte mostrado em círculo (a foto aparece em bolinha no site). */
    circular?: boolean;
    /** Maior lado da imagem final, em px. */
    maxSide: number;
    /** Tamanho máximo do arquivo (fotos guardadas dentro do documento). */
    maxBytes?: number;
    title: string;
}> = {
    logo: { aspect: 1, circular: true, maxSide: 1024, title: 'Ajuste o logo' },
    cover: { aspect: 2, maxSide: 1920, title: 'Ajuste a capa' },
    flyer: { maxSide: 1600, title: 'Flyer' },
    product: { aspect: 1, maxSide: 800, maxBytes: 190_000, title: 'Ajuste a foto do item' },
    birthday: { aspect: 1, circular: true, maxSide: 480, maxBytes: 190_000, title: 'Ajuste sua foto' },
    list: { aspect: 1, circular: true, maxSide: 480, maxBytes: 190_000, title: 'Ajuste a foto' },
};

/** Área recortada em porcentagem da imagem original (0–100). */
export type PercentArea = { x: number; y: number; width: number; height: number };

export function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
        img.src = src;
    });
}

export function fileToDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
        reader.readAsDataURL(file);
    });
}

/**
 * Recorta (opcional), reduz para o tamanho padrão e comprime.
 * Quando há limite de bytes, baixa a qualidade (e, se precisar, o tamanho) até caber.
 */
export async function renderPhoto(src: string, preset: PhotoPreset, area?: PercentArea | null): Promise<string> {
    const { maxSide, maxBytes } = PHOTO_PRESETS[preset];
    const img = await loadImage(src);
    const sx = area ? (area.x / 100) * img.naturalWidth : 0;
    const sy = area ? (area.y / 100) * img.naturalHeight : 0;
    const sw = area ? (area.width / 100) * img.naturalWidth : img.naturalWidth;
    const sh = area ? (area.height / 100) * img.naturalHeight : img.naturalHeight;

    for (const shrink of [1, 0.8, 0.6]) {
        const scale = Math.min(1, (maxSide * shrink) / Math.max(sw, sh));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(sw * scale));
        canvas.height = Math.max(1, Math.round(sh * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Não foi possível processar a imagem.');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
        for (const quality of maxBytes ? [0.85, 0.72, 0.6, 0.5] : [0.88]) {
            let data = canvas.toDataURL('image/webp', quality);
            if (!data.startsWith('data:image/webp')) data = canvas.toDataURL('image/jpeg', quality);
            if (!maxBytes || data.length <= maxBytes) return data;
        }
    }
    throw new Error('A foto ficou grande demais. Tente outra.');
}
