'use client';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, query, limit, getDocs, orderBy, where } from 'firebase/firestore';
import type { DjProfile, Event } from '@/types';
import { Loader2, MapPin, Calendar, ShieldCheck } from 'lucide-react';
import Image from 'next/image';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getSafeDate } from '@/lib/utils';
import { Separator } from './ui/separator';

function FeaturedDjCard({ dj }: { dj: DjProfile }) {
    const eventCount = dj.events?.length || 0;
    return (
        <Link href={`/djs/${dj.slug}`} className="block group">
            <Card className="overflow-hidden bg-card border-none h-full">
                <div className="relative">
                    <div className="relative h-40 w-full">
                        <Image
                            src={dj.coverPhotoUrl || 'https://picsum.photos/seed/placeholder-lg/800/400'}
                            alt={dj.name || 'Capa do DJ'}
                            fill
                            className="object-cover"
                            data-ai-hint="dj banner"
                        />
                         <div className="absolute inset-0 bg-gradient-to-t from-card to-transparent" />
                        <div className="absolute top-3 right-3 flex items-center gap-2">
                             {dj.verified && (
                                <div className="flex items-center justify-center bg-blue-500/80 backdrop-blur-sm text-white font-bold text-xs p-1.5 rounded-full">
                                    <ShieldCheck className="w-4 h-4" />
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
                        <Avatar className="h-32 w-32 border-4 border-card shadow-lg transition-transform duration-300 group-hover:scale-110">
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
                            {dj.tags.slice(0, 3).map((tag) => (
                                <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
        </Link>
    );
}

function OtherDjItem({ dj }: { dj: DjProfile }) {
    const eventCount = dj.events?.length || 0;
    return (
        <Card className="bg-card border-none hover:bg-zinc-800/50">
            <Link href={`/djs/${dj.slug}`} className="block group p-3">
                <div className="flex items-center gap-4">
                    <Avatar className="h-14 w-14 border-2 border-zinc-700">
                        <AvatarImage src={dj.profilePictureUrl} data-ai-hint="dj portrait" />
                        <AvatarFallback>{dj.name ? dj.name.substring(0, 2) : 'DJ'}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                            <h4 className="font-bold truncate text-white">{dj.name || 'DJ sem nome'}</h4>
                            {dj.verified && <ShieldCheck className="w-4 h-4 text-blue-500 shrink-0" />}
                        </div>
                        {dj.location && (
                            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                <MapPin className="w-3 h-3" />
                                <span className="truncate">{dj.location}</span>
                            </div>
                        )}
                    </div>
                    {eventCount > 0 && (
                        <div className="flex items-center gap-1.5 bg-red-600 text-white font-bold text-xs px-2 py-1 rounded-full shrink-0">
                            <Calendar className="w-4 h-4" />
                            <span>{eventCount}</span>
                        </div>
                    )}
                </div>
            </Link>
        </Card>
    )
}

export function FeaturedDjs() {
    const firestore = useFirestore();
    const [djsWithEvents, setDjsWithEvents] = useState<DjProfile[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const djsCollectionRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'djProfiles'), limit(20));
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
                            if (!eventDate) return false;
                            const eventEndTime = new Date(eventDate.getTime() + 6 * 60 * 60 * 1000); // Adiciona 6 horas
                            return eventEndTime >= now;
                        });

                    return { ...dj, events: futureEvents, verified: dj.verified ?? false };
                })
            );

            djsWithEventCounts.sort((a, b) => {
                const aEvents = a.events?.length || 0;
                const bEvents = b.events?.length || 0;
                if (bEvents !== aEvents) {
                    return bEvents - aEvents;
                }
                if(b.verified && !a.verified) return 1;
                if(!b.verified && a.verified) return -1;
                return 0; // Mantém a ordem original se tudo for igual
            });
            
            setDjsWithEvents(djsWithEventCounts);
            setIsLoading(false);
        };

        fetchEventsForAllDjs();
    }, [djs, isDjsLoading, firestore]);
    
    const showLoading = isLoading || isDjsLoading;

    const featuredDjs = djsWithEvents.slice(0, 6);
    const otherDjs = djsWithEvents.slice(6);
    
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

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {featuredDjs.map((dj) => (dj && <FeaturedDjCard key={dj.id} dj={dj} />))}
            </div>

            {otherDjs.length > 0 && (
                <div className="space-y-4 pt-8">
                    <div className="flex items-center gap-4">
                        <Separator className="flex-1 bg-zinc-700" />
                        <h3 className="text-center font-semibold text-muted-foreground tracking-widest text-sm">OUTROS DJS NA PLATAFORMA</h3>
                         <Separator className="flex-1 bg-zinc-700" />
                    </div>
                     <div className="space-y-2">
                        {otherDjs.map(dj => (
                            dj && <OtherDjItem key={dj.id} dj={dj} />
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
