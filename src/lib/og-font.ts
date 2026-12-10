/**
 * Fonte em negrito para as imagens de prévia (o gerador só traz a fonte normal).
 * Vem do Google Fonts e fica guardada na memória do servidor; se não vier, usa a fonte padrão.
 */
const cache = new Map<number, Promise<ArrayBuffer | null>>();

export function loadOgFont(weight = 800): Promise<ArrayBuffer | null> {
    if (!cache.has(weight)) {
        cache.set(weight, (async () => {
            try {
                const css = await fetch(`https://fonts.googleapis.com/css2?family=Inter:wght@${weight}&display=swap`, { next: { revalidate: 86400 } }).then(r => r.text());
                const url = css.match(/src:\s*url\(([^)]+)\)\s*format\('(?:truetype|opentype)'\)/)?.[1];
                if (!url) return null;
                const res = await fetch(url, { next: { revalidate: 86400 } });
                return res.ok ? await res.arrayBuffer() : null;
            } catch {
                return null;
            }
        })());
    }
    const p = cache.get(weight)!;
    p.then(f => { if (!f) cache.delete(weight); });
    return p;
}
