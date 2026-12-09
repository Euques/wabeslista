import { ogClub } from '@/lib/og';
import { loadClubLogo, renderAppIcon } from '@/lib/club-app-images';

const KINDS = {
    '192': { size: 192, purpose: 'any' },
    '512': { size: 512, purpose: 'any' },
    maskable: { size: 512, purpose: 'maskable' },
    apple: { size: 180, purpose: 'apple' },
} as const;

/** Ícones do app do clube, gerados do logo: "/obar/app/icone/512", ".../maskable", ".../apple". */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string; tipo: string }> }) {
    const { slug, tipo } = await params;
    const kind = KINDS[tipo as keyof typeof KINDS];
    if (!kind) return new Response('Not found', { status: 404 });
    const club = await ogClub(slug);
    if (!club) return new Response('Not found', { status: 404 });

    const png = await renderAppIcon(await loadClubLogo(club), kind.size, kind.purpose);
    return new Response(new Uint8Array(png), {
        headers: {
            'Content-Type': 'image/png',
            // O endereço muda (?v=) quando o logo muda
            'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
        },
    });
}
