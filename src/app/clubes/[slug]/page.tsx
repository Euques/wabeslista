import { collection, query, where, limit, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import type { NightclubProfile, Event } from '@/types';
import { Header } from '@/components/header';
import { ClubFooter } from '@/components/club/club-footer';
import { Footer } from '@/components/footer';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { MapPin, ShieldCheck, AlertCircle } from 'lucide-react';
import { AboutSection } from '@/components/club/about-section';
import { EventSection } from '@/components/club/event-section';
import { LinkSection } from '@/components/club/link-section';
import { Card, CardContent } from '@/components/ui/card';
import { ManagedImage } from '@/components/managed-image';
import type { Metadata } from 'next';
import { getSafeDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { headers } from 'next/headers';

const getFirestoreInstance = () => {
    if (!getApps().length) initializeApp(firebaseConfig);
    return getFirestore();
}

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
  if (!identifier) return null;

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
    console.error("Error fetching club profile:", error);
    return null;
  }
}

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const { slug } = await params;
  const clubProfile = await getClubProfile(slug);

  if (!clubProfile) {
    return { title: 'Perfil não encontrado | Club' }
  }

  const profileImage = clubProfile.profilePictureUrl || 'https://club.wabes.com.br/tumb.jpg';
  return {
    title: `${clubProfile.name} | Club`,
    description: clubProfile.bio || `Confira o perfil e a agenda de ${clubProfile.name}.`,
    openGraph: {
      images: [{ url: profileImage }],
    },
  }
}

async function getClubEvents(clubId: string): Promise<Event[]> {
    const firestore = getFirestoreInstance();
    if (!clubId) return [];
    
    try {
        const eventsQuery = query(collection(firestore, `nightclubProfiles/${clubId}/agenda`), orderBy('date', 'asc'));
        const snapshot = await getDocs(eventsQuery);
        const now = new Date();

        const allEvents = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
        } as Event));

        const futureEvents = allEvents.filter(event => {
            const eventDate = getSafeDate(event.date);
            if (!eventDate) return false;
            const eventEndTime = new Date(eventDate.getTime() + 6 * 60 * 60 * 1000);
            return eventEndTime >= now;
        });

        return serializeFirestoreTimestamps(futureEvents) as Event[];
    } catch (error) {
        return [];
    }
}

export default async function ClubProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const clubProfile = await getClubProfile(slug);
  const head = await headers();
  // Captura o hostname real para garantir URLs consistentes no White-label
  const hostname = head.get('x-forwarded-host')?.split(':')[0] || head.get('host')?.split(':')[0] || '';

  if (!clubProfile) {
    return (
        <div className="flex flex-col min-h-screen bg-background">
            <Header />
            <div className="flex-1 flex flex-col justify-center items-center text-center p-4">
                <h1 className="text-4xl font-bold text-destructive mb-4">404</h1>
                <p className="text-xl text-muted-foreground">Perfil de Clube não encontrado.</p>
            </div>
            <Footer />
        </div>
    );
  }

  if (clubProfile.isActive === false) {
    return (
        <div className="flex flex-col min-h-screen bg-black text-white">
            <Header title="INDISPONÍVEL" />
            <main className="flex-1 flex flex-col justify-center items-center text-center p-6 space-y-6">
                <div className="p-6 bg-zinc-900 rounded-full"><AlertCircle className="w-16 h-16 text-red-500" /></div>
                <h1 className="text-3xl font-black uppercase tracking-tighter">Perfil Indisponível</h1>
                <Link href="/"><Button variant="outline">Voltar para a Home</Button></Link>
            </main>
            <Footer />
        </div>
    );
  }

  const events = await getClubEvents(clubProfile.id);

  return (
    <div className="flex flex-col min-h-screen bg-background text-white">
      <Header title={clubProfile.name.toUpperCase()} />
      <main className="flex-1 container mx-auto p-4 lg:p-6">
        <Card className="bg-card overflow-hidden rounded-lg border-none">
            <div className="relative h-40 sm:h-56 w-full">
                <ManagedImage
                    src={clubProfile.coverPhotoUrl || 'https://picsum.photos/seed/placeholder/1200/400'}
                    alt={`Foto de capa de ${clubProfile.name}`}
                    fill
                    className="object-cover"
                    priority
                />
                <div className="absolute inset-0 bg-gradient-to-t from-card to-transparent" />
                <div className="absolute inset-x-0 -bottom-20 flex justify-center">
                    <Avatar className="h-40 w-40 border-4 border-white/50 shadow-lg">
                        <AvatarImage src={clubProfile.profilePictureUrl} />
                        <AvatarFallback>{clubProfile.name.substring(0, 2)}</AvatarFallback>
                    </Avatar>
                </div>
            </div>
            
            <CardContent className="text-center space-y-3 pt-24">
                <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center justify-center gap-2">
                    {clubProfile.verified && <ShieldCheck className="w-7 h-7 text-blue-500" />}
                    {clubProfile.name}
                </h1>
                <p className="text-md sm:text-lg text-white font-semibold flex items-center justify-center gap-2">
                    <MapPin className="w-4 h-4" /> {clubProfile.location}
                </p>
            </CardContent>
        </Card>

        <div className="space-y-8 mt-8">
            <section>
                <EventSection 
                    events={events} 
                    hostname={hostname} 
                    clubSlug={clubProfile.slug} 
                    clubCustomDomain={clubProfile.customDomain}
                />
            </section>
            <section><LinkSection clubProfile={clubProfile} /></section>
            <section><AboutSection clubProfile={clubProfile} /></section>
        </div>
      </main>
      <ClubFooter club={clubProfile} />
    </div>
  );
}
