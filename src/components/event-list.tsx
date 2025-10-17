'use client';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import type { Event } from '@/types';
import { Calendar, Loader2, MapPin, Music } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import Link from 'next/link';

export function EventList() {
  const { firestore, isUserLoading } = useFirebase();

  const eventsCollectionRef = useMemoFirebase(() => {
    if (!firestore || isUserLoading) return null;
    return query(collection(firestore, 'events'), orderBy('date', 'asc'));
  }, [firestore, isUserLoading]);

  const { data: events, isLoading: isEventsLoading } = useCollection<Event>(eventsCollectionRef);
  
  const showLoading = isUserLoading || isEventsLoading;

  return (
    <Card className="bg-card/80 backdrop-blur-sm border-white/10">
      <CardHeader>
        <CardTitle>Próximos Eventos</CardTitle>
        <CardDescription>Não perca as próximas apresentações.</CardDescription>
      </CardHeader>
      <CardContent>
        {showLoading && (
            <div className="flex justify-center items-center h-40">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
        )}
        {!showLoading && events && events.length === 0 && (
          <p className="text-muted-foreground text-center py-10">Nenhum evento agendado. Volte em breve!</p>
        )}
        <div className="space-y-6">
          {events?.map((event) => (
            event.djSlug && ( // <-- Added guard clause
              <div key={event.id} className="grid grid-cols-[auto_1fr] gap-4 items-start">
                <div className="text-center w-20">
                  <div className="bg-primary text-primary-foreground rounded-t-md p-1 text-xs font-bold">
                      {format(new Date(event.date), 'MMM', { locale: ptBR }).toUpperCase()}
                  </div>
                  <div className="bg-muted rounded-b-md p-2 text-2xl font-bold">
                      {format(new Date(event.date), 'd')}
                  </div>
                </div>

                <div className="bg-muted/30 p-4 rounded-md flex-1">
                  <div className="flex items-center gap-3 mb-2">
                      <Link href={`/djs/${event.djSlug}`}>
                          <Avatar className="h-10 w-10">
                              <AvatarImage src={event.djProfilePictureUrl} data-ai-hint="dj portrait" />
                              <AvatarFallback>{event.djName?.substring(0, 2) || 'DJ'}</AvatarFallback>
                          </Avatar>
                      </Link>
                      <div>
                          <h3 className="font-bold text-lg">{event.title}</h3>
                          <Link href={`/djs/${event.djSlug}`} className="text-sm text-primary font-semibold hover:underline">
                              {event.djName}
                          </Link>
                      </div>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-4 gap-y-2 text-sm text-muted-foreground mt-2">
                      <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4" />
                          <span>{format(new Date(event.date), "EEEE, HH:mm'h'", { locale: ptBR })}</span>
                      </div>
                       <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4" />
                          <span>{event.location}</span>
                      </div>
                       <div className="flex items-center gap-2">
                          <Music className="w-4 h-4" />
                          <span>{event.genre}</span>
                      </div>
                  </div>

                  {event.description && <p className="text-sm text-foreground/80 mt-3">{event.description}</p>}
                </div>
              </div>
            )
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
