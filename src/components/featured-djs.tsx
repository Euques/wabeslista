'use client';
import { useClubs } from '@/hooks/use-clubs';
import { getSafeDate } from '@/lib/utils';
import { useMemo } from 'react';
import { ClubCard, ClubCardSkeleton } from './club-cards';

function FeaturedClubsContent() {
    const { clubs, isLoading } = useClubs();
    
    const featuredClubs = useMemo(() => {
        if (!clubs) return [];
        // Filtramos apenas clubes ativos e com atualizações recentes
        return clubs
            .filter(club => club.isActive !== false && club.lastEventUpdate)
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
                {!isLoading && featuredClubs.map((club) => (club && <ClubCard key={club.id} club={club} />))}
            </div>
        </div>
    );
}


export function FeaturedClubs() {
    return <FeaturedClubsContent />
}
