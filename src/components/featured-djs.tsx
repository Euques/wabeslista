'use client';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import type { NightclubProfile } from '@/types';
import { Loader2, MapPin, Calendar, ShieldCheck } from 'lucide-react';
import Image from 'next/image';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { ManagedImage } from './managed-image';
import { useClubs } from '@/hooks/use-clubs';
import { getSafeDate } from '@/lib/utils';
import { useMemo } from 'react';
import { Skeleton } from './ui/skeleton';

function ClubCardSkeleton() {
    return (
      <div className="flex flex-col space-y-3 h-full">
        <div className="relative">
            <Skeleton className="h-auto w-full aspect-[2/1] rounded-t-lg" />
            <div className="absolute inset-x-0 -bottom-16 flex justify-center">
                <Skeleton className="h-32 w-32 rounded-full border-4 border-card" />
            </div>
        </div>
        <div className="space-y-2 text-center flex flex-col items-center pt-20 flex-grow p-4">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
        </div>
      </div>
    );
}

function FeaturedClubCard({ club }: { club: NightclubProfile }) {
    const eventCount = club.eventCount || 0;
    return (
        <Link href={`/clubes/${club.slug}`} className="block group">
            <Card className="overflow-hidden bg-card h-full">
                <div className="relative aspect-[2/1]">
                    <ManagedImage
                        src={club.coverPhotoUrl || 'https://picsum.photos/seed/placeholder-lg/800/800'}
                        alt={club.name || 'Capa do Clube'}
                        fill
                        className="object-top object-contain"
                        data-ai-hint="club banner"
                    />
                     <div className="absolute inset-0 bg-gradient-to-t from-card to-transparent" />
                    <div className="absolute top-3 left-3 flex items-center gap-2">
                        {eventCount > 0 && (
                            <div className="flex items-center gap-1.5 bg-red-600/90 backdrop-blur-sm text-white font-bold text-xs px-2 py-1 rounded-full">
                                <Calendar className="w-4 h-4" />
                                <span>{eventCount}</span>
                            </div>
                        )}
                        {club.verified && (
                            <div className="flex items-center justify-center bg-blue-500/80 backdrop-blur-sm text-white font-bold text-xs p-1.5 rounded-full">
                                <ShieldCheck className="w-4 h-4" />
                            </div>
                        )}
                    </div>
                    <div className="absolute inset-x-0 -bottom-16 flex justify-center">
                        <Avatar className="h-32 w-32 border-4 border-card shadow-lg transition-transform duration-300 group-hover:scale-110">
                            <AvatarImage src={club.profilePictureUrl} data-ai-hint="club logo" />
                            <AvatarFallback>{club.name ? club.name.substring(0, 2) : 'CL'}</AvatarFallback>
                        </Avatar>
                    </div>
                </div>
                <CardContent className="p-4 pt-20 text-center">
                    <h3 className="text-2xl font-bold truncate text-white">{club.name || 'Clube sem nome'}</h3>
                    {club.location && (
                        <div className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground mt-1">
                            <MapPin className="w-4 h-4" />
                            <span className="truncate">{club.location}</span>
                        </div>
                    )}
                    {club.tags && club.tags.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-4 h-6 justify-center overflow-hidden">
                            {club.tags.slice(0, 3).map((tag) => (
                                <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
        </Link>
    );
}


function FeaturedClubsContent() {
    const { clubs, isLoading } = useClubs();
    
    const featuredClubs = useMemo(() => {
        if (!clubs) return [];
        // Filter for clubs who have updated their events, sort them by the most recent update, and take the top 6.
        return clubs
            .filter(club => club.lastEventUpdate)
            .sort((a, b) => {
                const timeA = getSafeDate(a.lastEventUpdate)?.getTime() || 0;
                const timeB = getSafeDate(b.lastEventUpdate)?.getTime() || 0;
                return timeB - timeA; // Sort descending
            })
            .slice(0, 6);
    }, [clubs]);
    
    return (
        <div className="space-y-8">
            <div className="text-center">
                <h2 className="text-3xl font-bold text-white tracking-wider font-headline">Clubes em Destaque</h2>
                <p className="text-md text-muted-foreground mt-1">
                    Conheça os locais que estão agitando a cena.
                </p>
            </div>

            {isLoading && (
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <ClubCardSkeleton />
                    <ClubCardSkeleton />
                    <ClubCardSkeleton />
                </div>
            )}
            {!isLoading && featuredClubs.length === 0 && (
                <p className="text-muted-foreground text-center py-10">Nenhum clube em destaque no momento.</p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {!isLoading && featuredClubs.map((club) => (club && <FeaturedClubCard key={club.id} club={club} />))}
            </div>
        </div>
    );
}


export function FeaturedClubs() {
    return <FeaturedClubsContent />
}
