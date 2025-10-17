'use client';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, limit } from 'firebase/firestore';
import type { Event, DjProfile } from '@/types';
import { Calendar, Loader2, MapPin, Music } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import Link from 'next/link';
import React from 'react';

function AllEventsList() {
    const { firestore, isUserLoading } = useFirebase();

    const djsCollectionRef = useMemoFirebase(() => {
        if (!firestore || isUserLoading) return null;
        return query(collection(firestore, 'djProfiles'), limit(20));
    }, [firestore, isUserLoading]);

    const { data: djs, isLoading: isDjsLoading } = useCollection<DjProfile>(djsCollectionRef);

    if (isUserLoading || isDjsLoading) {
        return (
            <div className="flex justify-center items-center h-40">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
        );
    }
    
    if (!djs || djs.length === 0) {
        return <p className="text-muted-foreground text-center py-10">Nenhum DJ encontrado para listar eventos.</p>;
    }

    return (
        <div className="space-y-4">
            {djs.map(dj => (
                <DJEvents key={dj.id} dj={dj} />
            ))}
        </div>
    );
}

function DJEvents({ dj }: { dj: DjProfile }) {
    const { firestore } = useFirebase();
    
    const eventsCollectionRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(
            collection(firestore, `djProfiles/${dj.id}/agenda`),
            orderBy('date', 'asc')
        );
    }, [firestore, dj.id]);

    const { data: allEvents, isLoading } = useCollection<Event>(eventsCollectionRef);

    // Filter events to show only future ones, memoized to prevent re-calculation on every render
    const futureEvents = React.useMemo(() => {
        if (!allEvents) return [];
        const now = new Date();
        return allEvents.filter(event => {
            const eventDate = event.date && typeof event.date.toDate === 'function' ? event.date.toDate() : new Date(event.date);
            return eventDate >= now;
        });
    }, [allEvents]);


    if (isLoading || !futureEvents || futureEvents.length === 0) {
        return null; // Don't render anything if loading or no future events
    }
    
    return (
        <>
            {futureEvents.map(event => {
                 const eventDate = event.date && typeof event.date.toDate === 'function' ? event.date.toDate() : null;
                 if (!eventDate) return null;

                 return event.djSlug && (
                    <div key={event.id} className="grid grid-cols-[auto_1fr] gap-4 items-start">
                        <div className="text-center w-20">
                            <div className="bg-primary text-primary-foreground rounded-t-md p-1 text-xs font-bold">
                                {format(eventDate, 'MMM', { locale: ptBR }).toUpperCase()}
                            </div>
                            <div className="bg-muted rounded-b-md p-2 text-2xl font-bold">
                                {format(eventDate, 'd')}
                            </div>
                        </div>

                        <div className="bg-muted/30 p-4 rounded-md flex-1">
                            <div className="flex items-center gap-3 mb-2">
                                <Link href={`/djs/${dj.slug}`}>
                                    <Avatar className="h-10 w-10">
                                        <AvatarImage src={dj.profilePictureUrl} data-ai-hint="dj portrait" />
                                        <AvatarFallback>{dj.name?.substring(0, 2) || 'DJ'}</AvatarFallback>
                                    </Avatar>
                                </Link>
                                <div>
                                    <h3 className="font-bold text-lg">{event.title}</h3>
                                    <Link href={`/djs/${dj.slug}`} className="text-sm text-primary font-semibold hover:underline">
                                        {dj.name}
                                    </Link>
                                </div>
                            </div>
                            
                            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-4 gap-y-2 text-sm text-muted-foreground mt-2">
                                <div className="flex items-center gap-2">
                                    <Calendar className="w-4 h-4" />
                                    <span>{format(eventDate, "EEEE, HH:mm'h'", { locale: ptBR })}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <MapPin className="w-4 h-4" />
                                    <span>{event.venue}, {event.city}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Music className="w-4 h-4" />
                                    <span>{event.genre}</span>
                                </div>
                            </div>

                            {event.description && <p className="text-sm text-foreground/80 mt-3">{event.description}</p>}
                        </div>
                    </div>
                )}
            )}
        </>
    );
}

export function EventList() {
  return (
    <Card className="bg-card/80 backdrop-blur-sm border-white/10">
      <CardHeader>
        <CardTitle>Próximos Eventos</CardTitle>
        <CardDescription>Não perca as próximas apresentações.</CardDescription>
      </CardHeader>
      <CardContent>
        <AllEventsList />
      </CardContent>
    </Card>
  );
}
