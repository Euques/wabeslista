import { collection, query, where, limit, getDocs, Timestamp } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import type { NightclubProfile } from '@/types';
import { Header } from '@/components/header';
import { ClubFooter } from '@/components/club/club-footer';
import { headers } from 'next/headers';
import { ClubEventsClient } from './club-events-client';
import type { Metadata } from 'next';
import { clubAgendaMetadata } from '@/lib/og';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return clubAgendaMetadata(slug);
}

const getFirestoreInstance = () => {
    if (!getApps().length) initializeApp(firebaseConfig);
    return getFirestore();
}

/**
 * Serializa Timestamps do Firestore para strings ISO para permitir a passagem de objetos
 * de Server Components para Client Components no Next.js.
 */
const serializeFirestoreTimestamps = (data: any): any => {
    if (!data) return data;
    if (Array.isArray(data)) return data.map(serializeFirestoreTimestamps);
    if (typeof data === 'object' && data !== null) {
        if (data instanceof Timestamp) return data.toDate().toISOString();
        const newData: { [key: string]: any } = {};
        for (const key in data) {
            if (Object.prototype.hasOwnProperty.call(data, key)) {
                newData[key] = serializeFirestoreTimestamps(data[key]);
            }
        }
        return newData;
    }
    return data;
};

async function getClubProfile(identifier: string): Promise<NightclubProfile | null> {
  const firestore = getFirestoreInstance();
  try {
    const slugQuery = query(collection(firestore, 'nightclubProfiles'), where('slug', '==', identifier), limit(1));
    const domainQuery = query(collection(firestore, 'nightclubProfiles'), where('customDomain', '==', identifier), limit(1));
    
    const [slugSnapshot, domainSnapshot] = await Promise.all([
      getDocs(slugQuery),
      getDocs(domainQuery)
    ]);

    let clubDoc = null;
    if (!slugSnapshot.empty) {
      clubDoc = slugSnapshot.docs[0];
    } else if (!domainSnapshot.empty) {
      clubDoc = domainSnapshot.docs[0];
    }

    if (!clubDoc) return null;

    const data = { id: clubDoc.id, ...clubDoc.data() };
    return serializeFirestoreTimestamps(data) as NightclubProfile;
  } catch (error) {
    console.error("Error fetching club profile for events page:", error);
    return null;
  }
}

export default async function ClubEventsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const club = await getClubProfile(slug);
  const head = await headers();
  // Captura o hostname real para passar ao componente de eventos e garantir links White-label
  const hostname = head.get('x-forwarded-host')?.split(':')[0] || head.get('host')?.split(':')[0] || '';

  if (!club) return <div className="p-8 text-center text-white">Clube não encontrado</div>;

  return (
    <div className="flex flex-col min-h-screen bg-black">
      <Header 
        title={club.name.toUpperCase()} titleImage={club.headerLogoUrl} 
        clubSlug={club.slug} 
        clubCustomDomain={club.customDomain} 
      />
      <main className="flex-1 container mx-auto p-4 lg:p-8">
        <ClubEventsClient 
            club={club} 
            hostname={hostname} 
        />
      </main>
      <ClubFooter club={club} />
    </div>
  );
}
