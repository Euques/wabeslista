
import { collection, query, where, limit, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import type { NightclubProfile, Event } from '@/types';
import { Header } from '@/components/header';
import { ClubFooter } from '@/components/club/club-footer';
import { BirthdayCta } from '@/components/club/birthday-cta';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { MapPin, ShieldCheck, Instagram, Facebook, Youtube, Twitter, Loader2 } from 'lucide-react';
import { AboutSection } from '@/components/club/about-section';
import { EventSection } from '@/components/club/event-section';
import { LinkSection } from '@/components/club/link-section';
import { MenuSection } from '@/components/club/menu-section';
import { ClubSectionsProvider } from '@/components/club/club-sections';
import { Card, CardContent } from '@/components/ui/card';
import { ManagedImage } from '@/components/managed-image';
import { ClubAppBanner } from '@/components/club/club-app';
import type { Metadata } from 'next';
import { clubProfileMetadata } from '@/lib/og';
import { getSafeDate, isEventOver } from '@/lib/utils';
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

export async function generateMetadata({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ p?: string | string[] }> }): Promise<Metadata> {
    const p = await params;
    // Link do promoter ("?p=<código>"): a prévia mostra o convite dele
    const code = (await searchParams).p;
    return clubProfileMetadata(p.slug, typeof code === 'string' ? code.toLowerCase() : undefined);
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

        // Some no horário de término (eventos antigos sem término: início + 5h)
        const futureEvents = allEvents.filter(event => !isEventOver(event, now));

        return serializeFirestoreTimestamps(futureEvents) as Event[];
    } catch (error) {
        return [];
    }
}

const SpotifyIcon = () => (
    <svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor" width="28" height="28">
        <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.501 17.311c-.221.36-.681.472-1.042.251-2.909-1.776-6.568-2.176-10.881-1.189-.41.094-.821-.161-.915-.571-.094-.411.161-.821.572-.915 4.717-1.079 8.751-.611 12.015 1.383.361.22.473.681.251 1.041zm1.472-3.262c-.279.452-.871.597-1.321.319-3.328-2.046-8.403-2.64-12.338-1.444-.509.155-1.04-.139-1.196-.649-.155-.509.139-1.04.649-1.196 4.502-1.366 10.091-.692 13.887 1.642.451.278.596.87.319 1.321zM19.08 10.66c-.336.549-1.05.73-1.6.395-3.876-2.301-10.274-2.513-13.987-1.385-.621.189-1.275-.164-1.464-.785-.188-.621.164-1.275.785-1.464 4.316-1.31 11.38-1.06 15.871 1.605.549.336.73 1.05.395 1.6z"/>
    </svg>
);

const TikTokIcon = () => (
    <svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor" width="28" height="28">
        <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.06-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.9-.32-1.98-.23-2.8.12-.79.31-1.42.92-1.74 1.71-.27.68-.31 1.43-.2 2.15.11.83.47 1.63 1.05 2.24.63.7 1.52 1.16 2.45 1.29.95.15 1.95-.06 2.74-.63.95-.62 1.52-1.66 1.6-2.79.03-3.1.01-6.21.01-9.33-.01-2.64.02-5.28-.01-7.92z"/>
    </svg>
);

const SoundcloudIcon = () => (
    <svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor" width="28" height="28">
        <path d="M1.385 13.593c-.024-.002-.047-.002-.072-.002a1.313 1.313 0 0 0-1.313 1.313c0 .724.588 1.312 1.313 1.312.025 0 .048 0 .072-.002v1.396c0 .19.043.378.125.545a1.298 1.298 0 0 0 1.258.835c.703 0 1.272-.569 1.272-1.272V11.233c0-.13-.02-.258-.057-.378a1.277 1.277 0 0 0-1.215-.892 1.282 1.282 0 0 0-1.216.892 1.256 1.256 0 0 0-.057.378zm2.701-1.343c-.027-.003-.053-.004-.082-.004a1.434 1.434 0 0 0-1.434 1.434c0 .79.643 1.433 1.434 1.433.029 0 .055-.001.082-.003v3.639c0 .787.638 1.425 1.425 1.425s1.425-.638 1.425-1.425V10.158c0-.787-.638-1.425-1.425-1.425s-1.425.638-1.425 1.425zm5.727-4.22c-.105-.01-.212-.016-.321-.016-.906 0-1.64.734-1.64 1.64s.734 1.64 1.64 1.64c.109 0 .216-.006.321-.016V18.15c0 .9.73 1.63 1.63 1.63s1.63-.73 1.63-1.63V7.202c0-.9-.73-1.63-1.63-1.63s-1.63.73-1.63 1.63zm-2.864 1.83c-.059-.006-.12-.009-.181-.009-.795 0-1.44.645-1.44 1.44s.645 1.44 1.44 1.44c.061 0 .122-.003.181-.009V18.15c0 .79.64 1.43 1.43 1.43s1.43-.64 1.43-1.43V8.13c0-.79-.64-1.43-1.43-1.43s-1.43.64-1.43 1.43zm6.05-3.03v11.32c.16.03.33.05.5.05h9.1c1.55 0 2.81-1.26 2.81-2.81 0-1.39-1.02-2.54-2.36-2.76-.05-2.61-2.19-4.7-4.81-4.7-1.12 0-2.15.39-2.95 1.04-.61-1.35-1.97-2.29-3.55-2.29-.4 0-.78.06-1.14.17-.4.07-.8.11-1.2.11-.2 0-.4 0-.6-.02v-.01c0-.1.02-.2.02-.3 0-1.41-1.14-2.55-2.55-2.55s-2.55 1.14-2.55 2.55c0 .1 0 .2.02.3v.01c-.13-.01-.26-.02-.4-.02z"/>
    </svg>
);

export default async function ClubProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const clubProfile = await getClubProfile(slug);
  const head = await headers();
  const hostname = head.get('x-forwarded-host')?.split(':')[0] || head.get('host')?.split(':')[0] || '';

  if (!clubProfile) {
    return (
        <div className="flex flex-col min-h-screen bg-background">
            <Header title="INDISPONÍVEL" />
            <div className="flex-1 flex flex-col justify-center items-center text-center p-4">
                <h1 className="text-4xl font-bold text-destructive mb-4">404</h1>
                <p className="text-xl text-muted-foreground">Perfil de Clube não encontrado.</p>
            </div>
        </div>
    );
  }

  const events = await getClubEvents(clubProfile.id);

  return (
    <div className="flex flex-col min-h-screen bg-background text-white">
      <Header 
        title={clubProfile.name.toUpperCase()} titleImage={clubProfile.headerLogoUrl} 
        clubSlug={clubProfile.slug} 
        clubCustomDomain={clubProfile.customDomain}
      />
      <main className="flex-1 container mx-auto p-4 lg:p-6">
        <Card className="bg-card overflow-hidden rounded-3xl border-none">
            <div className="relative h-40 sm:h-56 w-full">
                <ManagedImage
                    src={clubProfile.coverPhotoUrl || 'https://picsum.photos/seed/placeholder/1200/400'}
                    alt={`Foto de capa de ${clubProfile.name}`}
                    fill
                    className="object-cover"
                    priority
                />
                <div className="absolute inset-0 bg-gradient-to-t from-card to-transparent" />
                <div className="absolute inset-x-0 -bottom-16 flex justify-center">
                    <Avatar className="h-32 w-32">
                        {/* O filete faz parte da imagem: só aparece junto com a foto carregada */}
                        <AvatarImage src={clubProfile.profilePictureUrl} className="object-cover rounded-full border-4 border-white/20 shadow-xl animate-in fade-in duration-300" />
                        {/* Enquanto a foto carrega: círculo preto com o aro e o ícone de carregando; iniciais apenas se não houver foto */}
                        <AvatarFallback className={clubProfile.profilePictureUrl ? 'bg-black border-4 border-white/20' : 'bg-zinc-800 text-2xl font-black border-4 border-white/20'}>
                            {clubProfile.profilePictureUrl ? <Loader2 className="h-8 w-8 animate-spin text-zinc-500" aria-label="Carregando logo" /> : clubProfile.name.substring(0, 2).toUpperCase()}
                        </AvatarFallback>
                    </Avatar>
                </div>
            </div>
            
            <CardContent className="flex flex-col items-center gap-2 pt-20 pb-6 text-center">
                <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center justify-center gap-2 tracking-tight">
                    {clubProfile.name}
                    {clubProfile.verified && <ShieldCheck className="w-5 h-5 text-blue-500" />}
                </h1>
                
                {clubProfile.location && (
                    <p className="text-sm text-zinc-400 font-medium flex items-center justify-center gap-1.5">
                        <MapPin className="w-4 h-4" /> {clubProfile.location}
                    </p>
                )}

                {/* REDES SOCIAIS DINÂMICAS */}
                <div className="flex items-center justify-center gap-7 pt-3">
                    {clubProfile.socials?.instagram && (
                        <a href={clubProfile.socials.instagram} target="_blank" rel="noopener noreferrer" className="text-white hover:text-primary transition-all hover:scale-110">
                            <Instagram className="w-7 h-7" />
                        </a>
                    )}
                    {clubProfile.socials?.spotify && (
                        <a href={clubProfile.socials.spotify} target="_blank" rel="noopener noreferrer" className="text-white hover:text-[#1DB954] transition-all hover:scale-110">
                            <SpotifyIcon />
                        </a>
                    )}
                    {clubProfile.socials?.tiktok && (
                        <a href={clubProfile.socials.tiktok} target="_blank" rel="noopener noreferrer" className="text-white hover:text-[#EE1D52] transition-all hover:scale-110">
                            <TikTokIcon />
                        </a>
                    )}
                    {clubProfile.socials?.youtube && (
                        <a href={clubProfile.socials.youtube} target="_blank" rel="noopener noreferrer" className="text-white hover:text-[#FF0000] transition-all hover:scale-110">
                            <Youtube className="w-7 h-7" />
                        </a>
                    )}
                    {clubProfile.socials?.soundcloud && (
                        <a href={clubProfile.socials.soundcloud} target="_blank" rel="noopener noreferrer" className="text-white hover:text-[#FF3300] transition-all hover:scale-110">
                            <SoundcloudIcon />
                        </a>
                    )}
                    {clubProfile.socials?.facebook && (
                        <a href={clubProfile.socials.facebook} target="_blank" rel="noopener noreferrer" className="text-white hover:text-[#1877F2] transition-all hover:scale-110">
                            <Facebook className="w-7 h-7" />
                        </a>
                    )}
                    {clubProfile.socials?.twitter && (
                        <a href={clubProfile.socials.twitter} target="_blank" rel="noopener noreferrer" className="text-white hover:text-primary transition-all hover:scale-110">
                            <Twitter className="w-7 h-7" />
                        </a>
                    )}
                </div>
            </CardContent>
        </Card>

        <ClubAppBanner clubId={clubProfile.id} clubName={clubProfile.name} logo={clubProfile.profilePictureUrl} className="mt-4" />

        {/* Um accordion aberto por vez (Agenda, Cardápio, Veja mais, Sobre) */}
        {/* Começa aberto (um por vez, nesta ordem): agenda, cardápio, links, conforme as opções do dono */}
        <ClubSectionsProvider defaultOpen={
            events.length > 0 && clubProfile.agendaAccordionOpen !== false ? 'agenda'
            : !clubProfile.menuHidden && clubProfile.menuAccordionOpen && clubProfile.menu?.some(i => i.available !== false) ? 'cardapio'
            : clubProfile.linksAccordionOpen ? 'links'
            : null
        }>
        <div className="space-y-4 mt-8">
            {events.length > 0 && (
                <section>
                    <EventSection 
                        events={events} 
                        hostname={hostname} 
                        clubSlug={clubProfile.slug} 
                        clubId={clubProfile.id}
                        clubCustomDomain={clubProfile.customDomain}
                        clubAddress={clubProfile.address || ''}
                    />
                </section>
            )}
            {/* Cardápio escondido pelo dono (em ajuste): some da página */}
            {!clubProfile.menuHidden && <section><MenuSection clubProfile={clubProfile} /></section>}
            {events.some(e => e.birthdaysEnabled !== false) && (
                <section><BirthdayCta clubSlug={clubProfile.slug} /></section>
            )}
            <section><LinkSection clubProfile={clubProfile} /></section>
            <section><AboutSection clubProfile={clubProfile} /></section>
        </div>
        </ClubSectionsProvider>
      </main>
      <ClubFooter club={clubProfile} />
    </div>
  );
}
