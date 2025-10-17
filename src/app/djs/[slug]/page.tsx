'use client';

import { useParams } from 'next/navigation';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { useCollection, useFirebase, useMemoFirebase, errorEmitter, FirestorePermissionError } from '@/firebase';
import type { DjProfile, Event } from '@/types';
import { Header } from '@/components/header';
import Image from 'next/image';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Instagram, Facebook, Music, Globe, Calendar, MapPin, Loader2, Link as LinkIcon, Twitter, Share2, CheckCircle, User as UserIcon, Ticket } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import React, { useState, useEffect } from 'react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetFooter,
} from "@/components/ui/sheet"
import { Button } from '@/components/ui/button';

const formatDayOfWeek = (date: Date) => {
    const day = format(date, 'EEEE', { locale: ptBR });
    const abbreviations: { [key: string]: string } = {
        'Domingo': 'DOM',
        'Segunda-feira': 'SEG',
        'Terça-feira': 'TER',
        'Quarta-feira': 'QUA',
        'Quinta-feira': 'QUI',
        'Sexta-feira': 'SEX',
        'Sábado': 'SAB',
    };
    return abbreviations[day] || day.substring(0, 3).toUpperCase();
};


function EventItem({ event, djProfile }: { event: Event, djProfile: DjProfile }) {
    const eventDate = event.date && typeof event.date.toDate === 'function' ? event.date.toDate() : (event.date ? new Date(event.date) : null);
    const isValidDate = eventDate instanceof Date && !isNaN(eventDate.getTime());
    
    const dateParts = isValidDate ? {
        dayOfWeek: formatDayOfWeek(eventDate),
        day: format(eventDate, 'dd'),
        month: format(eventDate, 'MMM', { locale: ptBR }).toUpperCase(),
    } : null;


    return (
      <Sheet>
        <SheetTrigger asChild>
          <div className="bg-zinc-800/50 rounded-lg p-4 flex items-center justify-between gap-4 cursor-pointer hover:bg-zinc-800 transition-colors">
              <div className="flex items-center gap-4 flex-1 min-w-0">
                  {dateParts ? (
                      <div className="font-bold text-sm text-center text-muted-foreground w-16 shrink-0 flex flex-col">
                        <span className="text-xs">{dateParts.dayOfWeek}</span>
                        <span className="text-2xl text-white font-bold tracking-tight">{dateParts.day}</span>
                        <span className="text-xs">{dateParts.month}</span>
                      </div>
                  ) : (
                      <div className="flex items-center justify-center w-16 shrink-0">
                          <Calendar className="w-6 h-6 text-muted-foreground" />
                      </div>
                  )}
                  
                  <div className="border-l border-zinc-700 pl-4 min-w-0">
                      <h3 className="font-bold text-md sm:text-lg truncate">{event.title}</h3>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                          <MapPin className="w-4 h-4 shrink-0" />
                          <span className="truncate">{event.venue}, {event.city}</span>
                      </div>
                  </div>
              </div>
              {event.url && (
                  <div className="bg-primary rounded-full h-10 w-10 flex items-center justify-center shrink-0 font-bold text-sm text-primary-foreground">
                      GO
                  </div>
              )}
          </div>
        </SheetTrigger>
        <SheetContent side="bottom" className="bg-background/95 backdrop-blur-sm border-t border-zinc-800 text-white overflow-y-auto h-[90%] rounded-t-2xl">
          <SheetHeader className="mt-4 text-left">
              {event.flyerUrl && (
                  <div className="relative aspect-[3/4] w-full max-w-sm mx-auto rounded-lg overflow-hidden mb-4">
                      <Image src={event.flyerUrl} alt={`Flyer for ${event.title}`} fill className="object-cover" />
                  </div>
              )}
            <SheetTitle className="text-2xl">{event.title}</SheetTitle>
            <SheetDescription className="text-muted-foreground">
              Apresentado por <span className="text-primary font-semibold">{djProfile.name}</span>
            </SheetDescription>
          </SheetHeader>
          <div className="py-4 space-y-4 max-w-sm mx-auto">
            <div className="flex items-start gap-3">
              <Calendar className="w-5 h-5 mt-1 text-primary"/>
              <div>
                <h4 className="font-semibold">Data e Hora</h4>
                {isValidDate ? (
                  <p className="text-muted-foreground">{format(eventDate, "EEEE, dd 'de' MMMM 'de' yyyy, 'às' HH:mm'h'", { locale: ptBR })}</p>
                ) : (
                  <p className="text-muted-foreground">Data não especificada</p>
                )}
              </div>
            </div>
             <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 mt-1 text-primary"/>
              <div>
                <h4 className="font-semibold">Local</h4>
                <p className="text-muted-foreground">{event.venue}</p>
                <p className="text-muted-foreground">{event.address}, {event.city}</p>
              </div>
            </div>
            {event.genre && (
              <div className="flex items-start gap-3">
                <Music className="w-5 h-5 mt-1 text-primary"/>
                <div>
                  <h4 className="font-semibold">Gênero</h4>
                  <p className="text-muted-foreground">{event.genre}</p>
                </div>
              </div>
            )}
             {event.description && (
              <div className="space-y-2">
                <h4 className="font-semibold">Sobre o evento</h4>
                <p className="text-muted-foreground text-sm leading-relaxed">{event.description}</p>
              </div>
            )}
          </div>
          {event.url && (
            <SheetFooter className="mt-4 max-w-sm mx-auto w-full">
              <a href={event.url} target="_blank" rel="noopener noreferrer" className="w-full">
                <Button className="w-full" size="lg">
                  <Ticket className="mr-2 h-5 w-5" />
                  Ingressos / Mais Infos
                </Button>
              </a>
            </SheetFooter>
          )}
        </SheetContent>
      </Sheet>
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
            where('date', '>=', new Date()),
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

    const eventCount = events.length;

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                <Calendar className="w-4 h-4" />
                <span>{eventCount} PRÓXIMO{eventCount !== 1 && 'S'} EVENTO{eventCount !== 1 && 'S'}</span>
            </div>
            {isLoading && (
                <div className="flex justify-center items-center h-40">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
            )}
            {!isLoading && events.length === 0 && (
                <p className="text-muted-foreground text-center py-10">Nenhum evento futuro agendado.</p>
            )}
            <div className="space-y-3">
                {events.map((event) => <EventItem key={event.id} event={event} djProfile={djProfile} />)}
            </div>
        </div>
    );
}

function QRCode({ url }: { url: string }) {
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}&qzone=1&bgcolor=212121&color=FFFFFF`;
    return (
         <div className="bg-[#212121] p-4 rounded-lg flex justify-center">
            <Image src={qrUrl} alt="QR Code do perfil" width={200} height={200} />
        </div>
    )
}

export default function DjProfilePage() {
  const { slug } = useParams();
  const { firestore } = useFirebase();

  const [pageUrl, setPageUrl] = useState('');
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setPageUrl(window.location.href);
    }
  }, []);

  const djProfileQuery = useMemoFirebase(() => {
    if (!firestore || !slug) return null;
    return query(collection(firestore, 'djProfiles'), where('slug', '==', slug as string), limit(1));
  }, [firestore, slug]);
  
  const { data: djProfiles, isLoading: isProfileLoading } = useCollection<DjProfile>(djProfileQuery);
  const djProfile = djProfiles?.[0];

  if (isProfileLoading) {
    return (
      <div className="flex flex-col min-h-screen bg-background">
        <Header />
        <div className="flex-1 flex justify-center items-center">
            <Loader2 className="w-12 h-12 animate-spin text-primary" />
        </div>
      </div>
    );
  }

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
  
  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `Perfil de ${djProfile.name}`,
        text: `Confira o perfil e a agenda de ${djProfile.name} no GoDJ!`,
        url: window.location.href,
      }).catch((error) => console.log('Erro ao compartilhar', error));
    }
  };


  return (
    <div className="flex flex-col min-h-screen bg-background text-white">
      <Header />
      <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-8">
        {/* DJ Profile Header */}
        <header className="relative -mx-4 -mt-4 sm:mx-0 sm:mt-0 sm:rounded-lg overflow-hidden">
            <div className="relative h-48 sm:h-64 w-full">
                 <Image
                    src={djProfile.coverPhotoUrl || 'https://picsum.photos/seed/placeholder/1200/400'}
                    alt={`Foto de capa de ${djProfile.name}`}
                    fill
                    className="object-cover"
                    data-ai-hint="dj banner"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent" />
                 {djProfile.verified && (
                    <div className="absolute top-4 left-4">
                        <CheckCircle className="w-8 h-8 text-white bg-blue-500 rounded-full p-1" />
                    </div>
                )}
            </div>
            <div className="absolute inset-x-0 bottom-0 flex flex-col items-center justify-center -mb-16">
                <Avatar className="h-32 w-32 border-4 border-background shadow-lg">
                    <AvatarImage src={djProfile.profilePictureUrl} data-ai-hint="dj portrait" />
                    <AvatarFallback>{djProfile.name ? djProfile.name.substring(0, 2) : 'DJ'}</AvatarFallback>
                </Avatar>
            </div>
        </header>

        <div className="pt-16 text-center space-y-3">
             <h1 className="text-3xl sm:text-4xl font-bold text-white">{djProfile.name}</h1>
             <p className="text-md sm:text-lg text-muted-foreground font-medium flex items-center justify-center gap-2">
                <MapPin className="w-4 h-4" /> {djProfile.location}
            </p>
            <div className="flex justify-center items-center gap-4 text-muted-foreground">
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
                        <Instagram className="h-6 w-6" />
                    </a>
                )}
                 {djProfile.socials?.spotify && (
                    <a href={djProfile.socials.spotify} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                        <Music className="h-6 w-6" />
                    </a>
                )}
                {djProfile.socials?.soundcloud && (
                    <a href={djProfile.socials.soundcloud} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                        <LinkIcon className="h-6 w-6" />
                    </a>
                )}
            </div>
        </div>

        {/* Events */}
        <section>
            <EventSection djProfile={djProfile} />
        </section>

        {/* About Section */}
        <section>
            <Accordion type="single" collapsible defaultValue="item-1" className="w-full bg-zinc-900 rounded-lg border border-zinc-800">
              <AccordionItem value="item-1" className="border-b-0">
                <AccordionTrigger className="p-4 font-semibold text-md hover:no-underline">
                  <div className="flex items-center gap-2">
                    <UserIcon className="w-5 h-5"/>
                    <span>SOBRE DJ {djProfile.name?.toUpperCase()}</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-4 space-y-6">
                    <div className="flex flex-col items-center text-center">
                         <Avatar className="h-24 w-24 mb-4">
                            <AvatarImage src={djProfile.profilePictureUrl} data-ai-hint="dj portrait" />
                            <AvatarFallback>{djProfile.name ? djProfile.name.substring(0, 2) : 'DJ'}</AvatarFallback>
                        </Avatar>
                        {djProfile.verified && (
                            <div className="flex items-center gap-2 text-blue-400 font-semibold mb-4">
                                <CheckCircle className="w-5 h-5" />
                                <span>VERIFICADO</span>
                            </div>
                        )}
                        <p className="text-muted-foreground max-w-prose">{djProfile.bio} <a href="#" className="text-primary font-semibold hover:underline">Leia mais</a></p>

                         <div className="flex flex-wrap gap-2 mt-6 justify-center">
                            {djProfile.tags?.map((tag) => <Badge key={tag} variant="secondary">{tag}</Badge>)}
                        </div>
                    </div>

                    <div className="text-center space-y-4 pt-6 border-t border-zinc-800">
                        <h3 className="font-semibold">COMPARTILHE ESTE PERFIL</h3>
                        {pageUrl && <QRCode url={pageUrl} />}
                        <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto">
                            {djProfile.whatsapp && (
                                <a href={`https://wa.me/${djProfile.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="bg-zinc-800 hover:bg-zinc-700 transition-colors p-3 rounded-md flex items-center justify-center gap-2">
                                    <Globe className="h-5 w-5" /> <span>WhatsApp</span>
                                </a>
                            )}
                             <button onClick={handleShare} className="bg-zinc-800 hover:bg-zinc-700 transition-colors p-3 rounded-md flex items-center justify-center gap-2">
                                <Share2 className="h-5 w-5" /> <span>Compartilhar</span>
                            </button>
                        </div>
                    </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
        </section>
      </main>
       <footer className="py-8 text-center text-muted-foreground text-sm flex flex-col items-center justify-center gap-4">
        <Image src="/logo.png" alt="Logo GoDJ" width={100} height={33} className="brightness-0 invert" />
        <span>© {new Date().getFullYear()} - GODJ BY WABES - TODOS OS DIREITOS RESERVADOS</span>
      </footer>
    </div>
  );
}

    