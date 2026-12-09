import type { Metadata } from 'next';
import { clubProfileMetadata } from '@/lib/og';

/** TV da casa: nome do clube na aba e ícone do clube; fora dos buscadores. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params;
    const meta = await clubProfileMetadata(slug);
    return { ...meta, title: `TV · ${typeof meta.title === 'string' ? meta.title : 'Clube'}`, robots: { index: false, follow: false } };
}

export default function TvLayout({ children }: { children: React.ReactNode }) {
    return children;
}
