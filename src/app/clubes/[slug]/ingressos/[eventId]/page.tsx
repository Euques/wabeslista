import { headers } from 'next/headers';
import { permanentRedirect } from 'next/navigation';
import { eventPathById } from '@/lib/event-key';
import { isPlatformDomain } from '@/lib/utils';
import { BuyTicketView } from '@/components/club/buy-ticket-view';

/** Compra pelo endereço antigo ("/<casa>/ingressos/<id>"): leva a "/<casa>/<festa>/ingressos". */
export default async function OldBuyLink({ params }: { params: Promise<{ slug: string; eventId: string }> }) {
    const { slug, eventId } = await params;
    const head = await headers();
    const host = (head.get('x-forwarded-host') ?? head.get('host') ?? '').split(',')[0].split(':')[0];
    const path = await eventPathById(decodeURIComponent(slug), eventId, isPlatformDomain(host));
    if (path) permanentRedirect(`${path}/ingressos`);
    return <BuyTicketView slug={decodeURIComponent(slug)} eventId={eventId} />;
}
