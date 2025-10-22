'use client';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel"
import Autoplay from "embla-carousel-autoplay"
import type { Event } from '@/types';
import { Loader2 } from 'lucide-react';
import { EventListLoader } from './event-list-loader';
import { FeaturedEventCard } from './featured-event-card';
import { Button } from "./ui/button";
import Link from "next/link";
import { ArrowRight } from "lucide-react";


const MAX_EVENTS = 10;

function FeaturedEventsContent({ events, isLoading }: { events: Event[], isLoading: boolean }) {
    // Filter for events that have a flyerUrl and then slice
    const featuredEvents = events.filter(event => event.flyerUrl).slice(0, MAX_EVENTS);
    
    return (
        <div className="space-y-8">
            <div className="text-center">
                <h2 className="text-3xl font-bold text-white tracking-wider font-headline">Próximos Eventos</h2>
                <p className="text-md text-muted-foreground mt-1">
                    Fique por dentro do que está rolando na cena.
                </p>
            </div>

            {isLoading && (
                <div className="flex justify-center items-center h-40">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
            )}

            {!isLoading && featuredEvents.length === 0 && (
                <p className="text-muted-foreground text-center py-10">Nenhum evento com flyer encontrado.</p>
            )}

            {!isLoading && featuredEvents.length > 0 && (
                <Carousel
                    opts={{
                        align: "start",
                        loop: featuredEvents.length > 3,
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
                                <FeaturedEventCard event={event} />
                            </CarouselItem>
                        ))}
                    </CarouselContent>
                    <CarouselPrevious className="hidden sm:flex" />
                    <CarouselNext className="hidden sm:flex" />
                </Carousel>
            )}
            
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
    return (
        <EventListLoader>
            {({ events, isLoading }) => (
                <FeaturedEventsContent events={events} isLoading={isLoading} />
            )}
        </EventListLoader>
    )
}
