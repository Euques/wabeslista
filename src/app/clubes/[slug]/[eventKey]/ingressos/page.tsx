import { notFound } from 'next/navigation';
import { BuyTicketView } from '@/components/club/buy-ticket-view';
import { findClub, findEventIdByKey } from '@/lib/event-key';
import { parseEventKey } from '@/lib/utils';

/** Compra do ingresso: "/<casa>/entre-amigos-16-12/ingressos". */
export default async function BuyTicketPage({ params }: { params: Promise<{ slug: string; eventKey: string }> }) {
    const { slug, eventKey } = await params;
    const slugOrDomain = decodeURIComponent(slug);
    if (!parseEventKey(eventKey)) notFound();
    const club = await findClub(slugOrDomain);
    const eventId = club ? await findEventIdByKey(club.id, eventKey) : null;
    if (!eventId) notFound();
    return <BuyTicketView slug={slugOrDomain} eventId={eventId} />;
}
