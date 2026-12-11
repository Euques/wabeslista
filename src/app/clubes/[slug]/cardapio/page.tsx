import { collection, query, where, limit, getDocs, Timestamp, getFirestore } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { headers } from 'next/headers';
import type { Metadata } from 'next';
import { firebaseConfig } from '@/firebase/config';
import type { NightclubProfile } from '@/types';
import { Header } from '@/components/header';
import { ClubFooter } from '@/components/club/club-footer';
import { ClubMenuClient } from './club-menu-client';
import { clubMenuMetadata } from '@/lib/og';

const getFirestoreInstance = () => {
    if (!getApps().length) initializeApp(firebaseConfig);
    return getFirestore();
};

/** Timestamps -> ISO (para passar do servidor para o cliente). */
const serialize = (data: any): any => {
    if (!data) return data;
    if (Array.isArray(data)) return data.map(serialize);
    if (data instanceof Timestamp) return data.toDate().toISOString();
    if (typeof data === 'object') {
        const out: Record<string, any> = {};
        for (const key of Object.keys(data)) out[key] = serialize(data[key]);
        return out;
    }
    return data;
};

/** Clube pelo slug ou pelo domínio próprio. */
async function getClubProfile(identifier: string): Promise<NightclubProfile | null> {
    const firestore = getFirestoreInstance();
    try {
        const [bySlug, byDomain] = await Promise.all([
            getDocs(query(collection(firestore, 'nightclubProfiles'), where('slug', '==', identifier), limit(1))),
            getDocs(query(collection(firestore, 'nightclubProfiles'), where('customDomain', '==', identifier), limit(1))),
        ]);
        const clubDoc = !bySlug.empty ? bySlug.docs[0] : !byDomain.empty ? byDomain.docs[0] : null;
        if (!clubDoc) return null;
        return serialize({ id: clubDoc.id, ...clubDoc.data() }) as NightclubProfile;
    } catch (error) {
        console.error('Erro ao carregar o clube para o cardápio:', error);
        return null;
    }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params;
    return clubMenuMetadata(slug);
}

export default async function ClubMenuPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const club = await getClubProfile(slug);
    const head = await headers();
    const hostname = head.get('x-forwarded-host')?.split(':')[0] || head.get('host')?.split(':')[0] || '';

    if (!club) return <div className="p-8 text-center text-white">Clube não encontrado</div>;

    return (
        <div className="flex min-h-screen flex-col bg-black">
            <Header title={club.name.toUpperCase()} titleImage={club.headerLogoUrl} clubSlug={club.slug} clubCustomDomain={club.customDomain} />
            <main className="container mx-auto flex-1 p-4 lg:p-8">
                {club.menuHidden ? (
                    // Dono escondeu o cardápio para fazer ajustes
                    <div className="mx-auto max-w-md py-20 text-center">
                        <p className="text-lg uppercase tracking-[0.08em] text-white">Cardápio em atualização</p>
                        <p className="mt-2 text-sm text-zinc-400">Volte daqui a pouco para ver as novidades.</p>
                    </div>
                ) : (
                    <ClubMenuClient club={club} hostname={hostname} />
                )}
            </main>
            <ClubFooter club={club} />
        </div>
    );
}
