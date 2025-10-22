
'use client';

import { Header } from "@/components/header";
import { Loader2 } from "lucide-react";
import Image from 'next/image';
import type { Event } from "@/types";
import { EventListLoader } from "@/components/event-list-loader";
import { FeaturedEventCard } from "@/components/featured-event-card";

function EventsPageContent({ events, isLoading }: { events: Event[], isLoading: boolean }) {
    return (
        <div className="flex flex-col min-h-screen bg-background">
            <Header />
            <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-12">
                <section>
                    <div className="text-center py-16 md:py-24">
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
                    <p className="text-muted-foreground text-center py-10">Nenhum evento futuro encontrado.</p>
                )}

                {!isLoading && events.length > 0 && (
                     <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {events.map((event, index) => (
                           event && <FeaturedEventCard key={event.id || index} event={event} />
                        ))}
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
