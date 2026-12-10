import { ogClub, ogDateParts, ogUpcomingEvents } from '@/lib/og';
import { loadClubLogo, loadImageBuffer } from '@/lib/club-app-images';
import { jpegResponse, promoterNameFromCode, renderOgCard } from '@/lib/og-card';
import { PROMOTER_CODE_RE } from '@/lib/promoter';

/**
 * Prévia de link do perfil da casa (1200×630), no estilo da TV: logo em bolinha sobre a capa
 * desfocada; nome, cidade e as próximas festas. Com ?p=<código>: convite do promoter.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const club = await ogClub(slug);
    if (!club) return new Response('Not found', { status: 404 });
    const promoter = (new URL(req.url).searchParams.get('p') || '').toLowerCase();

    const [logo, cover, next] = await Promise.all([loadClubLogo(club), loadImageBuffer(club.coverPhotoUrl), ogUpcomingEvents(club.id, 3)]);
    const rows = next.map(ev => {
        const { weekday, day, month } = ogDateParts(ev.date);
        return { left: `${weekday.slice(0, 3)} ${day} ${month}`, right: ev.title };
    });
    const hasVip = next.some(ev => ev.vipListEnabled);

    const jpg = await renderOgCard({
        image: logo,
        imageMode: 'circle',
        background: cover || logo,
        kicker: club.location || 'Agenda',
        title: club.name,
        subtitle: rows.length ? 'Próximas festas' : 'Agenda, listas e aniversários',
        rows,
        badges: [
            ...(PROMOTER_CODE_RE.test(promoter) ? [{ text: `Convite de ${promoterNameFromCode(promoter)}`, strong: true }] : []),
            ...(hasVip ? [{ text: 'Lista VIP', strong: !PROMOTER_CODE_RE.test(promoter) }] : []),
            ...(PROMOTER_CODE_RE.test(promoter) ? [] : [{ text: 'Aniversários' }]),
        ],
    });
    return jpegResponse(jpg);
}
