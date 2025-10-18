'use client';

import { useParams } from 'next/navigation';
import { collection, query, where, limit } from 'firebase/firestore';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import type { DjProfile, Event } from '@/types';
import { Header } from '@/components/header';
import Image from 'next/image';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Instagram, Facebook, Music, Globe, Calendar, MapPin, Loader2, Link as LinkIcon, Twitter, Share2, CheckCircle, Ticket, ExternalLink, User as UserIcon, MessageCircle, Clock, Info } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { getSafeDate } from '@/lib/utils';
import { Separator } from '@/components/ui/separator';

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


function EventItem({ event }: { event: Event }) {
    if (!event) return null;

    const eventDate = getSafeDate(event.date);
    
    const dateParts = eventDate ? {
        dayOfWeek: formatDayOfWeek(eventDate),
        day: format(eventDate, 'dd'),
        month: format(eventDate, 'MMM', { locale: ptBR }).toUpperCase(),
    } : null;


    return (
        <Accordion type="single" collapsible className="w-full bg-zinc-800/50 rounded-lg hover:bg-zinc-800 transition-colors">
            <AccordionItem value={event.id} className="border-b-0">
                <AccordionTrigger className="p-4 w-full cursor-pointer hover:no-underline [&>svg]:hidden">
                     <div className="flex items-center justify-between gap-4 flex-1 min-w-0">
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
                            
                            <div className="border-l border-zinc-700 pl-4 min-w-0 text-left">
                                <h3 className="font-bold text-md sm:text-lg truncate">{event.title || 'Evento sem título'}</h3>
                                <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                                    <MapPin className="w-4 h-4 shrink-0" />
                                    <span className="truncate">{event.venue || 'Local não informado'}, {event.city || 'cidade não informada'}</span>
                                </div>
                            </div>
                        </div>
                        {event.url && (
                            <div className="bg-primary rounded-full h-10 w-10 flex items-center justify-center shrink-0 font-bold text-sm text-primary-foreground ml-2">
                                GO
                            </div>
                        )}
                    </div>
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-4 space-y-4">
                    <Separator className="bg-zinc-700" />
                    <div className="space-y-3 text-sm text-muted-foreground">
                         {eventDate && (
                            <div className="flex items-center gap-3">
                                <Clock className="w-4 h-4 text-primary" />
                                <span>{format(eventDate, "dd/MM/yyyy 'às' HH:mm'h'", { locale: ptBR })}</span>
                            </div>
                         )}
                        <div className="flex items-start gap-3">
                            <MapPin className="w-4 h-4 text-primary mt-0.5" />
                            <span>{event.address || 'Endereço não informado'}</span>
                        </div>
                         {event.description && (
                            <div className="flex items-start gap-3">
                                <Info className="w-4 h-4 text-primary mt-0.5" />
                                <p className="text-pretty">{event.description}</p>
                            </div>
                        )}
                    </div>
                     {event.url && (
                        <a href={event.url} target="_blank" rel="noopener noreferrer" className="w-full">
                            <Button className="w-full bg-red-600 hover:bg-red-700 text-white font-bold" size="lg">
                            GO - Ir para o link
                            <ExternalLink className="ml-2 h-4 w-4" />
                            </Button>
                        </a>
                     )}
                </AccordionContent>
            </AccordionItem>
        </Accordion>
    );
}

function EventSection({ djProfile }: { djProfile: DjProfile }) {
    const { firestore } = useFirebase();
    
    const eventsQuery = useMemoFirebase(() => {
        if (!firestore || !djProfile.id) return null;
        return query(collection(firestore, `djProfiles/${djProfile.id}/agenda`));
    }, [firestore, djProfile.id]);

    const { data: allEvents, isLoading } = useCollection<Event>(eventsQuery);

    const futureEvents = React.useMemo(() => {
        if (!allEvents) return [];
        const now = new Date();
        return allEvents
            .filter(Boolean) 
            .filter(event => {
                const eventDate = getSafeDate(event.date);
                return eventDate && eventDate >= now;
            })
            .sort((a, b) => {
                const dateA = getSafeDate(a.date);
                const dateB = getSafeDate(b.date);
                if (!dateA || !dateB) return 0;
                return dateA.getTime() - dateB.getTime();
            });
    }, [allEvents]);


    const eventCount = futureEvents?.length || 0;

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                <Calendar className="w-4 h-4" />
                <span>{eventCount} PRÓXIMO{eventCount !== 1 ? 'S' : ''} EVENTO{eventCount !== 1 ? 'S' : ''}</span>
            </div>
            {isLoading && (
                <div className="flex justify-center items-center h-40">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
            )}
            {!isLoading && (!futureEvents || futureEvents.length === 0) && (
                <p className="text-muted-foreground text-center py-10">Nenhum evento futuro agendado.</p>
            )}
            <div className="space-y-3">
                {futureEvents?.filter(Boolean).map((event) => <EventItem key={event.id} event={event} />)}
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
    const [pageUrl, setPageUrl] = useState('');

    useEffect(() => {
        if (typeof window !== 'undefined') {
            setPageUrl(window.location.href);
        }
    }, []);

    const handleShare = () => {
        if (navigator.share && pageUrl) {
            navigator.share({
                title: `Perfil de ${djProfile.name}`,
                text: `Confira o perfil e a agenda de ${djProfile.name} no GoDJ!`,
                url: pageUrl,
            }).catch((error) => console.log('Erro ao compartilhar', error));
        }
    };
    
    const canShare = typeof navigator !== 'undefined' && !!navigator.share;


    return (
        <Accordion type="single" collapsible defaultValue="item-1" className="w-full bg-zinc-900 rounded-lg border border-zinc-800">
            <AccordionItem value="item-1" className="border-b-0">
            <AccordionTrigger className="p-4 font-semibold text-md hover:no-underline">
                <div className="flex items-center gap-2">
                <UserIcon className="w-5 h-5"/>
                <span>SOBRE DJ {djProfile.name?.toUpperCase() || ''}</span>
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
                    <p className="text-muted-foreground max-w-prose">{djProfile.bio || 'Biografia não disponível.'}</p>

                    <div className="flex flex-wrap gap-2 mt-6 justify-center">
                        {djProfile.tags?.filter(Boolean).map((tag) => <Badge key={tag} variant="secondary">{tag}</Badge>)}
                    </div>
                </div>

                <div className="text-center space-y-4 pt-6 border-t border-zinc-800">
                    <h3 className="font-semibold text-sm text-muted-foreground tracking-wider">COMPARTILHE ESTE PERFIL</h3>
                    {pageUrl && <QRCode url={pageUrl} />}
                    <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto">
                        {djProfile.whatsapp && (
                            <a href={`https://wa.me/${djProfile.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="bg-zinc-800 hover:bg-zinc-700 transition-colors p-3 rounded-md flex items-center justify-center gap-2">
                                <MessageCircle className="h-5 w-5" />
                                <span>WhatsApp</span>
                            </a>
                        )}
                        {canShare && (
                            <button onClick={handleShare} className="bg-zinc-800 hover:bg-zinc-700 transition-colors p-3 rounded-md flex items-center justify-center gap-2">
                                <Share2 className="h-5 w-5" /> <span>Compartilhar</span>
                            </button>
                        )}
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
  const [year, setYear] = useState<number | null>(null);

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);


  const djProfileQuery = useMemoFirebase(() => {
    if (!firestore || !slug) return null;
    return query(collection(firestore, 'djProfiles'), where('slug', '==', slug as string), limit(1));
  }, [firestore, slug]);
  
  const { data: djProfiles, isLoading: isProfileLoading } = useCollection<DjProfile>(djProfileQuery);
  const djProfile = djProfiles?.[0];

  if (isProfileLoading || !djProfiles) {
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
                    alt={`Foto de capa de ${djProfile.name || 'DJ'}`}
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
                {djProfile.name || 'DJ sem nome'}
                 {djProfile.verified && (
                    <CheckCircle className="w-7 h-7 text-blue-500" />
                )}
            </h1>
             <p className="text-md sm:text-lg text-muted-foreground font-medium flex items-center justify-center gap-2">
                <MapPin className="w-4 h-4" /> {djProfile.location || 'Localização não informada'}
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
                {djProfile.socials?.twitter && (
                    <a href={djProfile.socials.twitter} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
                        <Twitter className="h-6 w-6" />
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
        {year && <span>© {year} - GODJ BY WABES - TODOS OS DIREITOS RESERVADOS</span>}
      </footer>
    </div>
  );
}

    