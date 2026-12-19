'use client';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  CarouselDots
} from "@/components/ui/carousel"
import Autoplay from "embla-carousel-autoplay"
import type { Event } from '@/types';
import { Loader2 } from 'lucide-react';
import { useEvents } from '@/hooks/use-events';
import { FeaturedEventCard } from './featured-event-card';
import { Button } from "./ui/button";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EventCardSkeleton } from "@/app/eventos/page";
import { useState, useEffect, useMemo } from "react";
import { SimpleEventCard } from "./simple-event-card";
import { useNow } from "@/hooks/use-now";
import { brtDayKey, eventDayStatus, getSafeDate, isEventOver } from "@/lib/utils";

/** "SÁB 19 DEZ" do dia de hoje (+offset), no horário de Brasília */
function dayLabel(now: Date | null | undefined, offset: number) {
    if (!now) return '';
    const d = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
    const day = d.toLocaleDateString('pt-BR', { day: 'numeric', timeZone: 'America/Sao_Paulo' });
    const month = d.toLocaleDateString('pt-BR', { month: 'short', timeZone: 'America/Sao_Paulo' }).replace('.', '').toUpperCase();
    const week = d.toLocaleDateString('pt-BR', { weekday: 'short', timeZone: 'America/Sao_Paulo' }).replace('.', '').toUpperCase();
    return week + ' ' + day + ' ' + month;
}


const MAX_EVENTS = 10;

function FeaturedEventsContent() {
    const { events, isLoading } = useEvents();
    const [hostname, setHostname] = useState('');

    useEffect(() => {
        setHostname(window.location.hostname);
    }, []);
    
    // Filter for events that have a flyerUrl and then slice
    const featuredEvents = (events || []).filter(event => event.flyerUrl).slice(0, MAX_EVENTS);

    // Festas de todas as casas hoje (inclusive as que já estão rolando) e amanhã, no horário de Brasília
    const now = useNow();
    const { today, tomorrow } = useMemo(() => {
        if (!now) return { today: [] as Event[], tomorrow: [] as Event[] };
        const todayKey = brtDayKey(now);
        const tomorrowKey = brtDayKey(new Date(now.getTime() + 24 * 60 * 60 * 1000));
        const today: Event[] = [];
        const tomorrow: Event[] = [];
        for (const e of events || []) {
            const start = getSafeDate(e.date);
            if (!start || isEventOver(e, now)) continue;
            const key = brtDayKey(start);
            if (eventDayStatus(e, now) || key === todayKey) today.push(e);
            else if (key === tomorrowKey) tomorrow.push(e);
        }
        return { today, tomorrow };
    }, [events, now]);
    
    return (
        <div className="space-y-8">
            <div className="text-center">
                <h2 className="text-3xl font-bold text-white tracking-wider font-headline">Próximos Eventos</h2>
                <p className="text-md text-muted-foreground mt-1">
                    Fique por dentro do que está rolando na cena.
                </p>
            </div>

            {isLoading ? (
                 <Carousel
                    opts={{
                        align: "start",
                    }}
                    className="w-full"
                >
                    <CarouselContent className="-ml-4">
                        {Array.from({ length: 6 }).map((_, index) => (
                            <CarouselItem key={`skeleton-${index}`} className="md:basis-1/2 lg:basis-1/3 pl-4">
                                <EventCardSkeleton />
                            </CarouselItem>
                        ))}
                    </CarouselContent>
                </Carousel>
            ) : !isLoading && featuredEvents.length === 0 ? (
                 <div className="text-center py-10 px-4 rounded-lg bg-card">
                    <p className="text-muted-foreground">Nenhum evento com flyer encontrado no momento.</p>
                </div>
            ) : (
                <Carousel
                    opts={{
                        align: "start",
                    }}
                    plugins={[
                        Autoplay({
                          delay: 5000,
                        }),
                      ]}
                    className="w-full"
                >
                    <CarouselContent className="-ml-4">
                        {featuredEvents.map((event, index) => (
                           event && <CarouselItem key={event.id || index} className="md:basis-1/2 lg:basis-1/3 pl-4">
                                <FeaturedEventCard event={event} hostname={hostname} />
                            </CarouselItem>
                        ))}
                    </CarouselContent>
                    <CarouselPrevious className="hidden sm:flex" />
                    <CarouselNext className="hidden sm:flex" />
                    <CarouselDots className="pt-4" />
                </Carousel>
            )}

            {/* Abaixo do destaque: o que tem hoje e amanhã em todas as casas (mesmo card da página do evento) */}
            {[{ title: 'Hoje', date: dayLabel(now, 0), list: today }, { title: 'Amanhã', date: dayLabel(now, 1), list: tomorrow }].filter(g => g.list.length > 0).map(g => (
                <section key={g.title} className="space-y-3">
                    <div className="flex items-baseline justify-between gap-3 px-1 text-[13px] font-black uppercase leading-none tracking-[0.08em] text-white">
                        <h3><span className={g.title === 'Hoje' ? 'text-red-500' : undefined}>{g.title}</span>{g.date && <span className="ml-2 font-normal">{g.date}</span>}</h3>
                        <span>{g.list.length}</span>
                    </div>
                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                        {g.list.map(e => <SimpleEventCard key={e.id} event={e} hostname={hostname} showChevron clubLogo />)}
                    </div>
                </section>
            ))}

            <div className="text-center pt-4">
                <Link href="/eventos">
                    <Button variant="secondary">
                        Ver todos os eventos
                        <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                </Link>
            </div>
        </div>
    );
}

export function FeaturedEvents() {
    return <FeaturedEventsContent />;
}
