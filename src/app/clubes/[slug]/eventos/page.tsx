import { collection, query, where, limit, getDocs, Timestamp } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import type { NightclubProfile } from '@/types';
import { Header } from '@/components/header';
import { ClubFooter } from '@/components/club/club-footer';
import { headers } from 'next/headers';
import { ClubEventsClient } from './club-events-client';

const getFirestoreInstance = () => {
    if (!getApps().length) initializeApp(firebaseConfig);
    return getFirestore();
}

async function getClubProfile(identifier: string): Promise<NightclubProfile | null> {
  const firestore = getFirestoreInstance();
  try {
    const slugQuery = query(collection(firestore, 'nightclubProfiles'), where('slug', '==', identifier), limit(1));
    const domainQuery = query(collection(firestore, 'nightclubProfiles'), where('customDomain', '==', identifier), limit(1));
    const [slugSnap, domainSnap] = await Promise.all([getDocs(slugQuery), getDocs(domainQuery)]);
    const snap = !slugSnap.empty ? slugSnap : domainSnap;
    if (snap.empty) return null;
    return { id: snap.docs[0].id, ...snap.docs[0].data() } as NightclubProfile;
  } catch (error) {
    return null;
  }
}

export default async function ClubEventsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const club = await getClubProfile(slug);
  const head = await headers();
  const hostname = head.get('x-forwarded-host')?.split(':')[0] || head.get('host')?.split(':')[0] || '';

  if (!club) return <div className="p-8 text-center text-white">Clube não encontrado</div>;

  return (
    <div className="flex flex-col min-h-screen bg-black">
      <Header 
        title={club.name.toUpperCase()} 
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
