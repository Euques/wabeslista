'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Search, Calendar, Share2, X } from 'lucide-react';
import { MenuButton } from '@/components/club/menu-button';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { FeaturedEventCard } from '@/components/featured-event-card';
import { SimpleEventCard } from '@/components/simple-event-card';
import { useClubEvents } from '@/hooks/use-club-events';
import { getSafeDate, cn } from '@/lib/utils';
import { getDay } from 'date-fns';
import { EventCardSkeleton } from '@/app/eventos/page';
import type { NightclubProfile } from '@/types';

const weekDays = [
    { label: 'DOM', mobileLabel: 'D', value: 0, fullName: 'DOMINGO' },
    { label: 'SEG', mobileLabel: 'S', value: 1, fullName: 'SEGUNDA' },
    { label: 'TER', mobileLabel: 'T', value: 2, fullName: 'TERÇA' },
    { label: 'QUA', mobileLabel: 'Q', value: 3, fullName: 'QUARTA' },
    { label: 'QUI', mobileLabel: 'Q', value: 4, fullName: 'QUINTA' },
    { label: 'SEX', mobileLabel: 'S', value: 5, fullName: 'SEXTA' },
    { label: 'SAB', mobileLabel: 'S', value: 6, fullName: 'SÁBADO' },
];

export function ClubEventsClient({ club, hostname }: { club: NightclubProfile, hostname: string }) {
    const { events, isLoading } = useClubEvents(club.id);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedDay, setSelectedDay] = useState<number | null>(null);
    const [mounted, setMounted] = useState(false);
    const { toast } = useToast();

    // Compartilha o link desta agenda (a prévia do link mostra as próximas festas)
    const handleShare = async () => {
        const url = window.location.href;
        try {
            if (navigator.share) {
                await navigator.share({ title: `Agenda · ${club.name}`, text: `Próximas festas no ${club.name}`, url });
                return;
            }
        } catch (e) {
            if ((e as Error)?.name === 'AbortError') return;
        }
        try {
            await navigator.clipboard.writeText(url);
            toast({ title: 'Link copiado!', description: 'O link da agenda foi copiado.' });
        } catch {}
    };

    useEffect(() => {
        setMounted(true);
    }, []);

    const filteredEvents = useMemo(() => {
        let results = events || [];

        if (searchTerm) {
            const lowercasedTerm = searchTerm.toLowerCase();
            results = results.filter(event => 
                event.title?.toLowerCase().includes(lowercasedTerm) ||
                event.venue?.toLowerCase().includes(lowercasedTerm) ||
                event.city?.toLowerCase().includes(lowercasedTerm) ||
                event.subtitle?.toLowerCase().includes(lowercasedTerm)
            );
        }

        if (selectedDay !== null) {
            results = results.filter(event => {
                const eventDate = getSafeDate(event.date);
                if (!eventDate) return false;
                return getDay(eventDate) === selectedDay;
            });
        }
        
        return results;
    }, [events, searchTerm, selectedDay]);

    if (!mounted) return null;

    return (
        <div className="space-y-12">
            <section className="text-center space-y-6">
                <div className="pt-8">
                    <h1 className="text-2xl md:text-4xl font-black tracking-tighter text-white uppercase">
                        {club.name}
                    </h1>
                    <p className="mt-4 text-zinc-500 text-[9px] font-bold uppercase tracking-[0.06em]">
                        Todos os próximos eventos em um só lugar.
                    </p>
                </div>

                <div className="max-w-lg mx-auto space-y-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                        <Input 
                            placeholder="Buscar por nome ou local..."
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
                    <div className="flex flex-nowrap justify-center gap-1.5 sm:flex-wrap sm:gap-2">
                        <Button 
                            onClick={() => setSelectedDay(null)}
                            variant={selectedDay === null ? 'destructive' : 'secondary'}
                            size="sm"
                            className={cn(
                                "rounded-full h-9 w-9 shrink-0 p-0 sm:h-10 sm:w-10",
                                selectedDay !== null && "bg-card text-white hover:bg-zinc-800"
                            )}
                        >
                            <Calendar className="w-4 h-4" />
                        </Button>
                        {weekDays.map(day => (
                            <Button 
                                key={day.value}
                                onClick={() => setSelectedDay(day.value)}
                                variant={selectedDay === day.value ? 'destructive' : 'secondary'}
                                size="sm"
                                className={cn(
                                    "rounded-full text-[10px] font-black h-9 w-9 shrink-0 p-0 sm:h-10 sm:w-auto sm:px-4 uppercase sm:tracking-[0.06em]", 
                                    selectedDay !== day.value && "bg-card text-white hover:bg-zinc-800"
                                )}
                            >
                                <span className="hidden sm:inline">{day.label}</span>
                                <span className="sm:hidden">{day.mobileLabel}</span>
                            </Button>
                        ))}
                    </div>
                </div>
            </section>

            {isLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <EventCardSkeleton />
                    <EventCardSkeleton />
                    <EventCardSkeleton />
                    <EventCardSkeleton />
                </div>
            ) : filteredEvents.length === 0 ? (
                <div className="text-center py-20 rounded-[2rem] bg-card">
                    <Calendar className="w-12 h-12 text-zinc-500 mx-auto mb-4" />
                    <h3 className="text-lg font-black text-white uppercase tracking-tighter">Nenhum evento encontrado</h3>
                    <p className="text-zinc-500 mt-2 text-[10px] font-bold uppercase tracking-[0.06em]">Tente mudar o filtro ou a busca.</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {/* 3 primeiros: cards grandes, no mesmo estilo do slide de eventos da página inicial */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filteredEvents.slice(0, 3).map((event) => (
                            <FeaturedEventCard key={event.id} event={event} hostname={hostname} clubAddress={club.address || ''} />
                        ))}
                    </div>
                    {/* Demais: card menor */}
                    {filteredEvents.length > 3 && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {filteredEvents.slice(3).map((event) => (
                                <SimpleEventCard key={event.id} event={event} hostname={hostname} clubAddress={club.address || ''} />
                            ))}
                        </div>
                    )}
                </div>
            )}

            <div className="max-w-lg mx-auto">
                <MenuButton label="Compartilhar agenda" icon={Share2} onClick={handleShare} />
            </div>
        </div>
    );
}
