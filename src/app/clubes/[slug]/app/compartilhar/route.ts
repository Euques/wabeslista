import { ogClub } from '@/lib/og';
import { loadClubLogo, loadImageBuffer, renderShareImage } from '@/lib/club-app-images';

/** Prévia de link do clube (1200×630): logo em bolinha sobre a capa desfocada. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const club = await ogClub(slug);
    if (!club) return new Response('Not found', { status: 404 });

    const [logo, cover] = await Promise.all([loadClubLogo(club), loadImageBuffer(club.coverPhotoUrl)]);
    const jpg = await renderShareImage(logo, cover, true);
    return new Response(new Uint8Array(jpg), {
        headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800' },
    });
}
