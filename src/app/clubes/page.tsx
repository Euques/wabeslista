'use client';

import { useEffect, useState, useMemo } from 'react';
import type { NightclubProfile } from '@/types';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { useClubs } from '@/hooks/use-clubs'; 
import { cn } from '@/lib/utils';
import { ClubCard, ClubCardSkeleton, CompactClubCard, TagChipsSkeleton } from '@/components/club-cards';

const INITIAL_LOAD = 15;
const LOAD_MORE_COUNT = 16;

export default function ClubsPage() {
    const { clubs: allClubs, isLoading } = useClubs();
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedTag, setSelectedTag] = useState<string | null>(null);
    const [visibleCount, setVisibleCount] = useState(INITIAL_LOAD);
    const [mounted, setMounted] = useState(false);
    const [hostname, setHostname] = useState('');

    useEffect(() => {
        setMounted(true);
        setHostname(window.location.hostname);
    }, []);
    
    const activeClubs = useMemo(() => {
        return allClubs.filter(club => club.isActive !== false);
    }, [allClubs]);

    const allTags = useMemo(() => {
        const tagCounts = new Map<string, number>();
        activeClubs.forEach(club => {
            club.tags?.forEach(tag => {
                if (tag) {
                   tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
                }
            });
        });
        
        return Array.from(tagCounts.entries())
            .sort(([, countA], [, countB]) => countB - countA)
            .map(([tag]) => tag);

    }, [activeClubs]);

    const filteredClubs = useMemo(() => {
        return activeClubs.filter(club => {
            const lowercasedTerm = searchTerm.toLowerCase();
            const matchesSearchTerm = !searchTerm ||
                club.name?.toLowerCase().includes(lowercasedTerm) ||
                club.location?.toLowerCase().includes(lowercasedTerm);
            
            const matchesTag = !selectedTag || club.tags?.includes(selectedTag);

            return matchesSearchTerm && matchesTag;
        });
    }, [activeClubs, searchTerm, selectedTag]);

    useEffect(() => {
        setVisibleCount(INITIAL_LOAD);
    }, [searchTerm, selectedTag]);
    
    const visibleClubs = useMemo(() => {
        return filteredClubs.slice(0, visibleCount);
    }, [filteredClubs, visibleCount]);

    const featuredClubs = visibleClubs.slice(0, 3);
    const otherClubs = visibleClubs.slice(3);

    const handleLoadMore = () => {
        setVisibleCount(prev => prev + LOAD_MORE_COUNT);
    }

    return (
        <div className="flex flex-col min-h-screen bg-background">
            <Header />
            <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-8">
                <div className="space-y-4 text-center">
                    <h1 className="text-2xl md:text-4xl font-black tracking-tighter text-white uppercase">
                        Encontre Clubes
                    </h1>
                    <p className="max-w-2xl mx-auto text-muted-foreground text-sm">
                        Procure por nome, estilo musical, cidade ou descubra novos locais.
                    </p>
                </div>

                <div className="max-w-2xl mx-auto space-y-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                        <Input 
                            placeholder="Buscar por nome ou cidade..."
                            className="pl-10 h-12 rounded-full"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        {searchTerm && (
                            <Button 
                                variant="ghost" 
                                size="icon" 
                                className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8"
                                onClick={() => setSearchTerm('')}
                            >
                                <X className="h-5 w-5 text-muted-foreground" />
                            </Button>
                        )}
                    </div>
                     {isLoading && <TagChipsSkeleton />}
                     {!isLoading && allTags.length > 0 && (
                        <ScrollArea className="w-full whitespace-nowrap rounded-md">
                            <div className="flex w-max space-x-2 p-2">
                                 <Button
                                    size="sm"
                                    onClick={() => setSelectedTag(null)}
                                    className={cn('rounded-full', selectedTag === null ? 'bg-white text-black hover:bg-zinc-200' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white')}
                                >
                                    Todos
                                </Button>
                                {allTags.map(tag => (
                                    <Button 
                                        key={tag}
                                        size="sm"
                                        onClick={() => setSelectedTag(tag)}
                                        className={cn('rounded-full', selectedTag === tag ? 'bg-white text-black hover:bg-zinc-200' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white')}
                                    >
                                        {tag}
                                    </Button>
                                ))}
                            </div>
                            <ScrollBar orientation="horizontal" />
                        </ScrollArea>
                    )}
                </div>

                 {isLoading && (
                     <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        <ClubCardSkeleton />
                        <ClubCardSkeleton />
                        <ClubCardSkeleton />
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {!isLoading && mounted && featuredClubs.map((club) => (
                        club && <ClubCard key={club.id} club={club} hostname={hostname} />
                    ))}
                </div>
                 {otherClubs.length > 0 && (
                    <div className="space-y-4 pt-8">
                        <div className="flex items-center gap-4">
                            <Separator className="flex-1 bg-zinc-700" />
                            <h3 className="text-center font-semibold text-muted-foreground tracking-[0.06em] text-sm uppercase">OUTROS CLUBES</h3>
                            <Separator className="flex-1 bg-zinc-700" />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                           {!isLoading && mounted && otherClubs.map((club) => (
                                club && <CompactClubCard key={club.id} club={club} hostname={hostname} />
                            ))}
                        </div>
                    </div>
                )}
                
                {!isLoading && visibleCount < filteredClubs.length && (
                    <div className="text-center pt-8">
                        <Button onClick={handleLoadMore}>Carregar mais</Button>
                    </div>
                )}
            </main>
            <Footer />
        </div>
    );
}
