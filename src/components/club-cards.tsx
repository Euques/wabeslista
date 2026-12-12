'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, Plus, ShieldCheck } from 'lucide-react';
import type { NightclubProfile } from '@/types';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { ManagedImage } from '@/components/managed-image';
import { useClubEventCounts } from '@/hooks/use-club-event-counts';
import { cn, getClubUrl } from '@/lib/utils';

/** Cards das casas (página /clubes e home da plataforma). */

/** Hostname da página (para o link certo em domínio próprio); usa o recebido quando houver. */
function useHostname(given?: string) {
    const [hostname, setHostname] = useState(given || '');
    useEffect(() => { if (!given) setHostname(window.location.hostname); }, [given]);
    return given || hostname;
}

/** Gêneros da casa (tags): até 3 etiquetas arredondadas; com mais, uma bolinha de "+" no fim. */
function ClubGenres({ tags, className }: { tags?: string[]; className?: string }) {
    if (!tags?.length) return null;
    return (
        <div className={cn('flex h-6 flex-wrap gap-1.5 overflow-hidden', className)}>
            {tags.slice(0, 3).map(tag => (
                <span key={tag} className="flex h-6 items-center rounded-full bg-zinc-700 px-2.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-zinc-400">
                    {tag}
                </span>
            ))}
            {tags.length > 3 && (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-700 text-zinc-400" aria-label={`Mais ${tags.length - 3} gêneros: ${tags.slice(3).join(', ')}`} title={tags.slice(3).join(', ')}>
                    <Plus className="h-3 w-3" strokeWidth={2.5} />
                </span>
            )}
        </div>
    );
}

/** Prévia de carregamento com a forma do card da casa: fundo único (sem a divisão da capa), foto, nome e cidade. */
export function ClubCardSkeleton() {
    return (
        <Card className="overflow-hidden bg-card">
            <div className="relative aspect-[2/1]">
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
export function TagChipsSkeleton() {
    return (
        <div className="flex gap-2 overflow-hidden p-2">
            {[64, 88, 76, 68, 84].map((w, i) => (
                <Skeleton key={i} className="h-9 shrink-0 rounded-full bg-white/10" style={{ width: w }} />
            ))}
        </div>
    );
}

export function ClubCard({ club, hostname }: { club: NightclubProfile, hostname?: string }) {
    // Festas na agenda, contadas no banco (o eventCount do perfil é antigo)
    const eventCount = useClubEventCounts(club.id)?.upcoming || 0;
    const clubUrl = getClubUrl(club, useHostname(hostname));
    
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
                    <ClubGenres tags={club.tags} className="mt-3 justify-center" />
                </CardContent>
            </Card>
        </Link>
    );
}

export function CompactClubCard({ club, hostname }: { club: NightclubProfile, hostname?: string }) {
    // Festas na agenda, contadas no banco (o eventCount do perfil é antigo)
    const eventCount = useClubEventCounts(club.id)?.upcoming || 0;
    const clubUrl = getClubUrl(club, useHostname(hostname));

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

