import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EventPageView } from '@/components/club/event-page-view';
import { findClub, findEventIdByKey } from '@/lib/event-key';
import { eventMetadata } from '@/lib/og';
import { parseEventKey } from '@/lib/utils';

/** Página da festa no endereço curto: "/<casa>/entre-amigos-16-12" (ou "/entre-amigos-16-12" no domínio próprio). */

type Params = Promise<{ slug: string; eventKey: string }>;

async function resolve(params: Params) {
    const { slug, eventKey } = await params;
    const slugOrDomain = decodeURIComponent(slug);
    if (!parseEventKey(eventKey)) return null;
    const club = await findClub(slugOrDomain);
    const eventId = club ? await findEventIdByKey(club.id, eventKey) : null;
    return eventId ? { slug: slugOrDomain, eventId } : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
    const found = await resolve(params);
    return found ? eventMetadata(found.slug, found.eventId) : {};
}

export default async function EventByKeyPage({ params }: { params: Params }) {
    const found = await resolve(params);
    if (!found) notFound();
    return <EventPageView slug={found.slug} eventId={found.eventId} />;
}
