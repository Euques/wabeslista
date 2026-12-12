import type { Metadata } from 'next';
import { guestTicketMetadata } from '@/lib/og';

/** Prévia do link do ingresso (Open Graph): nome da pessoa, festa e casa. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string; eventId: string; listId: string; guestId: string }> }): Promise<Metadata> {
    const p = await params;
    return guestTicketMetadata(p.slug, p.eventId, p.listId, p.guestId);
}

export default function Layout({ children }: { children: React.ReactNode }) {
    return children;
}
