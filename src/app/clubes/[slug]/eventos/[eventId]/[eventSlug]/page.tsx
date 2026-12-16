import { headers } from 'next/headers';
import { permanentRedirect, redirect } from 'next/navigation';
import { eventPathById } from '@/lib/event-key';
import { isPlatformDomain } from '@/lib/utils';

/** Endereço antigo da festa ("/<casa>/eventos/<id>/<nome>"): leva ao novo ("/<casa>/entre-amigos-16-12"). */
export default async function OldEventLink({ params }: { params: Promise<{ slug: string; eventId: string }> }) {
    const { slug, eventId } = await params;
    const head = await headers();
    const host = (head.get('x-forwarded-host') ?? head.get('host') ?? '').split(',')[0].split(':')[0];
    const platform = isPlatformDomain(host);
    const path = await eventPathById(decodeURIComponent(slug), eventId, platform);
    if (path) permanentRedirect(path);
    redirect(platform ? `/${decodeURIComponent(slug)}` : '/');
}
