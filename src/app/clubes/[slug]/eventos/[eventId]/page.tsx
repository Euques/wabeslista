
import { redirect } from 'next/navigation';

export default async function LegacyEventRedirect({ params }: { params: Promise<{ slug: string, eventId: string }> }) {
    const { slug, eventId } = await params;
    redirect(`/${slug}/eventos/${eventId}`);
}
