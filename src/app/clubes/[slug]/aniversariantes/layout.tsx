import type { Metadata } from 'next';
import { birthdaysListMetadata } from '@/lib/og';

/** Prévia do link (Open Graph) com os dados desta página. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const p = await params;
    return birthdaysListMetadata(p.slug);
}

export default function Layout({ children }: { children: React.ReactNode }) {
    return children;
}
