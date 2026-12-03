'use client';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import type { NightclubProfile } from '@/types';
import { Loader2, MapPin, Calendar, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { Separator } from './ui/separator';
import { useClubs } from '@/hooks/use-clubs';
import { getClubUrl } from '@/lib/utils';
import { useState, useEffect } from 'react';

function OtherClubItem({ club, hostname }: { club: NightclubProfile, hostname: string }) {
    const eventCount = club.eventCount || 0;
    const clubUrl = getClubUrl(club, hostname);

    return (
        <Card className="bg-card hover:bg-zinc-800/50">
            <Link href={clubUrl} className="block group p-3">
                <div className="flex items-center gap-4">
                    <Avatar className="h-14 w-14 border-2 border-zinc-700">
                        <AvatarImage src={club.profilePictureUrl} data-ai-hint="club logo" />
                        <AvatarFallback>{club.name ? club.name.substring(0, 2) : 'CL'}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                            {club.verified && <ShieldCheck className="w-4 h-4 text-blue-500 shrink-0" />}
                            <h4 className="font-bold truncate text-white">{club.name || 'Clube sem nome'}</h4>
                        </div>
                        {club.location && (
                            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                <MapPin className="w-3 h-3" />
                                <span className="truncate">{club.location}</span>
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

function OtherClubsContent() {
    const { clubs, isLoading } = useClubs();
    const [mounted, setMounted] = useState(false);
    const [hostname, setHostname] = useState('');

    useEffect(() => {
        setMounted(true);
        setHostname(window.location.hostname);
    }, []);
    
    const activeClubs = (clubs || []).filter(club => club.isActive !== false);
    const clubsWithUpdates = activeClubs.filter(club => club.lastEventUpdate);
    const clubsWithoutUpdates = activeClubs.filter(club => !club.lastEventUpdate);
    
    const otherClubs = [...clubsWithUpdates.slice(6), ...clubsWithoutUpdates];
    
    if (isLoading || otherClubs.length === 0) {
        return null;
    }
    
    return (
        <div className="space-y-4 pt-8">
            <div className="flex items-center gap-4">
                <Separator className="flex-1 bg-zinc-700" />
                <h3 className="text-center font-semibold text-muted-foreground tracking-[0.06em] text-sm">OUTROS CLUBES NA PLATAFORMA</h3>
                    <Separator className="flex-1 bg-zinc-700" />
            </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {mounted && otherClubs.map(club => (
                    club && <OtherClubItem key={club.id} club={club} hostname={hostname} />
                ))}
            </div>
        </div>
    );
}

export function OtherClubs() {
    return <OtherClubsContent />;
}