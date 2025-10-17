'use client';

import { useParams } from 'next/navigation';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { useCollection, useFirebase, useMemoFirebase, errorEmitter, FirestorePermissionError } from '@/firebase';
import type { DjProfile, Event } from '@/types';
import { Header } from '@/components/header';
import Image from 'next/image';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Instagram, Facebook, Music, Globe, Calendar, MapPin, Loader2, Link as LinkIcon, Twitter, Share2, CheckCircle, Ticket, ExternalLink, User as UserIcon } from 'lucide-react';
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
  SheetClose,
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
        <SheetContent side="bottom" className="bg-zinc-900/95 backdrop-blur-sm border-t border-zinc-800 text-white overflow-y-auto h-auto rounded-t-2xl pb-8">
             <SheetClose className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-secondary text-white" />
            <div className="w-full flex justify-center pt-2 pb-4">
                <div className="w-12 h-1.5 bg-zinc-700 rounded-full" />
            </div>
          <SheetHeader className="text-center">
            <SheetTitle className="text-xl font-bold">{event.title}</SheetTitle>
            <SheetDescription className="text-muted-foreground">
              {event.venue}, {event.city}
            </SheetDescription>
          </SheetHeader>
          <div className="py-6 space-y-4 max-w-sm mx-auto">
            <div className="flex items-center justify-center gap-3">
              <Calendar className="w-5 h-5 text-primary"/>
                {isValidDate ? (
                  <p className="text-muted-foreground">{format(eventDate, "dd/MM/yyyy 'às' HH:mm'h'", { locale: ptBR })}</p>
                ) : (
                  <p className="text-muted-foreground">Data não especificada</p>
                )}
            </div>
          </div>
          {event.url && (
            <SheetFooter className="max-w-sm mx-auto w-full">
              <a href={event.url} target="_blank" rel="noopener noreferrer" className="w-full">
                <Button className="w-full bg-red-600 hover:bg-red-700 text-white font-bold" size="lg">
                  GO - Ir para o link
                  <ExternalLink className="ml-2 h-4 w-4" />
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
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}&qzone=1&bgcolor=000000&color=FFFFFF`;
    return (
         <div className="bg-[#212121] p-4 rounded-lg flex justify-center">
            <Image src={qrUrl} alt="QR Code do perfil" width={200} height={200} />
        </div>
    )
}

function AboutSection({ djProfile }: { djProfile: DjProfile }) {
    const pageUrl = `https://godj.com.br/djs/${djProfile.slug}`;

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
                    <p className="text-muted-foreground max-w-prose">{djProfile.bio}</p>

                    <div className="flex flex-wrap gap-2 mt-6 justify-center">
                        {djProfile.tags?.map((tag) => <Badge key={tag} variant="secondary">{tag}</Badge>)}
                    </div>
                </div>

                <div className="text-center space-y-4 pt-6 border-t border-zinc-800">
                    <h3 className="font-semibold text-sm text-muted-foreground tracking-wider">COMPARTILHE ESTE PERFIL</h3>
                    {pageUrl && <QRCode url={pageUrl} />}
                    <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto">
                        {djProfile.whatsapp && (
                            <a href={`https://wa.me/${djProfile.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="bg-zinc-800 hover:bg-zinc-700 transition-colors p-3 rounded-md flex items-center justify-center gap-2">
                                <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.31 20.62C8.75 21.41 10.36 21.82 12.04 21.82C17.5 21.82 21.95 17.37 21.95 11.91C21.95 9.27 20.94 6.8 19.12 4.98C17.3 3.16 14.82 2 12.04 2ZM12.04 3.67C14.24 3.67 16.3 4.54 17.84 6.08C19.38 7.62 20.25 9.68 20.25 11.91C20.25 16.49 16.62 20.12 12.04 20.12C10.56 20.12 9.14 19.75 7.9 19.05L7.53 18.83L4.47 19.65L5.3 16.61L5.07 16.24C4.28 14.93 3.82 13.45 3.82 11.91C3.82 7.33 7.45 3.67 12.04 3.67ZM17.26 14.49C17.08 14.93 16.03 15.48 15.68 15.58C15.33 15.67 14.87 15.81 13.83 15.37C12.63 14.85 11.63 13.98 10.82 12.92C10.18 12.09 9.72 11.13 9.54 10.68C9.36 10.24 9.51 9.94 9.67 9.78C9.81 9.64 10 9.46 10.18 9.27C10.36 9.07 10.45 8.89 10.63 8.59C10.81 8.29 10.72 8.04 10.63 7.86C10.54 7.68 10.03 6.37 9.81 5.83C9.59 5.3 9.37 5.39 9.21 5.39C9.06 5.39 8.88 5.39 8.7 5.39C8.52 5.39 8.22 5.48 7.97 5.73C7.72 5.98 7.02 6.63 7.02 7.82C7.02 9.02 7.97 10.17 8.15 10.42C8.33 10.67 10.35 13.72 13.31 15.02C15.54 15.98 16.08 15.85 16.53 15.79C16.98 15.73 17.84 15.24 18.02 14.8C18.2 14.36 18.2 14.01 18.11 13.88C18.02 13.75 17.84 13.66 17.66 13.48C17.48 13.3 17.35 13.17 17.26 12.99C17.17 12.81 17.08 12.63 17.17 12.45C17.26 12.27 17.44 12.18 17.62 12.36C17.8 12.54 17.89 12.63 17.98 12.72C18.07 12.81 18.16 12.9 18.25 13.08C18.34 13.27 18.25 13.48 18.16 13.66C17.98 14.01 17.44 14.05 17.26 14.49Z"></path></svg>
                                <span>WhatsApp</span>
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
    )
}

export default function DjProfilePage() {
  const { slug } = useParams();
  const { firestore } = useFirebase();
  const [isBioExpanded, setIsBioExpanded] = useState(false);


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
                    <div className="absolute top-4 left-4 bg-blue-500/80 backdrop-blur-sm rounded-full p-1">
                        <CheckCircle className="w-6 h-6 text-white" />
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
             <h1 className="text-3xl sm:text-4xl font-bold text-white flex items-center justify-center gap-2">
                {djProfile.name}
                 {djProfile.verified && (
                    <CheckCircle className="w-7 h-7 text-blue-500" />
                )}
            </h1>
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
                        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.46 17.438c-.19.308-.577.41-.885.22-.2A7.195 7.195 0 0 1 12 13.912c-.287 0-1.85.1-1.85.1a.502.502 0 0 1-.44-.225c-.2-.304-.1-.7.204-.903a8.173 8.173 0 0 1 5.34-1.742c.41 0 .6.4.404.802l-.003.003zm1.12-2.572c-.22.36-.7.46-1.06.24a9.61 9.61 0 0 0-6.02-2.06c-2.3 0-4.39.92-4.39.92a.598.598 0 0 1-.58-.32C3.25 12.36 3.39 11.8 3.85 11.5c.04-.03.08-.06.12-.08a10.6 10.6 0 0 1 7.4-2.58c3.21 0 5.5.9 5.5.9.46.22.6.76.38 1.22l-.002.002zM12 4.026c-4.418 0-8 3.582-8 8s3.582 8 8 8 8-3.582 8-8-3.582-8-8-8zm0 1.31c3.69 0 6.69 3 6.69 6.69s-3 6.69-6.69 6.69-6.69-3-6.69-6.69 3-6.69 6.69-6.69zm3.52 3.122c-2.5-.2-5.01-.2-7.52 0-.58.05-1.05.5-1.05 1.08v.02c0 .48.33.9.8.98.5.1 1 .15 1.5.2 2.1.1 4.2.1 6.3 0 .4-.05.7-.4.7-.85v-.05c0-.55-.45-1-1-1.08z"/></svg>
                    </a>
                )}
                {djProfile.socials?.soundcloud && (
                    <a href={djProfile.socials.soundcloud} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor"><path d="M7 17.935c-2.762 0-5-2.238-5-5s2.238-5 5-5h10V4.54C17 2.033 14.967 0 12.46 0H7C3.134 0 0 3.134 0 7s3.134 7 7 7h1v3.935zM24 9c-3.866 0-7 3.134-7 7s3.134 7 7 7h-1V9.065c2.762 0 5 2.238 5 5s-2.238 5-5 5H7v3.395C7 21.832 9.168 24 11.54 24h5.002C20.87 24 24 20.866 24 17s-3.13-8-7-8z"/></svg>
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
             <AboutSection djProfile={djProfile} />
        </section>
      </main>
       <footer className="py-8 text-center text-muted-foreground text-sm flex flex-col items-center justify-center gap-4">
        <Image src="/logo.png" alt="Logo GoDJ" width={100} height={33} className="brightness-0 invert" />
        <span>© {new Date().getFullYear()} - GODJ BY WABES - TODOS OS DIREITOS RESERVADOS</span>
      </footer>
    </div>
  );
}
