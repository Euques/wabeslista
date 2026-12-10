import { ogClub, ogDateCard, ogDateParts, ogEvent, ogList } from '@/lib/og';
import { loadClubLogo, loadImageBuffer } from '@/lib/club-app-images';
import { jpegResponse, promoterNameFromCode, renderOgCard, type OgBadge } from '@/lib/og-card';
import { PROMOTER_CODE_RE } from '@/lib/promoter';

/**
 * Prévia de link da festa (1200×630), no estilo da TV. Com ?l=<lista>: prévia da lista
 * (o nome da lista em destaque). Com ?p=<código>: convite do promoter.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string; eventId: string }> }) {
    const { slug, eventId } = await params;
    const search = new URL(req.url).searchParams;
    const club = await ogClub(slug);
    if (!club) return new Response('Not found', { status: 404 });
    const event = await ogEvent(club.id, eventId);
    if (!event) return new Response('Not found', { status: 404 });

    const listId = search.get('l');
    const promoter = (search.get('p') || '').toLowerCase();
    const [flyer, logo, cover, list] = await Promise.all([
        loadImageBuffer(event.flyerUrl),
        loadClubLogo(club),
        loadImageBuffer(club.coverPhotoUrl),
        listId ? ogList(club.id, eventId, listId) : Promise.resolve(null),
    ]);

    const { weekday } = ogDateParts(event.date);
    const badges: OgBadge[] = list
        ? [{ text: 'Coloque seu nome na lista', strong: true }]
        : [
            ...(event.vipListEnabled ? [{ text: 'Lista VIP aberta', strong: true }] : []),
            ...(event.birthdaysEnabled !== false ? [{ text: 'Aniversários' }] : []),
        ];
    if (PROMOTER_CODE_RE.test(promoter)) badges.unshift({ text: `Convite de ${promoterNameFromCode(promoter)}`, strong: true });

    const jpg = await renderOgCard({
        image: flyer || logo,
        imageMode: flyer ? 'inside' : 'circle',
        background: cover || flyer || logo, // capa da casa: o mesmo tom em todos os links
        // Lista: "LISTA VIP" em destaque (como o "BDAY" do aniversariante); festa: o dia da semana
        kicker: list ? 'Lista aberta' : 'Na agenda',
        headline: list ? list.title : weekday,
        title: event.title,
        date: ogDateCard(event.date),
        badges,
        club: { logo, name: club.name, location: club.location },
    });
    return jpegResponse(jpg);
}
