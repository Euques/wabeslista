import type { Metadata } from 'next';
import { guestListMetadata } from '@/lib/og';

/** Prévia do link (Open Graph) com os dados desta página. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string; eventId: string; listId: string }> }): Promise<Metadata> {
    const p = await params;
    return guestListMetadata(p.slug, p.eventId, p.listId);
}

export default function Layout({ children }: { children: React.ReactNode }) {
    return children;
}
