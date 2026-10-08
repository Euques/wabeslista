import { collection, query, where, limit, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import type { NightclubProfile, Event } from '@/types';
import { Header } from '@/components/header';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Facebook, MapPin, ShieldCheck, AlertCircle } from 'lucide-react';
import { AboutSection } from '@/components/club/about-section';
import { EventSection } from '@/components/club/event-section';
import { LinkSection } from '@/components/club/link-section';
import { Card, CardContent } from '@/components/ui/card';
import { ManagedImage } from '@/components/managed-image';
import type { Metadata, ResolvingMetadata } from 'next';
import { getSafeDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { headers } from 'next/headers';

// Helper to initialize Firebase on the server safely
const getFirestoreInstance = () => {
    if (!getApps().length) {
        initializeApp(firebaseConfig);
    }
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
  { params }: { params: Promise<{ slug: string }> },
  parent: ResolvingMetadata
): Promise<Metadata> {
  const { slug } = await params;
  const clubProfile = await getClubProfile(slug);

  if (!clubProfile) {
    return {
      title: 'Perfil não encontrado | Club',
      description: 'O perfil solicitado não existe.',
    }
  }

  const profileUrl = clubProfile.customDomain 
    ? `https://${clubProfile.customDomain}` 
    : `https://club.wabes.com.br/clubes/${clubProfile.slug}`;
    
  const profileImage = clubProfile.profilePictureUrl || 'https://club.wabes.com.br/tumb.jpg';
  const profileDescription = clubProfile.bio || `Confira o perfil e a agenda de ${clubProfile.name}.`;

  return {
    title: `${clubProfile.name} | Club`,
    description: profileDescription,
    openGraph: {
      title: clubProfile.name,
      description: profileDescription,
      url: profileUrl,
      images: [{ url: profileImage, width: 800, height: 800, alt: clubProfile.name }],
      type: 'profile',
    },
     twitter: {
      card: 'summary_large_image',
      title: clubProfile.name,
      description: profileDescription,
      images: [profileImage],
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
        console.error("Error fetching club events:", error);
        return [];
    }
}

export default async function ClubProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const clubProfile = await getClubProfile(slug);
  const head = await headers();
  const hostname = head.get('host')?.split(':')[0] || '';

  if (!clubProfile) {
    return (
        <div className="flex flex-col min-h-screen bg-background">
            <Header />
            <div className="flex-1 flex flex-col justify-center items-center text-center p-4">
                <h1 className="text-4xl font-bold text-destructive mb-4">404</h1>
                <p className="text-xl text-muted-foreground">Perfil de Clube não encontrado.</p>
                <p className="text-sm text-muted-foreground mt-4 max-w-md">Se você acessou por um domínio personalizado, verifique a configuração no painel.</p>
            </div>
        </div>
    );
  }

  // Verificar se o perfil está ativo
  if (clubProfile.isActive === false) {
    return (
        <div className="flex flex-col min-h-screen bg-black text-white">
            <Header title="INDISPONÍVEL" />
            <main className="flex-1 flex flex-col justify-center items-center text-center p-6 space-y-6">
                <div className="p-6 bg-zinc-900 rounded-full">
                    <AlertCircle className="w-16 h-16 text-red-500" />
                </div>
                <div className="space-y-2">
                    <h1 className="text-3xl font-black uppercase tracking-tighter">Perfil Indisponível</h1>
                    <p className="text-zinc-500 font-bold uppercase text-sm tracking-widest">Este clube está temporariamente fora do ar.</p>
                </div>
                <div className="p-8 border border-white/5 bg-zinc-900/50 rounded-3xl max-w-md">
                    <p className="text-zinc-300 font-medium leading-relaxed">
                        As informações deste estabelecimento não estão acessíveis no momento. 
                        Para mais detalhes, <strong className="text-white">entre em contato com o administrador</strong> da plataforma.
                    </p>
                </div>
                <Link href="/">
                    <Button variant="outline" className="rounded-full px-8 border-white/10 uppercase font-black text-[10px] tracking-widest">
                        Voltar para a Home
                    </Button>
                </Link>
            </main>
             <footer className="py-8 text-center">
                <div className="text-2xl font-bold tracking-wider text-white/20">CLUB</div>
            </footer>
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
                <div className="flex justify-center items-center gap-4 text-white/80 pt-2">
                    {clubProfile.socials?.facebook && (
                        <a href={clubProfile.socials.facebook} target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors"><Facebook className="h-6 w-6" /></a>
                    )}
                    {clubProfile.socials?.instagram && (
                        <a href={clubProfile.socials.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
                            <svg className="h-6 w-6" fill="currentColor" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
                        </a>
                    )}
                    {clubProfile.socials?.instagram && (
                        <a href={clubProfile.socials.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
                            <svg className="h-6 w-6" fill="currentColor" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
                        </a>
                    )}
                </div>
            </CardContent>
        </Card>

        <div className="space-y-8 mt-8">
            <section><EventSection events={events} hostname={hostname} /></section>
            <section><LinkSection clubProfile={clubProfile} /></section>
            <section><AboutSection clubProfile={clubProfile} /></section>
        </div>
      </main>
       <footer className="py-8 text-center flex flex-col items-center justify-center gap-4">
        <div className="text-2xl font-bold tracking-wider text-white">{clubProfile.name.toUpperCase()}</div>
        {clubProfile.address && (
            <div className='text-center'>
                <p className="text-sm text-white mb-4 font-medium">{clubProfile.address}</p>
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clubProfile.address)}`} target="_blank" rel="noopener noreferrer">
                    <Button variant="secondary" size="sm" className="bg-white text-black hover:bg-zinc-200">
                        <MapPin className="mr-2 h-4 w-4" /> Como Chegar
                    </Button>
                </a>
            </div>
        )}
        <a href="https://wabes.com.br" target="_blank" rel="noopener noreferrer" className="text-[10px] text-white/40 hover:text-white transition-colors pt-4">
          © {new Date().getFullYear()} - CLUB BY WABES - TODOS OS DIREITOS RESERVADOS
        </a>
      </footer>
    </div>
  );
}
