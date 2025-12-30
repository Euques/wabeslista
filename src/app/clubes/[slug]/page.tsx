

'use server';

import { collection, query, where, limit, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import type { NightclubProfile, Event } from '@/types';
import { Header } from '@/components/header';
import Image from 'next/image';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Facebook, MapPin, Twitter, ShieldCheck, Youtube } from 'lucide-react';
import { AboutSection } from '@/components/club/about-section';
import { EventSection } from '@/components/club/event-section';
import { LinkSection } from '@/components/club/link-section';
import { Card, CardContent } from '@/components/ui/card';
import Link from 'next/link';
import { ManagedImage } from '@/components/managed-image';
import type { Metadata, ResolvingMetadata } from 'next';
import { getSafeDate } from '@/lib/utils';
import Head from 'next/head';
import { Button } from '@/components/ui/button';

// Helper to initialize Firebase on the server safely
const getFirestoreInstance = () => {
    if (!getApps().length) {
        initializeApp(firebaseConfig);
    }
    return getFirestore();
}

const serializeFirestoreTimestamps = (data: any): any => {
    if (!data) return data;

    if (Array.isArray(data)) {
        return data.map(serializeFirestoreTimestamps);
    }

    if (typeof data === 'object' && data !== null) {
        if (data instanceof Timestamp) {
            return data.toDate().toISOString();
        }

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
    // Cria duas queries para buscar simultaneamente por slug e por customDomain
    const slugQuery = query(collection(firestore, 'nightclubProfiles'), where('slug', '==', identifier), limit(1));
    const domainQuery = query(collection(firestore, 'nightclubProfiles'), where('customDomain', '==', identifier), limit(1));

    // Executa as duas buscas em paralelo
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

    if (!clubDoc) {
      return null;
    }

    const data = { id: clubDoc.id, ...clubDoc.data() };
    
    // Serialize Timestamps to strings
    return serializeFirestoreTimestamps(data) as NightclubProfile;
  } catch (error) {
    console.error("Error fetching club profile:", error);
    return null;
  }
}

// Dynamic metadata generation
export async function generateMetadata(
  { params }: { params: { slug: string } },
  parent: ResolvingMetadata
): Promise<Metadata> {
  const clubProfile = await getClubProfile(params.slug);

  if (!clubProfile) {
    return {
      title: 'Perfil não encontrado',
      description: 'O perfil de clube que você está procurando não existe ou foi movido.',
    }
  }

  // Determine the correct URL for sharing
  const profileUrl = clubProfile.customDomain 
    ? `https://${clubProfile.customDomain}` 
    : `https://agenda.hotelcambridge.com.br/clubes/${clubProfile.slug}`;
    
  const profileImage = clubProfile.profilePictureUrl || 'https://agenda.hotelcambridge.com.br/tumb.jpg';
  const profileDescription = clubProfile.bio || `Confira o perfil e a agenda de ${clubProfile.name}, um(a) clube de ${clubProfile.location}.`;

  return {
    title: `${clubProfile.name} | Club`,
    description: profileDescription,
    openGraph: {
      title: clubProfile.name,
      description: profileDescription,
      url: profileUrl,
      images: [
        {
          url: profileImage,
          width: 800,
          height: 800,
          alt: `Foto de perfil de ${clubProfile.name}`,
        },
      ],
      type: 'profile',
      profile: {
        username: clubProfile.name,
      },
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
            flyerUrl: doc.data().flyerUrl || null,
        } as Event));

        const futureEvents = allEvents.filter(event => {
            if (!event || !event.date) return false;
            
            const eventDate = getSafeDate(event.date);
            if (!eventDate) return false;

            const eventEndTime = new Date(eventDate.getTime() + 6 * 60 * 60 * 1000); // Adiciona 6 horas
            return eventEndTime >= now;
        });

        // Serialize the events to make them plain objects
        return serializeFirestoreTimestamps(futureEvents) as Event[];
    } catch (error) {
        console.error("Error fetching club events:", error);
        return [];
    }
}


export default async function ClubProfilePage({ params }: { params: { slug: string } }) {
  const { slug } = params;
  const clubProfile = await getClubProfile(slug);

  if (!clubProfile) {
    return (
        <div className="flex flex-col min-h-screen bg-background">
            <Header />
            <div className="flex-1 flex flex-col justify-center items-center text-center p-4">
                <h1 className="text-4xl font-bold text-destructive mb-4">404</h1>
                <p className="text-xl text-muted-foreground">Perfil de Clube não encontrado.</p>
                <p className="text-md text-muted-foreground mt-2">O link que você seguiu pode estar quebrado ou o perfil foi removido.</p>
                 <p className="text-sm text-muted-foreground mt-4 max-w-md">Se você acessou por um domínio personalizado, verifique se ele foi configurado corretamente no painel de controle do clube.</p>
            </div>
        </div>
    );
  }

  const events = await getClubEvents(clubProfile.id);

  return (
    <div className="flex flex-col min-h-screen bg-background text-white">
      <Header title={clubProfile.name.toUpperCase()} />
      <Head>
        {clubProfile.coverPhotoUrl && <link rel="preload" href={clubProfile.coverPhotoUrl} as="image" />}
      </Head>
      <main className="flex-1 container mx-auto p-4 lg:p-6">
        <Card className="bg-card overflow-hidden rounded-lg border-none">
            <div className="relative h-40 sm:h-56 w-full">
                <ManagedImage
                    src={clubProfile.coverPhotoUrl || 'https://picsum.photos/seed/placeholder/1200/400'}
                    alt={`Foto de capa de ${clubProfile.name || 'Clube'}`}
                    fill
                    className="object-cover"
                    data-ai-hint="club banner"
                    priority
                />
                <div className="absolute inset-0 bg-gradient-to-t from-card to-transparent" />
                <div className="absolute inset-x-0 -bottom-20 flex justify-center">
                    <Avatar className="h-40 w-40 border-4 border-white/50 shadow-lg">
                        <AvatarImage src={clubProfile.profilePictureUrl} data-ai-hint="club logo" />
                        <AvatarFallback>{clubProfile.name ? clubProfile.name.substring(0, 2) : 'CL'}</AvatarFallback>
                    </Avatar>
                </div>
            </div>
            
            <CardContent className="text-center space-y-3 pt-24">
                <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center justify-center gap-2">
                    {clubProfile.verified && (
                        <ShieldCheck className="w-7 h-7 text-blue-500" />
                    )}
                    {clubProfile.name || 'Clube sem nome'}
                </h1>
                <p className="text-md sm:text-lg text-muted-foreground font-medium flex items-center justify-center gap-2">
                    <MapPin className="w-4 h-4" /> {clubProfile.location || 'Localização não informada'}
                </p>
                <div className="flex justify-center items-center gap-4 text-muted-foreground pt-2">
                    {clubProfile.socials?.facebook && (
                        <a href={clubProfile.socials.facebook} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                            <Facebook className="h-6 w-6" />
                        </a>
                    )}
                    {clubProfile.socials?.tiktok && (
                        <a href={clubProfile.socials.tiktok} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                            <svg className="h-6 w-6" fill="currentColor" xmlns="http://www.w3.org/2000/svg" shapeRendering="geometricPrecision" textRendering="geometricPrecision" imageRendering="optimizeQuality" fillRule="evenodd" clipRule="evenodd" viewBox="0 0 449.45 515.38"><path fillRule="nonzero" d="M382.31 103.3c-27.76-18.1-47.79-47.07-54.04-80.82-1.35-7.29-2.1-14.8-2.1-22.48h-88.6l-.15 355.09c-1.48 39.77-34.21 71.68-74.33 71.68-12.47 0-24.21-3.11-34.55-8.56-23.71-12.47-39.94-37.32-39.94-65.91 0-41.07 33.42-74.49 74.48-74.49 7.67 0 15.02 1.27 21.97 3.44V190.8c-7.2-.99-14.51-1.59-21.97-1.59C73.16 189.21 0 262.36 0 352.3c0 55.17 27.56 104 69.63 133.52 26.48 18.61 58.71 29.56 93.46 29.56 89.93 0 163.08-73.16 163.08-163.08V172.23c34.75 24.94 77.33 39.64 123.28 39.64v-88.61c-24.75 0-47.8-7.35-67.14-19.96z"/></svg>
                        </a>
                    )}
                    {clubProfile.socials?.instagram && (
                        <a href={clubProfile.socials.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                            <svg className="h-6 w-6" fill="currentColor" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
                        </a>
                    )}
                    {clubProfile.socials?.spotify && (
                        <a href={clubProfile.socials.spotify} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                             <svg className="h-6 w-6" width="24" height="24" xmlns="http://www.w3.org/2000/svg" fillRule="evenodd" clipRule="evenodd" fill="currentColor"><path d="M19.098 10.638c-3.868-2.297-10.248-2.508-13.941-1.387-.593.18-1.22-.155-1.399-.748-.18-.593.154-1.22.748-1.4 4.239-1.287 11.285-1.038 15.738 1.605.533.317.708 1.005.392 1.538-.316.533-1.005.709-1.538.392zm-.126 3.403c-.272.44-.847.578-1.287.308-3.225-1.982-8.142-2.557-11.958-1.399-.494.15-1.017-.129-1.167-.623-.149-.495.13-1.016.624-1.167 4.358-1.322 9.776-.682 13.48 1.595.44.27.578.847.308 1.286zm-1.469 3.267c-.215.354-.676.465-1.028.249-2.818-1.722-6.365-2.111-10.542-1.157-.402.092-.803-.16-.895-.562-.092-.403.159-.804.562-.896 4.571-1.045 8.492-.595 11.655 1.338.353.215.464.676.248 1.028zm-5.503-17.308c-6.627 0-12 5.373-12 12 0 6.628 5.373 12 12 12 6.628 0 12-5.372 12-12 0-6.627-5.372-12-12-12z"/></svg>
                        </a>
                    )}
                    {clubProfile.socials?.soundcloud && (
                        <a href={clubProfile.socials.soundcloud} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                            <svg className="h-6 w-6" fill="currentColor" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-14.333 15.524c-.405-.365-.667-.903-.667-1.512 0-.608.262-1.146.667-1.512v3.024zm1.333.476c-.243 0-.369.003-.667-.092v-3.792c.316-.101.465-.097.667-.081v3.965zm1.333 0h-.666v-3.778l.206.121c.091-.375.253-.718.461-1.023v4.68zm1.334 0h-.667v-5.378c.206-.154.426-.286.667-.377v5.755zm1.333 0h-.667v-5.905c.251-.027.328-.046.667.006v5.899zm1.333 0h-.667v-5.7l.253.123c.119-.207.261-.395.414-.572v6.149zm6.727 0h-6.06v-6.748c.532-.366 1.160-.585 1.842-.585 1.809 0 3.275 1.494 3.41 3.386 1.303-.638 2.748.387 2.748 1.876 0 1.143-.869 2.071-1.94 2.071z"/></svg>
                        </a>
                    )}
                    {clubProfile.socials?.twitter && (
                        <a href={clubProfile.socials.twitter} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                            <Twitter className="h-6 w-6" />
                        </a>
                    )}
                    {clubProfile.socials?.youtube && (
                         <a href={clubProfile.socials.youtube} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                            <Youtube className="h-6 w-6" />
                        </a>
                    )}
                </div>
            </CardContent>
        </Card>

        <div className="space-y-8 mt-8">
            <section>
                <EventSection events={events} />
            </section>
             <section>
                <LinkSection clubProfile={clubProfile} />
            </section>
            <section>
                <AboutSection clubProfile={clubProfile} />
            </section>
        </div>
      </main>
       <footer className="py-8 text-center flex flex-col items-center justify-center gap-4">
        <div className="text-2xl font-bold tracking-wider text-white">{clubProfile.name.toUpperCase()}</div>
        {clubProfile.address && (
            <div className='text-center'>
                <p className="text-sm text-muted-foreground mb-4">{clubProfile.address}</p>
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clubProfile.address)}`} target="_blank" rel="noopener noreferrer">
                    <Button variant="secondary" size="sm">
                        <MapPin className="mr-2 h-4 w-4" />
                        Como Chegar
                    </Button>
                </a>
            </div>
        )}
        <a 
          href="https://wabes.com.br" 
          target="_blank" 
          rel="noopener noreferrer"
          className="text-[10px] text-muted-foreground/60 hover:text-muted-foreground transition-colors pt-4"
        >
          © {new Date().getFullYear()} - CLUB BY WABES - TODOS OS DIREITOS RESERVADOS
        </a>
      </footer>
    </div>
  );
}
