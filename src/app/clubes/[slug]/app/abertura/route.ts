import { ogClub } from '@/lib/og';
import { IOS_SPLASH_SIZES } from '@/lib/club-app';
import { loadClubLogo, renderSplash } from '@/lib/club-app-images';

/** Tela de abertura do app no iPhone/iPad ("/obar/app/abertura?w=1290&h=2796"): logo no centro. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const url = new URL(req.url);
    const w = Number(url.searchParams.get('w'));
    const h = Number(url.searchParams.get('h'));
    // Só os tamanhos dos aparelhos conhecidos (evita gerar imagens gigantes)
    if (!IOS_SPLASH_SIZES.some(s => s.w * s.scale === w && s.h * s.scale === h)) {
        return new Response('Not found', { status: 404 });
    }
    const club = await ogClub(slug);
    if (!club) return new Response('Not found', { status: 404 });

    const png = await renderSplash(await loadClubLogo(club), w, h);
    return new Response(new Uint8Array(png), {
        headers: {
            'Content-Type': 'image/png',
            'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
        },
    });
}
