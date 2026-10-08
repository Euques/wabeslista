
import { redirect } from 'next/navigation';

export default async function LegacyEventSlugRedirect({ params }: { params: Promise<{ slug: string, eventId: string, eventSlug: string }> }) {
    const { slug, eventId, eventSlug } = await params;
    redirect(`/${slug}/eventos/${eventId}/${eventSlug}`);
}
