'use client';

import { Header } from "@/components/header";
import { Loader2, Calendar, Search, X } from "lucide-react";
import Image from 'next/image';
import type { Event } from "@/types";
import { EventListLoader } from "@/components/event-list-loader";
import { FeaturedEventCard } from "@/components/featured-event-card";
import { useMemo, useState } from "react";
import { SimpleEventCard } from "@/components/simple-event-card";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const EVENTS_PER_PAGE = 18;

function EventsPageContent({ events, isLoading }: { events: Event[], isLoading: boolean }) {
    const [searchTerm, setSearchTerm] = useState('');
    const [visibleCount, setVisibleCount] = useState(EVENTS_PER_PAGE);

    const { eventsWithFlyer, eventsWithoutFlyer } = useMemo(() => {
        const withFlyer: Event[] = [];
        const withoutFlyer: Event[] = [];
        events.forEach(event => {
            if (event.flyerUrl) {
                withFlyer.push(event);
            } else {
                withoutFlyer.push(event);
            }
        });
        return { eventsWithFlyer: withFlyer, eventsWithoutFlyer: withoutFlyer };
    }, [events]);

    const filteredEventsWithoutFlyer = useMemo(() => {
        if (!searchTerm) return eventsWithoutFlyer;
        const lowercasedTerm = searchTerm.toLowerCase();
        return eventsWithoutFlyer.filter(event => 
            event.title?.toLowerCase().includes(lowercasedTerm) ||
            event.venue?.toLowerCase().includes(lowercasedTerm) ||
            event.city?.toLowerCase().includes(lowercasedTerm) ||
            event.djName?.toLowerCase().includes(lowercasedTerm)
        );
    }, [eventsWithoutFlyer, searchTerm]);
    
    const visibleEventsWithoutFlyer = useMemo(() => {
        return filteredEventsWithoutFlyer.slice(0, visibleCount);
    }, [filteredEventsWithoutFlyer, visibleCount]);


    return (
        <div className="flex flex-col min-h-screen bg-background">
            <Header />
            <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-12">
                <section>
                    <div className="text-center pt-16 md:pt-24 pb-8">
                        <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-white sm:text-6xl bg-clip-text text-transparent bg-gradient-to-b from-white to-neutral-400">
                            Próximos Eventos
                        </h1>
                        <p className="mt-4 max-w-2xl mx-auto text-lg leading-8 text-muted-foreground">
                            Fique por dentro do que está rolando na cena.
                        </p>
                    </div>
                </section>

                {isLoading && (
                    <div className="flex justify-center items-center h-40">
                        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                    </div>
                )}

                {!isLoading && events.length === 0 && (
                    <div className="text-center py-10 px-4 rounded-lg bg-card border border-border">
                        <Calendar className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                        <h3 className="text-xl font-semibold text-white">Nenhum evento futuro encontrado.</h3>
                        <p className="text-muted-foreground mt-2">Volte em breve para conferir as novidades!</p>
                    </div>
                )}
                
                {!isLoading && eventsWithFlyer.length > 0 && (
                     <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {eventsWithFlyer.map((event, index) => (
                           event && <FeaturedEventCard key={event.id || index} event={event} />
                        ))}
                    </div>
                )}

                {!isLoading && eventsWithoutFlyer.length > 0 && (
                    <div className="space-y-4 pt-8">
                        <div className="flex items-center gap-4">
                            <Separator className="flex-1 bg-zinc-700" />
                            <h3 className="text-center font-semibold text-muted-foreground tracking-widest text-sm">OUTROS EVENTOS</h3>
                            <Separator className="flex-1 bg-zinc-700" />
                        </div>
                        
                        <div className="relative max-w-lg mx-auto">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                            <Input 
                                placeholder="Buscar em outros eventos..."
                                className="pl-10 h-11"
                                value={searchTerm}
                                onChange={(e) => {
                                    setSearchTerm(e.target.value);
                                    setVisibleCount(EVENTS_PER_PAGE); // Reset pagination on new search
                                }}
                            />
                            {searchTerm && (
                                <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8"
                                    onClick={() => setSearchTerm('')}
                                >
                                    <X className="h-5 w-5 text-muted-foreground" />
                                </Button>
                            )}
                        </div>
                        
                        {filteredEventsWithoutFlyer.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                               {visibleEventsWithoutFlyer.map((event) => (
                                    event && <SimpleEventCard key={event.id} event={event} />
                                ))}
                            </div>
                        ) : (
                            <p className="text-muted-foreground text-center py-10">
                                Nenhum evento encontrado para "{searchTerm}".
                            </p>
                        )}
                        
                        {visibleCount < filteredEventsWithoutFlyer.length && (
                            <div className="text-center pt-8">
                                <Button onClick={() => setVisibleCount(prev => prev + EVENTS_PER_PAGE)}>
                                    Carregar Mais
                                </Button>
                            </div>
                        )}
                    </div>
                )}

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


export default function EventosPage() {
    return (
        <EventListLoader>
            {({ events, isLoading }) => (
                <EventsPageContent events={events} isLoading={isLoading} />
            )}
        </EventListLoader>
    );
}
