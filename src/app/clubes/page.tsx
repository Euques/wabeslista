'use client';

import { useEffect, useState, useMemo } from 'react';
import type { NightclubProfile } from '@/types';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { Search, Calendar, ShieldCheck, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import Link from 'next/link';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { ManagedImage } from '@/components/managed-image';
import { useClubs } from '@/hooks/use-clubs'; 
import { Skeleton } from '@/components/ui/skeleton';
import { cn, getClubUrl } from '@/lib/utils';
import { useClubEventCounts } from '@/hooks/use-club-event-counts';

/** Prévia de carregamento com a mesma forma do card da casa (capa, foto sobreposta, nome e cidade dentro do card). */
function ClubCardSkeleton() {
    return (
        <Card className="overflow-hidden bg-card">
            <div className="relative aspect-[2/1]">
                <Skeleton className="absolute inset-0 rounded-none bg-white/[0.06]" />
                <div className="absolute inset-x-0 -bottom-14 flex justify-center">
                    <Skeleton className="h-28 w-28 rounded-full border-4 border-card bg-zinc-700" />
                </div>
            </div>
            <div className="flex flex-col items-center gap-2 p-4 pt-16">
                <Skeleton className="h-6 w-1/2 bg-white/10" />
                <Skeleton className="h-4 w-1/4 bg-white/10" />
            </div>
        </Card>
    );
}

/** Filtros de estilo enquanto as casas carregam. */
function TagChipsSkeleton() {
    return (
        <div className="flex gap-2 overflow-hidden p-2">
            {[64, 88, 76, 68, 84].map((w, i) => (
                <Skeleton key={i} className="h-9 shrink-0 rounded-full bg-white/10" style={{ width: w }} />
            ))}
        </div>
    );
}

function ClubCard({ club, hostname }: { club: NightclubProfile, hostname: string }) {
    // Festas na agenda, contadas no banco (o eventCount do perfil é antigo)
    const eventCount = useClubEventCounts(club.id)?.upcoming || 0;
    const clubUrl = getClubUrl(club, hostname);
    
    return (
        <Link href={clubUrl} className="block group">
            {/* Fundo do card fixo no hover (o degradê da capa depende dele); o hover é só um zoom suave na capa */}
            <Card className="overflow-hidden bg-card h-full">
                <div className="relative aspect-[2/1]">
                    <div className="absolute inset-0 overflow-hidden">
                        <ManagedImage
                            src={club.coverPhotoUrl || 'https://picsum.photos/seed/placeholder-lg/800/800'}
                            alt={club.name || 'Capa do Clube'}
                            fill
                            className="object-top object-contain transition-transform duration-700 ease-out group-hover:scale-105"
                            data-ai-hint="club banner"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-card to-transparent" />
                    </div>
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
                    <div className="absolute inset-x-0 -bottom-14 flex justify-center">
                        {/* Aro branco transparente: separa o logo do fundo (muitas vezes da mesma cor) */}
                        <Avatar className="h-28 w-28 border-4 border-white/30 shadow-lg">
                            <AvatarImage src={club.profilePictureUrl} alt={club.name} className="object-cover" />
                            <AvatarFallback>{club.name ? club.name.substring(0, 2) : 'CL'}</AvatarFallback>
                        </Avatar>
                    </div>
                </div>
                <CardContent className="p-4 pt-16 text-center">
                    <h3 className="text-xl font-bold truncate text-white">{club.name || 'Clube sem nome'}</h3>
                    {club.location && (
                        <div className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground mt-1">
                            <span className="truncate">{club.location}</span>
                        </div>
                    )}
                </CardContent>
            </Card>
        </Link>
    );
}

function CompactClubCard({ club, hostname }: { club: NightclubProfile, hostname: string }) {
    // Festas na agenda, contadas no banco (o eventCount do perfil é antigo)
    const eventCount = useClubEventCounts(club.id)?.upcoming || 0;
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
