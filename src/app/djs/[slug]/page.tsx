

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
        <Card className="bg-[#222222] border-border overflow-hidden rounded-lg">
            <div className="relative h-48 sm:h-64 w-full">
                <Image
                    src={djProfile.coverPhotoUrl || 'https://picsum.photos/seed/placeholder/1200/400'}
                    alt={`Foto de capa de ${djProfile.name || 'DJ'}`}
                    fill
                    className="object-cover"
                    data-ai-hint="dj banner"
                    priority
                />
                <div className="absolute inset-0 bg-gradient-to-t from-zinc-800 to-transparent" />
                 {djProfile.verified && (
                    <div className="absolute top-4 left-4 bg-blue-500/80 backdrop-blur-sm rounded-full p-1">
                        <ShieldCheck className="w-6 h-6 text-white" />
                    </div>
                )}
                <div className="absolute inset-x-0 -bottom-20 flex justify-center">
                    <Avatar className="h-40 w-40 border-4 border-zinc-800 shadow-lg">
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
                             <svg className="h-6 w-6" fill="currentColor" viewBox="-6.5 0 32 32" version="1.1" xmlns="http://www.w3.org/2000/svg" strokeWidth="0"><g id="SVGRepo_tracerCarrier" strokeLinecap="round" strokeLinejoin="round"></g><g id="SVGRepo_iconCarrier"> <title>spotify</title> <path d="M13.2 20.84c-0.2 0-0.4-0.080-0.56-0.2-1.84-1.6-5.8-1.12-7.2-0.84-0.44 0.12-0.92-0.2-1-0.64-0.12-0.44 0.2-0.88 0.64-1 0.24-0.040 5.8-1.24 8.64 1.2 0.36 0.32 0.4 0.84 0.080 1.2-0.12 0.16-0.36 0.28-0.6 0.28zM14.2 18.44c-0.16 0-0.32-0.040-0.48-0.16-3.36-2.4-8.48-1.080-8.52-1.080-0.44 0.12-0.92-0.16-1.040-0.6s0.16-0.92 0.6-1.040c0.24-0.080 5.92-1.56 9.96 1.32 0.36 0.28 0.48 0.8 0.2 1.16-0.2 0.28-0.44 0.4-0.72 0.4zM15.24 15.72c-0.16 0-0.32-0.040-0.48-0.16-4.44-2.96-10.040-1.040-10.12-1.040-0.44 0.16-0.88-0.080-1.040-0.52s0.080-0.92 0.52-1.080c0.28-0.080 6.48-2.2 11.6 1.24 0.4 0.24 0.48 0.76 0.24 1.16-0.2 0.24-0.48 0.4-0.72 0.4zM9.6 25.6c-5.28 0-9.6-4.32-9.6-9.6s4.32-9.6 9.6-9.6 9.6 4.32 9.6 9.6-4.32 9.6-9.6 9.6zM9.6 8.080c-4.36 0-7.92 3.56-7.92 7.92s3.56 7.92 7.92 7.92 7.92-3.56 7.92-7.92-3.56-7.92-7.92-7.92z"></path> </g></svg>
                        </a>
                    )}
                    {djProfile.socials?.soundcloud && (
                        <a href={djProfile.socials.soundcloud} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                            <svg className="h-6 w-6" xmlns="http://www.w3.org/2000/svg" shapeRendering="geometricPrecision" textRendering="geometricPrecision" imageRendering="optimizeQuality" clipRule="evenodd" viewBox="0 0 512 512" fill="currentColor"><path fillRule="nonzero" d="M256 0c70.69 0 134.693 28.654 181.02 74.98C483.346 121.309 512 185.31 512 256c0 70.69-28.654 134.693-74.98 181.02C390.693 483.346 326.69 512 256 512c-70.69 0-134.693-28.654-181.02-74.98C28.654 390.693 0 326.69 0 256c0-70.69 28.654-134.693 74.98-181.02C121.309 28.654 185.31 0 256 0zm147.309 279.484c-1.235 22.078-19.662 39.251-41.768 38.945H261.142c-4.598-.048-8.31-3.778-8.335-8.371V201.957a9.214 9.214 0 015.545-8.803s9.235-6.404 28.686-6.404a65.812 65.812 0 0133.758 9.276 66.796 66.796 0 0131.43 43.532 38.743 38.743 0 0110.649-1.451 40.2 40.2 0 0129.003 12.107 40.185 40.185 0 0111.435 29.272l-.004-.002zm-163.032-70.693c3.028 36.666 5.228 70.106 0 106.651a3.26 3.26 0 01-6.481 0c-4.875-36.234-2.751-70.302 0-106.651a3.25 3.25 0 011.511-3.118 3.284 3.284 0 013.465 0 3.256 3.256 0 011.505 3.118zm-20.314 106.688a3.413 3.413 0 01-3.377 2.902 3.412 3.412 0 01-3.381-2.902 407.653 407.653 0 010-94.108 3.42 3.42 0 013.399-3.057 3.424 3.424 0 013.399 3.057 366.11 366.11 0 01-.042 94.108h.002zm-20.358-97.292c3.298 33.597 4.798 63.697-.036 97.215a3.265 3.265 0 01-3.261 3.261 3.264 3.264 0 01-3.261-3.261c-4.678-33.087-3.107-64.051 0-97.215a3.287 3.287 0 013.279-2.937 3.29 3.29 0 013.279 2.937zm-20.387 97.334a3.349 3.349 0 01-3.327 2.974 3.333 3.333 0 01-3.315-2.974 344.256 344.256 0 010-87.865 3.38 3.38 0 016.758 0 321.15 321.15 0 01-.12 87.865h.004zm-20.362-65.897c5.152 22.785 2.831 42.909-.192 66.131a3.187 3.187 0 01-3.148 2.685 3.187 3.187 0 01-3.141-2.685c-2.751-22.905-5.031-43.502-.197-66.137a3.34 3.34 0 116.68.004l-.002.002zm-20.314-3.46c4.718 23.342 3.184 43.106-.12 66.527-.39 3.46-6.321 3.497-6.638 0-2.987-23.068-4.401-43.423-.12-66.527a3.468 3.468 0 013.442-3.089 3.45 3.45 0 013.436 3.089zm-20.507 11.315c4.947 15.483 3.256 28.063-.197 43.933a3.22 3.22 0 01-3.203 2.867 3.23 3.23 0 01-3.208-2.867c-2.988-15.56-4.197-28.409-.27-43.933a3.449 3.449 0 013.436-3.089 3.45 3.45 0 013.435 3.089h.007zM419.783 92.217C377.868 50.305 319.961 24.381 256 24.381c-63.961 0-121.866 25.924-163.778 67.836C50.308 134.132 24.384 192.039 24.384 256c0 63.961 25.924 121.866 67.838 163.778 41.912 41.914 99.819 67.838 163.778 67.838 63.964 0 121.868-25.924 163.783-67.838 41.912-41.912 67.836-99.819 67.836-163.778 0-63.964-25.924-121.868-67.836-163.783z"/></svg>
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
