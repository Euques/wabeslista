'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { format, isToday } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Calendar, MapPin, Loader2, ChevronRight } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import type { Event } from '@/types';
import { getSafeDate, formatDayOfWeek } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { ManagedImage } from '../managed-image';
import Link from 'next/link';
import { useParams } from 'next/navigation';

function DateBlock({ date }: { date: Date | null }) {
    if (!date) return null;
    
    const dayOfWeek = formatDayOfWeek(date);
    const day = format(date, 'dd');
    const month = format(date, 'MMM', { locale: ptBR }).toUpperCase().replace('.', '');
    const isEventToday = isToday(date);

    return (
        <div className="flex flex-col items-center justify-center w-14 sm:w-16 shrink-0 bg-transparent border-r border-zinc-800 pr-3 sm:pr-4">
            <span className={cn(
                "text-[10px] sm:text-xs font-bold",
                isEventToday ? "text-red-500" : "text-zinc-400"
            )}>
                {dayOfWeek}
            </span>
            <span className="text-xl sm:text-2xl font-black text-white leading-none my-0.5">
                {day}
            </span>
            <span className="text-[10px] sm:text-xs font-bold text-zinc-400">
                {month}
            </span>
        </div>
    );
}

function EventCard({ event, slug }: { event: Event, slug: string }) {
    const eventDate = getSafeDate(event.date);
    
    return (
        <Link href={`/clubes/${slug}/eventos/${event.id}`} className="block group">
            <div className="flex items-center gap-3 sm:gap-4 p-3 sm:p-4 rounded-xl bg-zinc-900/40 border border-zinc-800/50 transition-all duration-300 hover:bg-zinc-800/60 hover:border-zinc-700">
                {/* Flyer/Thumb */}
                <div className="relative h-12 w-12 sm:h-14 sm:w-14 shrink-0 rounded-lg overflow-hidden bg-zinc-800">
                    {event.flyerUrl ? (
                        <ManagedImage
                            src={event.flyerUrl}
                            alt={event.title}
                            fill
                            className="object-cover transition-transform duration-500 group-hover:scale-110"
                        />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center">
                            <Calendar className="w-5 h-5 text-zinc-600" />
                        </div>
                    )}
                </div>

                {/* Date Block */}
                <DateBlock date={eventDate} />

                {/* Content */}
                <div className="flex-1 min-w-0 flex flex-col justify-center">
                    <h3 className="font-black text-sm sm:text-base text-white truncate uppercase tracking-tight group-hover:text-red-500 transition-colors">
                        {event.title}
                    </h3>
                    <div className="mt-0.5 flex flex-col">
                        <span className="text-[11px] sm:text-xs font-bold text-zinc-300 truncate uppercase">
                            {event.venue}
                        </span>
                        <span className="text-[10px] sm:text-[11px] font-medium text-zinc-500 truncate uppercase">
                            {event.city}
                        </span>
                    </div>
                </div>

                {/* Go Button/Indicator */}
                {event.url && (
                    <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-white flex items-center justify-center shrink-0 transition-transform group-hover:scale-110">
                        <span className="text-[10px] font-black text-black">GO</span>
                    </div>
                )}
            </div>
        </Link>
    );
}

const weekDays = [
    { label: 'DOM', mobileLabel: 'D', value: 0 },
    { label: 'SEG', mobileLabel: 'S', value: 1 },
    { label: 'TER', mobileLabel: 'T', value: 2 },
    { label: 'QUA', mobileLabel: 'Q', value: 3 },
    { label: 'QUI', mobileLabel: 'Q', value: 4 },
    { label: 'SEX', mobileLabel: 'S', value: 5 },
    { label: 'SAB', mobileLabel: 'S', value: 6 },
];

export function EventSection({ events }: { events: Event[] }) {
    const params = useParams();
    const slug = params.slug as string;
    const [selectedDay, setSelectedDay] = useState<number | null>(null);

    const filteredEvents = useMemo(() => {
        if (selectedDay === null) return events;
        return events.filter(event => {
            const date = getSafeDate(event.date);
            return date && date.getDay() === selectedDay;
        });
    }, [events, selectedDay]);

    return (
        <div className="space-y-8">
            {/* Header & Filters */}
            <div className="space-y-6">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-zinc-900 rounded-lg">
                        <Calendar className="w-5 h-5 text-white" />
                    </div>
                    <div className="text-left">
                        <h2 className="text-lg font-black text-white tracking-tighter uppercase leading-none">Agenda de Eventos</h2>
                        <p className="text-[10px] text-zinc-500 font-bold uppercase mt-1">Próximos shows e apresentações.</p>
                    </div>
                </div>

                <div className="flex flex-col items-center gap-4">
                    <div className="flex items-center justify-center gap-2 flex-wrap">
                        <Button 
                            onClick={() => setSelectedDay(null)}
                            variant={selectedDay === null ? 'default' : 'secondary'}
                            size="icon"
                            className={cn(
                                "rounded-full w-9 h-9 sm:w-10 sm:h-10",
                                selectedDay === null ? "bg-white text-black hover:bg-zinc-200" : "bg-zinc-900 text-zinc-400 hover:bg-zinc-800"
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
                                    "rounded-full text-[10px] sm:text-xs font-black h-9 sm:h-10 min-w-[36px] sm:min-w-[40px] px-2", 
                                    selectedDay !== day.value && "bg-zinc-900 text-zinc-400 hover:bg-zinc-800"
                                )}
                            >
                                {day.label}
                            </Button>
                        ))}
                    </div>
                    
                    <div className="flex items-center gap-2 text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                        <div className="h-px w-4 bg-zinc-800" />
                        <span>{filteredEvents.length} eventos na agenda</span>
                        <div className="h-px w-4 bg-zinc-800" />
                    </div>
                </div>
            </div>

            {/* Grid de Eventos */}
            {filteredEvents.length === 0 ? (
                <div className="text-center py-20 bg-zinc-900/20 rounded-2xl border border-dashed border-zinc-800">
                    <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest">Nenhum evento agendado</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
                    {filteredEvents.map((event, index) => (
                        <EventCard key={event.id || index} event={event} slug={slug} />
                    ))}
                </div>
            )}
        </div>
    );
}
