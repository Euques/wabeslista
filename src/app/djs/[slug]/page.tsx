

'use server';

import { collection, query, where, limit, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import type { DjProfile, Event } from '@/types';
import { Header } from '@/components/header';
import Image from 'next/image';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Facebook, Music, MapPin, Twitter, ShieldCheck } from 'lucide-react';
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
        <Card className="bg-card overflow-hidden rounded-lg border-none">
            <div className="relative h-48 sm:h-64 w-full">
                <Image
                    src={djProfile.coverPhotoUrl || 'https://picsum.photos/seed/placeholder/1200/400'}
                    alt={`Foto de capa de ${djProfile.name || 'DJ'}`}
                    fill
                    className="object-cover"
                    data-ai-hint="dj banner"
                    priority
                />
                <div className="absolute inset-0 bg-gradient-to-t from-card to-transparent" />
                 {djProfile.verified && (
                    <div className="absolute top-4 left-4 bg-blue-500/80 backdrop-blur-sm rounded-full p-1">
                        <ShieldCheck className="w-6 h-6 text-white" />
                    </div>
                )}
                <div className="absolute inset-x-0 -bottom-20 flex justify-center">
                    <Avatar className="h-40 w-40 border-4 border-white/50 shadow-lg">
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
                        <a href={djProfile.socials.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                            <svg className="h-6 w-6" fill="currentColor" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M14.829 6.302c-.738-.034-.96-.04-2.829-.04s-2.09.007-2.828.04c-1.899.087-2.783.986-2.87 2.87-.033.738-.041.959-.041 2.828s.008 2.09.041 2.829c.087 1.879.967 2.783 2.87 2.87.737.033.959.041 2.828.041 1.87 0 2.091-.007 2.829-.041 1.899-.086 2.782-.988 2.87-2.87.033-.738.04-.96.04-2.829s-.007-2.09-.04-2.828c-.088-1.883-.973-2.783-2.87-2.87zm-2.829 9.293c-1.985 0-3.595-1.609-3.595-3.595 0-1.985 1.61-3.594 3.595-3.594s3.595 1.609 3.595 3.594c0 1.985-1.61 3.595-3.595 3.595zm3.737-6.491c-.464 0-.84-.376-.84-.84 0-.464.376-.84.84-.84.464 0 .84.376.84.84 0 .463-.376.84-.84.84zm-1.404 2.896c0 1.289-1.045 2.333-2.333 2.333s-2.333-1.044-2.333-2.333c0-1.289 1.045-2.333 2.333-2.333s2.333 1.044 2.333 2.333zm-2.333-12c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm6.958 14.886c-.115 2.545-1.532 3.955-4.071 4.072-.747.034-.986.042-2.887.042s-2.139-.008-2.886-.042c-2.544-.117-3.955-1.529-4.072-4.072-.034-.746-.042-.985-.042-2.886 0-1.901.008-2.139.042-2.886.117-2.544 1.529-3.955 4.072-4.071.747-.035.985-.043 2.886-.043s2.14.008 2.887.043c2.545.117 3.957 1.532 4.071 4.071.034.747.042.985.042 2.886 0 1.901-.008 2.14-.042 2.886z"/></svg>
                        </a>
                    )}
                    {djProfile.socials?.spotify && (
                        <a href={djProfile.socials.spotify} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                             <svg width="24" height="24" xmlns="http://www.w3.org/2000/svg" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"><path d="M19.098 10.638c-3.868-2.297-10.248-2.508-13.941-1.387-.593.18-1.22-.155-1.399-.748-.18-.593.154-1.22.748-1.4 4.239-1.287 11.285-1.038 15.738 1.605.533.317.708 1.005.392 1.538-.316.533-1.005.709-1.538.392zm-.126 3.403c-.272.44-.847.578-1.287.308-3.225-1.982-8.142-2.557-11.958-1.399-.494.15-1.017-.129-1.167-.623-.149-.495.13-1.016.624-1.167 4.358-1.322 9.776-.682 13.48 1.595.44.27.578.847.308 1.286zm-1.469 3.267c-.215.354-.676.465-1.028.249-2.818-1.722-6.365-2.111-10.542-1.157-.402.092-.803-.16-.895-.562-.092-.403.159-.804.562-.896 4.571-1.045 8.492-.595 11.655 1.338.353.215.464.676.248 1.028zm-5.503-17.308c-6.627 0-12 5.373-12 12 0 6.628 5.373 12 12 12 6.628 0 12-5.372 12-12 0-6.627-5.372-12-12-12z"/></svg>
                        </a>
                    )}
                    {djProfile.socials?.soundcloud && (
                        <a href={djProfile.socials.soundcloud} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                            <svg className="h-6 w-6" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm-6.417 14.583c-.354-.318-.583-.79-.583-1.323 0-.532.229-1.003.583-1.323v2.646zm1.167.417c-.212 0-.323.003-.583-.08v-3.318c.276-.088.407-.085.583-.071v3.469zm1.167 0h-.584v-3.305l.18.105c.08-.328.222-.628.404-.895v4.095zm1.166 0h-.583v-4.706c.18-.134.373-.25.583-.33v5.036zm1.167 0h-.583v-5.167c.22-.023.286-.04.583.005v5.162zm1.167 0h-.584v-4.987l.222.107c.104-.181.228-.346.362-.5v5.38zm5.885 0h-5.302v-5.904c.465-.32 1.016-.512 1.611-.512 1.583 0 2.866 1.307 2.984 2.962 1.14-.558 2.405.34 2.405 1.642 0 1-.761 1.812-1.698 1.812z"/></svg>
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
