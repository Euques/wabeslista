'use client';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, query, limit, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import type { DjProfile, Event } from '@/types';
import { Loader2, MapPin, Calendar, ShieldCheck } from 'lucide-react';
import Image from 'next/image';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getSafeDate } from '@/lib/utils';

// Componente para o card de DJ em destaque (grande)
function FeaturedDjCard({ dj }: { dj: DjProfile }) {
    const eventCount = dj.events?.length || 0;
    return (
        <Link href={`/djs/${dj.slug}`} className="block group col-span-1 md:col-span-2">
            <Card className="overflow-hidden bg-zinc-900 border-zinc-800 h-full transition-all duration-300">
                <div className="relative">
                    <div className="relative h-56 w-full">
                        <Image
                            src={dj.coverPhotoUrl || 'https://picsum.photos/seed/placeholder-lg/800/400'}
                            alt={dj.name || 'Capa do DJ'}
                            fill
                            className="object-cover"
                            data-ai-hint="dj banner"
                        />
                         <div className="absolute inset-0 bg-gradient-to-t from-zinc-900 via-zinc-900/50 to-transparent" />
                        <div className="absolute top-3 right-3 flex items-center gap-2">
                            {dj.verified && (
                                <div className="flex items-center gap-1.5 bg-blue-500/80 backdrop-blur-sm text-white font-bold text-xs px-2 py-1 rounded-full">
                                    <ShieldCheck className="w-4 h-4" />
                                    <span>Verificado</span>
                                </div>
                            )}
                            {eventCount > 0 && (
                                <div className="flex items-center gap-1.5 bg-red-600/90 backdrop-blur-sm text-white font-bold text-xs px-2 py-1 rounded-full">
                                    <Calendar className="w-4 h-4" />
                                    <span>{eventCount}</span>
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="absolute inset-x-0 -bottom-16 flex justify-center">
                        <Avatar className="h-32 w-32 border-4 border-zinc-900 shadow-lg transition-transform duration-300 group-hover:scale-110">
                            <AvatarImage src={dj.profilePictureUrl} data-ai-hint="dj portrait" />
                            <AvatarFallback>{dj.name ? dj.name.substring(0, 2) : 'DJ'}</AvatarFallback>
                        </Avatar>
                    </div>
                </div>
                <CardContent className="p-4 pt-20 text-center">
                    <h3 className="text-2xl font-bold truncate text-white">{dj.name || 'DJ sem nome'}</h3>
                    {dj.location && (
                        <div className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground mt-1">
                            <MapPin className="w-4 h-4" />
                            <span className="truncate">{dj.location}</span>
                        </div>
                    )}
                    {dj.tags && dj.tags.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-4 h-6 justify-center overflow-hidden">
                            {dj.tags.slice(0, 4).map((tag) => (
                                <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
        </Link>
    );
}

// Componente para os outros DJs (cards pequenos)
function OtherDjItem({ dj }: { dj: DjProfile }) {
    const eventCount = dj.events?.length || 0;

    return (
        <Link key={dj.id} href={`/djs/${dj.slug}`} className="block group">
            <Card className="overflow-hidden bg-zinc-900 border-zinc-800 h-full transition-all duration-300 flex flex-col">
                <div className="relative">
                    <div className="relative h-32 w-full">
                        <Image
                            src={dj.coverPhotoUrl || 'https://picsum.photos/seed/placeholder/400/200'}
                            alt={dj.name || 'Capa do DJ'}
                            fill
                            className="object-cover"
                            data-ai-hint="dj banner"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-zinc-900 to-transparent" />
                    </div>
                    <div className="absolute inset-x-0 -bottom-10 flex justify-center">
                        <Avatar className="h-20 w-20 border-4 border-zinc-900 shadow-lg transition-transform duration-300 group-hover:scale-110">
                            <AvatarImage src={dj.profilePictureUrl} data-ai-hint="dj portrait" />
                            <AvatarFallback>{dj.name ? dj.name.substring(0, 2) : 'DJ'}</AvatarFallback>
                        </Avatar>
                    </div>
                </div>
                <CardContent className="p-3 pt-12 text-center flex-grow flex flex-col justify-between">
                    <div>
                        <h3 className="text-lg font-bold truncate text-white flex items-center justify-center gap-1.5">
                            {dj.name || 'DJ sem nome'}
                            {dj.verified && <ShieldCheck className="w-5 h-5 text-blue-500 shrink-0" />}
                        </h3>
                        {dj.location && (
                            <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground mt-1">
                                <MapPin className="w-3 h-3" />
                                <span className="truncate">{dj.location}</span>
                            </div>
                        )}
                    </div>
                     <div className="flex justify-center items-center mt-3">
                        {eventCount > 0 && (
                            <div className="flex items-center gap-1.5 bg-red-600/90 text-white font-bold text-xs px-2 py-1 rounded-full">
                                <Calendar className="w-3 h-3" />
                                <span>{eventCount}</span>
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>
        </Link>
    )
}

export function FeaturedDjs() {
    const firestore = useFirestore();
    const [djsWithEvents, setDjsWithEvents] = useState<DjProfile[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const djsCollectionRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'djProfiles'), limit(12));
    }, [firestore]);

    const { data: djs, isLoading: isDjsLoading } = useCollection<DjProfile>(djsCollectionRef);

    useEffect(() => {
        if (isDjsLoading || !djs || !firestore) return;

        const fetchEventsForAllDjs = async () => {
            const now = new Date();
            const djsWithEventCounts = await Promise.all(
                djs.map(async (dj) => {
                    const agendaColRef = collection(firestore, `djProfiles/${dj.id}/agenda`);
                    const agendaQuery = query(agendaColRef, orderBy('date', 'asc'));
                    const snapshot = await getDocs(agendaQuery);
                    
                    const futureEvents = snapshot.docs
                        .map(doc => ({ ...doc.data() } as Event))
                        .filter(event => {
                            const eventDate = getSafeDate(event.date);
                            return eventDate && eventDate >= now;
                        });

                    return { ...dj, events: futureEvents };
                })
            );

            // Ordena os DJs com base na contagem de eventos, do maior para o menor
            djsWithEventCounts.sort((a, b) => (b.events?.length || 0) - (a.events?.length || 0));
            
            setDjsWithEvents(djsWithEventCounts);
            setIsLoading(false);
        };

        fetchEventsForAllDjs();
    }, [djs, isDjsLoading, firestore]);
    
    const showLoading = isLoading || isDjsLoading;

    // Separa o DJ em destaque dos outros
    const featuredDj = djsWithEvents.length > 0 ? djsWithEvents[0] : null;
    const otherDjs = djsWithEvents.length > 1 ? djsWithEvents.slice(1) : [];

    return (
        <div className="space-y-8">
            <div className="text-center">
                <h2 className="text-3xl font-bold text-white tracking-wider font-headline">DJs em Destaque</h2>
                <p className="text-md text-muted-foreground mt-1">
                    Conheça os artistas que estão agitando a cena.
                </p>
            </div>

            {showLoading && (
                <div className="flex justify-center items-center h-40">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
            )}
            {!showLoading && djsWithEvents.length === 0 && (
                <p className="text-muted-foreground text-center py-10">Nenhum DJ encontrado. Seja o primeiro a se cadastrar!</p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {featuredDj && <FeaturedDjCard dj={featuredDj} />}
                {otherDjs.map((dj) => (dj && <OtherDjItem key={dj.id} dj={dj} />))}
            </div>
        </div>
    );
}