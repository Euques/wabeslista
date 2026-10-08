'use client';

import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { Search, Calendar, X } from "lucide-react";
import type { Event } from "@/types";
import { FeaturedEventCard } from "@/components/featured-event-card";
import { useMemo, useState, useEffect } from "react";
import { SimpleEventCard } from "@/components/simple-event-card";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useEvents } from "@/hooks/use-events";
import { getDay } from "date-fns";
import { getSafeDate, cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

const EVENTS_PER_PAGE = 24;

const weekDays = [
    { label: 'DOM', mobileLabel: 'D', value: 0, fullName: 'DOMINGO' },
    { label: 'SEG', mobileLabel: 'S', value: 1, fullName: 'SEGUNDA' },
    { label: 'TER', mobileLabel: 'T', value: 2, fullName: 'TERÇA' },
    { label: 'QUA', mobileLabel: 'Q', value: 3, fullName: 'QUARTA' },
    { label: 'QUI', mobileLabel: 'Q', value: 4, fullName: 'QUINTA' },
    { label: 'SEX', mobileLabel: 'S', value: 5, fullName: 'SEXTA' },
    { label: 'SAB', mobileLabel: 'S', value: 6, fullName: 'SÁBADO' },
];

export function EventCardSkeleton() {
    return (
        <div className="flex flex-col space-y-3 h-full">
            <div className="relative">
                <Skeleton className="h-auto w-full aspect-[4/3] rounded-t-lg" />
                 <div className="absolute bottom-4 left-4 space-y-2">
                    <Skeleton className="h-6 w-40" />
                    <Skeleton className="h-4 w-24" />
                 </div>
            </div>
            <div className="flex items-center space-x-4 p-4">
                 <Skeleton className="h-12 w-12 flex-shrink-0" />
                <div className="space-y-2 flex-grow">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-1/2" />
                </div>
            </div>
        </div>
    );
}

function EventsPageContent() {
    const { events, isLoading } = useEvents();
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedDay, setSelectedDay] = useState<number | null>(null);
    const [visibleCount, setVisibleCount] = useState(EVENTS_PER_PAGE);
    const [mounted, setMounted] = useState(false);
    const [hostname, setHostname] = useState('');

    useEffect(() => {
        setMounted(true);
        if (typeof window !== 'undefined') {
            setHostname(window.location.hostname);
        }
    }, []);

    const filteredEvents = useMemo(() => {
        let results = events || [];

        if (searchTerm) {
            const lowercasedTerm = searchTerm.toLowerCase();
            results = results.filter(event => 
                event.title?.toLowerCase().includes(lowercasedTerm) ||
                event.venue?.toLowerCase().includes(lowercasedTerm) ||
                event.city?.toLowerCase().includes(lowercasedTerm) ||
                event.clubName?.toLowerCase().includes(lowercasedTerm)
            );
        }

        if (selectedDay !== null) {
            results = results.filter(event => {
                const eventDate = getSafeDate(event.date);
                if (!eventDate) return false;
                return getDay(eventDate) === selectedDay;
            });
        }
        
        return results;

    }, [events, searchTerm, selectedDay]);

    const eventCountText = useMemo(() => {
        const count = filteredEvents.length;
        if (selectedDay !== null) {
            const dayName = weekDays.find(d => d.value === selectedDay)?.fullName || '';
            const eventLabel = count === 1 ? 'EVENTO' : 'EVENTOS';
            return `${count} ${eventLabel} ${dayName}`;
        }
        const eventLabel = count === 1 ? 'PRÓXIMO EVENTO' : 'PRÓXIMOS EVENTOS';
        return `${count} ${eventLabel}`;
    }, [filteredEvents, selectedDay]);
    
    const { featuredEvents, otherEvents } = useMemo(() => {
        const featured: Event[] = [];
        const others: Event[] = [];
        
        if (filteredEvents) {
            filteredEvents.forEach(event => {
                // Featured are only those with flyers for the top carousel or if specifically marked
                // Here we treat everything as general if not in a special section
                if (event.flyerUrl) {
                    featured.push(event);
                } else {
                    others.push(event);
                }
            });
        }
        
        return { featuredEvents: featured, otherEvents: others };
    }, [filteredEvents]);

    const visibleOtherEvents = useMemo(() => {
        return otherEvents.slice(0, visibleCount);
    }, [otherEvents, visibleCount]);

    const handleLoadMore = () => {
        setVisibleCount(prev => prev + EVENTS_PER_PAGE);
    }
    
     const handleSearchChange = (term: string) => {
        setSearchTerm(term);
        setVisibleCount(EVENTS_PER_PAGE);
        setSelectedDay(null);
    };

    const handleDaySelect = (day: number | null) => {
        setSelectedDay(day);
        setVisibleCount(EVENTS_PER_PAGE);
        if (day !== null && searchTerm) {
            setSearchTerm('');
        }
    };

    return (
        <div className="flex flex-col min-h-screen bg-background">
            <Header />
            <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-12">
                <section>
                    <div className="text-center pt-16 md:pt-24 pb-8">
                        <h1 className="text-4xl md:text-6xl font-black tracking-tighter text-white uppercase bg-clip-text text-transparent bg-gradient-to-b from-white to-zinc-500">
                            Próximos Eventos
                        </h1>
                        <p className="mt-4 max-w-2xl mx-auto text-sm font-bold uppercase tracking-widest text-zinc-500">
                            Fique por dentro do que está rolando na cena.
                        </p>
                    </div>
                     <div className="max-w-lg mx-auto my-8 space-y-4">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                            <Input 
                                placeholder="Buscar por evento, local, cidade ou clube..."
                                className="pl-10 h-12 bg-zinc-900/50 border-white/5 rounded-full"
                                value={searchTerm}
                                onChange={(e) => handleSearchChange(e.target.value)}
                            />
                            {searchTerm && (
                                <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8"
                                    onClick={() => handleSearchChange('')}
                                >
                                    <X className="h-5 w-5 text-muted-foreground" />
                                </Button>
                            )}
                        </div>
                        <div className="flex flex-wrap justify-center gap-2">
                             <Button 
                                onClick={() => handleDaySelect(null)}
                                variant={selectedDay === null ? 'destructive' : 'secondary'}
                                size="sm"
                                className={cn(
                                    "rounded-full w-10 h-10 p-0",
                                    selectedDay !== null && "bg-zinc-900 hover:bg-zinc-800"
                                )}
                            >
                                <Calendar className="w-4 h-4" />
                            </Button>
                            {weekDays.map(day => (
                                <Button 
                                    key={day.value}
                                    onClick={() => handleDaySelect(day.value)}
                                    variant={selectedDay === day.value ? 'destructive' : 'secondary'}
                                    size="sm"
                                   className={cn(
                                        "rounded-full text-[10px] font-black h-10 w-10 sm:w-auto sm:px-4 uppercase tracking-widest", 
                                        selectedDay !== day.value && "bg-zinc-900 hover:bg-zinc-800"
                                    )}
                                >
                                    <span className="hidden sm:inline">{day.label}</span>
                                    <span className="sm:hidden">{day.mobileLabel}</span>
                                </Button>
                            ))}
                        </div>
                         <div className="flex items-center justify-center gap-2 text-[10px] font-black text-zinc-500 pt-2 uppercase tracking-[0.2em]">
                            <Calendar className="w-3 h-3" />
                            <span>{eventCountText}</span>
                        </div>
                    </div>
                </section>

                {isLoading && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        <EventCardSkeleton />
                        <EventCardSkeleton />
                        <EventCardSkeleton />
                    </div>
                )}

                {!isLoading && (!filteredEvents || filteredEvents.length === 0) && (
                    <div className="text-center py-20 px-4 rounded-3xl bg-zinc-900/20 border border-dashed border-zinc-800">
                        <Calendar className="w-12 h-12 text-zinc-800 mx-auto mb-4" />
                        <h3 className="text-xl font-black text-white uppercase tracking-tighter">
                            {searchTerm ? `Nenhum resultado para "${searchTerm}"` : 'Nenhum evento futuro encontrado.'}
                        </h3>
                        <p className="text-zinc-500 mt-2 text-xs font-bold uppercase tracking-widest">
                            Tente uma busca diferente ou mude o dia.
                        </p>
                    </div>
                )}
                
                {!isLoading && featuredEvents.length > 0 && (
                     <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {featuredEvents.map((event, index) => (
                           event && <FeaturedEventCard key={event.id || index} event={event} hostname={hostname} />
                        ))}
                    </div>
                )}

                {!isLoading && otherEvents.length > 0 && (
                    <div className="space-y-6 pt-12">
                        <div className="flex items-center gap-4">
                            <Separator className="flex-1 bg-zinc-800" />
                            <h3 className="text-center font-black text-zinc-500 tracking-[0.3em] text-[10px] uppercase">
                                {featuredEvents.length > 0 ? 'OUTROS EVENTOS' : 'EVENTOS'}
                            </h3>
                            <Separator className="flex-1 bg-zinc-800" />
                        </div>
                        
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                           {visibleOtherEvents.map((event) => (
                                event && <SimpleEventCard key={event.id} event={event} hostname={hostname} />
                            ))}
                        </div>
                        
                        {visibleCount < otherEvents.length && (
                            <div className="text-center pt-10">
                                <Button onClick={handleLoadMore} variant="outline" className="rounded-full px-8 uppercase text-[10px] font-black tracking-widest border-zinc-800">
                                    Carregar Mais
                                </Button>
                            </div>
                        )}
                    </div>
                )}
            </main>
            <Footer />
        </div>
    );
}

export default function EventosPage() {
    return (
        <EventsPageContent />
    );
}
