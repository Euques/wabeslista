'use client';
import { Loader2 } from 'lucide-react';
import { Separator } from './ui/separator';
import { useClubs } from '@/hooks/use-clubs';
import { useState, useEffect } from 'react';
import { CompactClubCard } from './club-cards';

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
                    club && <CompactClubCard key={club.id} club={club} hostname={hostname} />
                ))}
            </div>
        </div>
    );
}

export function OtherClubs() {
    return <OtherClubsContent />;
}