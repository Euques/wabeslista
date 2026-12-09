import { ogClub, ogEvent } from '@/lib/og';
import { loadClubLogo, loadImageBuffer, renderShareImage } from '@/lib/club-app-images';

/** Prévia de link da festa (1200×630): flyer inteiro no centro, sobre ele mesmo desfocado. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string; eventId: string }> }) {
    const { slug, eventId } = await params;
    const club = await ogClub(slug);
    if (!club) return new Response('Not found', { status: 404 });
    const event = await ogEvent(club.id, eventId);
    if (!event) return new Response('Not found', { status: 404 });

    const flyer = await loadImageBuffer(event.flyerUrl);
    const jpg = flyer
        ? await renderShareImage(flyer, null)
        : await renderShareImage(await loadClubLogo(club), await loadImageBuffer(club.coverPhotoUrl), true);
    return new Response(new Uint8Array(jpg), {
        headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800' },
    });
}
