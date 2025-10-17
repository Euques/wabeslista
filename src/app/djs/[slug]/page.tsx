'use client';

import { useParams } from 'next/navigation';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { useCollection, useFirebase, useMemoFirebase, errorEmitter, FirestorePermissionError } from '@/firebase';
import type { DjProfile, Event } from '@/types';
import { Header } from '@/components/header';
import Image from 'next/image';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Instagram, Facebook, Music, Globe, Calendar, MapPin, Loader2, Link as LinkIcon, Twitter } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import React, { useState, useEffect } from 'react';

function EventItem({ event }: { event: Event }) {
    // Firebase timestamps can be objects. We need to convert them to JS Dates.
    const eventDate = event.date && typeof event.date.toDate === 'function' ? event.date.toDate() : (event.date ? new Date(event.date) : null);
    const isValidDate = eventDate instanceof Date && !isNaN(eventDate.getTime());

    return (
        <div className="grid grid-cols-[auto_1fr] gap-4 items-start">
            <div className="text-center w-20">
                {isValidDate ? (
                    <>
                        <div className="bg-primary text-primary-foreground rounded-t-md p-1 text-xs font-bold">
                            {format(eventDate, 'MMM', { locale: ptBR }).toUpperCase()}
                        </div>
                        <div className="bg-muted rounded-b-md p-2 text-2xl font-bold">
                            {format(eventDate, 'd')}
                        </div>
                    </>
                ) : (
                    <div className="bg-muted rounded-md p-2 flex items-center justify-center h-full">
                        <Calendar className="w-6 h-6 text-muted-foreground" />
                    </div>
                )}
            </div>
            <div className="bg-muted/30 p-4 rounded-md flex-1">
                <h3 className="font-bold text-lg">{event.title}</h3>
                <div className="flex flex-col sm:flex-wrap sm:items-start gap-x-4 gap-y-2 text-sm text-muted-foreground mt-2">
                    {isValidDate && (
                         <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4" />
                            <span>{format(eventDate, "EEEE, HH:mm'h'", { locale: ptBR })}</span>
                        </div>
                    )}
                    {event.venue && (
                        <div className="flex items-center gap-2">
                            <MapPin className="w-4 h-4" />
                            <span>{event.venue}, {event.city}</span>
                        </div>
                    )}
                    {event.genre && (
                        <div className="flex items-center gap-2">
                            <Music className="w-4 h-4" />
                            <span>{event.genre}</span>
                        </div>
                    )}
                    {event.url && (
                        <a href={event.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-primary hover:underline">
                            <LinkIcon className="w-4 h-4" />
                            <span>Mais Informações</span>
                        </a>
                    )}
                </div>
                {event.description && <p className="text-sm text-foreground/80 mt-3">{event.description}</p>}
            </div>
        </div>
    );
}

function EventSection({ djProfile }: { djProfile: DjProfile }) {
    const { firestore } = useFirebase();
    const [events, setEvents] = useState<Event[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (!firestore || !djProfile.id) {
            setIsLoading(false);
            return;
        }
        
        setIsLoading(true);
        const agendaCollectionPath = `djProfiles/${djProfile.id}/agenda`;
        const eventsQuery = query(
            collection(firestore, agendaCollectionPath),
            orderBy('date', 'asc')
        );
        
        getDocs(eventsQuery)
          .then(querySnapshot => {
            const eventsData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Event));
            setEvents(eventsData);
            setIsLoading(false);
          })
          .catch(error => {
            console.error("Erro ao buscar agenda:", error);
            const contextualError = new FirestorePermissionError({
              path: agendaCollectionPath,
              operation: 'list',
            });
            errorEmitter.emit('permission-error', contextualError);
            setIsLoading(false);
        });

    }, [firestore, djProfile.id]);

    return (
        <Card className="bg-card/80 backdrop-blur-sm border-white/10">
            <CardHeader>
                <CardTitle>Agenda</CardTitle>
                <CardDescription>Próximas datas de {djProfile.name}.</CardDescription>
            </CardHeader>
            <CardContent>
                {isLoading && (
                    <div className="flex justify-center items-center h-40">
                        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                    </div>
                )}
                {!isLoading && events.length === 0 && (
                    <p className="text-muted-foreground text-center py-10">Nenhum evento agendado para este DJ.</p>
                )}
                <div className="space-y-6">
                    {events.map((event) => <EventItem key={event.id} event={event} />)}
                </div>
            </CardContent>
        </Card>
    );
}


export default function DjProfilePage() {
  const { slug } = useParams();
  const { firestore } = useFirebase();

  const djProfileQuery = useMemoFirebase(() => {
    if (!firestore || !slug) return null;
    return query(collection(firestore, 'djProfiles'), where('slug', '==', slug as string), limit(1));
  }, [firestore, slug]);
  
  const { data: djProfiles, isLoading: isProfileLoading } = useCollection<DjProfile>(djProfileQuery);
  const djProfile = djProfiles?.[0];

  if (isProfileLoading) {
    return (
      <div className="flex flex-col min-h-screen bg-background bg-grid-zinc-700/[0.2]">
        <Header />
        <div className="flex-1 flex justify-center items-center">
            <Loader2 className="w-12 h-12 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (!djProfile) {
    return (
        <div className="flex flex-col min-h-screen bg-background bg-grid-zinc-700/[0.2]">
            <Header />
            <div className="flex-1 flex flex-col justify-center items-center text-center p-4">
                <h1 className="text-4xl font-bold text-destructive mb-4">404</h1>
                <p className="text-xl text-muted-foreground">Perfil de DJ não encontrado.</p>
                <p className="text-md text-muted-foreground mt-2">O link que você seguiu pode estar quebrado ou o perfil foi removido.</p>
            </div>
        </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background bg-grid-zinc-700/[0.2]">
      <Header />
      <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-12">
        {/* DJ Profile Header */}
        <header className="relative bg-card/80 backdrop-blur-sm border-white/10 rounded-lg overflow-hidden shadow-lg">
            <div className="relative h-48 sm:h-64 w-full">
                 <Image
                    src={djProfile.coverPhotoUrl || 'https://picsum.photos/seed/placeholder/1200/400'}
                    alt={`Foto de capa de ${djProfile.name}`}
                    fill
                    className="object-cover"
                    data-ai-hint="dj banner"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
            </div>
            <div className="absolute bottom-4 sm:bottom-6 left-4 sm:left-6 flex items-end gap-4">
                <Avatar className="h-28 w-28 sm:h-36 sm:w-36 border-4 border-background shadow-md">
                    <AvatarImage src={djProfile.profilePictureUrl} data-ai-hint="dj portrait" />
                    <AvatarFallback>{djProfile.name ? djProfile.name.substring(0, 2) : 'DJ'}</AvatarFallback>
                </Avatar>
                <div className="mb-2">
                    <h1 className="text-3xl sm:text-4xl font-bold text-white shadow-text">{djProfile.name}</h1>
                    <p className="text-md sm:text-lg text-muted-foreground font-medium flex items-center gap-2">
                        <MapPin className="w-4 h-4" /> {djProfile.location}
                    </p>
                </div>
            </div>
        </header>

        {/* DJ Details & Events */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left Column: Bio & Socials */}
            <div className="lg:col-span-1 space-y-6">
                <Card className="bg-card/80 backdrop-blur-sm border-white/10">
                    <CardHeader>
                        <CardTitle>Sobre</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-muted-foreground">{djProfile.bio}</p>
                    </CardContent>
                </Card>
                <Card className="bg-card/80 backdrop-blur-sm border-white/10">
                    <CardHeader>
                        <CardTitle>Gêneros</CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-wrap gap-2">
                        {djProfile.tags?.map((tag) => <Badge key={tag} variant="secondary">{tag}</Badge>)}
                    </CardContent>
                </Card>
                <Card className="bg-card/80 backdrop-blur-sm border-white/10">
                    <CardHeader>
                        <CardTitle>Redes e Contato</CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-3">
                         {djProfile.socials?.instagram && (
                            <a href={djProfile.socials.instagram} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-muted-foreground hover:text-primary transition-colors">
                                <Instagram className="h-5 w-5" /> <span>Instagram</span>
                            </a>
                        )}
                        {djProfile.socials?.facebook && (
                            <a href={djProfile.socials.facebook} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-muted-foreground hover:text-primary transition-colors">
                                <Facebook className="h-5 w-5" /> <span>Facebook</span>
                            </a>
                        )}
                        {djProfile.socials?.tiktok && (
                            <a href={djProfile.socials.tiktok} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-muted-foreground hover:text-primary transition-colors">
                                <Music className="h-5 w-5" /> <span>TikTok</span>
                            </a>
                        )}
                        {djProfile.socials?.soundcloud && (
                            <a href={djProfile.socials.soundcloud} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-muted-foreground hover:text-primary transition-colors">
                                <LinkIcon className="h-5 w-5" /> <span>SoundCloud</span>
                            </a>
                        )}
                         {djProfile.socials?.spotify && (
                            <a href={djProfile.socials.spotify} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-muted-foreground hover:text-primary transition-colors">
                                <Music className="h-5 w-5" /> <span>Spotify</span>
                            </a>
                        )}
                        {djProfile.socials?.twitter && (
                            <a href={djProfile.socials.twitter} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-muted-foreground hover:text-primary transition-colors">
                                <Twitter className="h-5 w-5" /> <span>Twitter/X</span>
                            </a>
                        )}
                        {djProfile.whatsapp && (
                            <a href={`https://wa.me/${djProfile.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-muted-foreground hover:text-primary transition-colors">
                                <Globe className="h-5 w-5" /> <span>WhatsApp</span>
                            </a>
                        )}
                    </CardContent>
                </Card>
            </div>
            {/* Right Column: Events */}
            <div className="lg:col-span-2">
                <EventSection djProfile={djProfile} />
            </div>
        </div>
      </main>
    </div>
  );
}
