'use server';

import { collection, query, where, limit, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import type { DjProfile, Event } from '@/types';
import { Header } from '@/components/header';
import Image from 'next/image';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Instagram, Facebook, Music, MapPin, Twitter, ShieldCheck } from 'lucide-react';
import { AboutSection } from '@/components/dj/about-section';
import { EventSection } from '@/components/dj/event-section';
import { Card, CardContent } from '@/components/ui/card';
import Link from 'next/link';

// Helper para inicializar o Firebase no servidor de forma segura
const getFirestoreInstance = () => {
    if (!getApps().length) {
        initializeApp(firebaseConfig);
    }
    return getFirestore();
}

async function getDjProfile(slug: string): Promise<DjProfile | null> {
  const firestore = getFirestoreInstance();
  if (!slug) return null;

  try {
    const q = query(collection(firestore, 'djProfiles'), where('slug', '==', slug), limit(1));
    const snapshot = await getDocs(q);
    if (snapshot.empty) {
      return null;
    }
    const doc = snapshot.docs[0];
    return { id: doc.id, ...doc.data() } as DjProfile;
  } catch (error) {
    console.error("Error fetching DJ profile:", error);
    return null;
  }
}

async function getDjEvents(djId: string): Promise<Event[]> {
    const firestore = getFirestoreInstance();
    if (!djId) return [];
    
    try {
        const eventsQuery = query(collection(firestore, `djProfiles/${djId}/agenda`), orderBy('date', 'asc'));
        const snapshot = await getDocs(eventsQuery);
        const now = new Date();

        const allEvents = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        } as Event));

        const futureEvents = allEvents.filter(event => {
            if (!event || !event.date) return false;
            // A data do Firestore pode ser um Timestamp
            const eventDate = (event.date as Timestamp).toDate ? (event.date as Timestamp).toDate() : new Date(event.date as string);
            return eventDate >= now;
        });

        const serializableEvents = futureEvents.map(event => {
            const serializableData: { [key: string]: any } = {};
            for (const key in event) {
                if (Object.prototype.hasOwnProperty.call(event, key)) {
                    const value = (event as any)[key];
                    // Serializa Timestamps para string ISO
                    if (value && typeof value.toDate === 'function') {
                        serializableData[key] = value.toDate().toISOString();
                    } else {
                        serializableData[key] = value;
                    }
                }
            }
            return serializableData as Event;
        });
        
        return serializableEvents;
    } catch (error) {
        console.error("Error fetching DJ events:", error);
        return [];
    }
}


export default async function DjProfilePage({ params }: { params: { slug: string } }) {
  const { slug } = params;
  const djProfile = await getDjProfile(slug);

  if (!djProfile) {
    return (
        <div className="flex flex-col min-h-screen bg-background">
            <Header />
            <div className="flex-1 flex flex-col justify-center items-center text-center p-4">
                <h1 className="text-4xl font-bold text-destructive mb-4">404</h1>
                <p className="text-xl text-muted-foreground">Perfil de DJ não encontrado.</p>
                <p className="text-md text-muted-foreground mt-2">O link que você seguiu pode estar quebrado ou o perfil foi removido.</p>
            </div>
        </div>
    );
  }

  const events = await getDjEvents(djProfile.id);

  return (
    <div className="flex flex-col min-h-screen bg-background text-white">
      <Header />
      <main className="flex-1 container mx-auto p-4 lg:p-6">
        <Card className="bg-zinc-900 border-zinc-800 overflow-hidden">
            <div className="relative h-48 sm:h-64 w-full">
                <Image
                    src={djProfile.coverPhotoUrl || 'https://picsum.photos/seed/placeholder/1200/400'}
                    alt={`Foto de capa de ${djProfile.name || 'DJ'}`}
                    fill
                    className="object-cover"
                    data-ai-hint="dj banner"
                    priority
                />
                <div className="absolute inset-0 bg-gradient-to-t from-zinc-900 to-transparent" />
                 {djProfile.verified && (
                    <div className="absolute top-4 left-4 bg-blue-500/80 backdrop-blur-sm rounded-full p-1">
                        <ShieldCheck className="w-6 h-6 text-white" />
                    </div>
                )}
                <div className="absolute inset-x-0 -bottom-20 flex justify-center">
                    <Avatar className="h-40 w-40 border-4 border-zinc-900 shadow-lg">
                        <AvatarImage src={djProfile.profilePictureUrl} data-ai-hint="dj portrait" />
                        <AvatarFallback>{djProfile.name ? djProfile.name.substring(0, 2) : 'DJ'}</AvatarFallback>
                    </Avatar>
                </div>
            </div>
            
            <CardContent className="text-center space-y-3 pt-24">
                <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center justify-center gap-2">
                    {djProfile.name || 'DJ sem nome'}
                    {djProfile.verified && (
                        <ShieldCheck className="w-7 h-7 text-blue-500" />
                    )}
                </h1>
                <p className="text-md sm:text-lg text-muted-foreground font-medium flex items-center justify-center gap-2">
                    <MapPin className="w-4 h-4" /> {djProfile.location || 'Localização não informada'}
                </p>
                <div className="flex justify-center items-center gap-4 text-muted-foreground pt-2">
                    {djProfile.socials?.facebook && (
                        <a href={djProfile.socials.facebook} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                            <Facebook className="h-6 w-6" />
                        </a>
                    )}
                    {djProfile.socials?.tiktok && (
                        <a href={djProfile.socials.tiktok} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                            <Music className="h-6 w-6" />
                        </a>
                    )}
                    {djProfile.socials?.instagram && (
                        <a href={djProfile.socials.instagram} target="_blank" rel="noopener noreferrer" className="hovertext-primary transition-colors">
                            <Instagram className="h-6 w-6" />
                        </a>
                    )}
                    {djProfile.socials?.spotify && (
                        <a href={djProfile.socials.spotify} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.46 17.438c-.19.308-.577.41-.885.22-.2A7.195 7.195 0 0 1 12 13.912c-.287 0-1.85.1-1.85.1a.502.502 0 0 1-.44-.225c-.2-.304-.1-.7.204-.903a8.173 8.173 0 0 1 5.34-1.742c.41 0 .6.4.404.802l-.003.003zm1.12-2.572c-.22.36-.7.46-1.06.24a9.61 9.61 0 0 0-6.02-2.06c-2.3 0-4.39.92-4.39.92a.598.598 0 0 1-.58-.32C3.25 12.36 3.39 11.8 3.85 11.5c.04-.03.08-.06.12-.08a10.6 10.6 0 0 1 7.4-2.58c3.21 0 5.5.9 5.5.9.46.22.6.76.38 1.22l-.002.002zM12 4.026c-4.418 0-8 3.582-8 8s3.582 8 8 8 8-3.582 8-8-3.582-8-8-8zm0 1.31c3.69 0 6.69 3 6.69 6.69s-3 6.69-6.69-6.69-6.69-3-6.69-6.69 3-6.69 6.69-6.69zm3.52 3.122c-2.5-.2-5.01-.2-7.52 0-.58.05-1.05.5-1.05 1.08v.02c0 .48.33.9.8.98.5.1 1 .15 1.5.2 2.1.1 4.2.1 6.3 0 .4-.05.7-.4.7-.85v-.05c0-.55-.45-1-1-1.08z"/></svg>
                        </a>
                    )}
                    {djProfile.socials?.soundcloud && (
                        <a href={djProfile.socials.soundcloud} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor"><path d="M7 17.935c-2.762 0-5-2.238-5-5s2.238-5 5-5h10V4.54C17 2.033 14.967 0 12.46 0H7C3.134 0 0 3.134 0 7s3.134 7 7 7h1v3.935zM24 9c-3.866 0-7 3.134-7 7s3.134 7 7 7h-1V9.065c2.762 0 5 2.238 5 5s-2.238 5-5 5H7v3.395C7 21.832 9.168 24 11.54 24h5.002C20.87 24 24 20.866 24 17s-3.13-8-7-8z"/></svg>
                        </a>
                    )}
                    {djProfile.socials?.twitter && (
                        <a href={djProfile.socials.twitter} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                            <Twitter className="h-6 w-6" />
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
                <AboutSection djProfile={djProfile} />
            </section>
        </div>
      </main>
       <footer className="py-8 text-center flex flex-col items-center justify-center gap-4">
        <Image src="/logo.png" alt="Logo GoDJ" width={100} height={33} className="brightness-0 invert" />
        <a 
          href="https://wabes.com.br" 
          target="_blank" 
          rel="noopener noreferrer"
          className="text-[10px] text-muted-foreground/60 hover:text-muted-foreground transition-colors"
        >
          © {new Date().getFullYear()} - GODJ BY WABES - TODOS OS DIREITOS RESERVADOS
        </a>
      </footer>
    </div>
  );
}
