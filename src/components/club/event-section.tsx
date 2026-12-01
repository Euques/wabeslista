'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { isToday } from 'date-fns';
import { Calendar, ChevronRight, Clock, Share2, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Event } from '@/types';
import { getSafeDate, cn, getEventUrl, formatDayOfWeekBRT, formatDayBRT, formatMonthBRT, formatInBRT } from '@/lib/utils';
import { ManagedImage } from '../managed-image';
import { GuestListButtons } from './guest-list-buttons';
import Link from 'next/link';
import { useIsMobile } from '@/hooks/use-mobile';
import { useToast } from '@/hooks/use-toast';
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion";

function DateBlock({ date }: { date: any }) {
    const [mounted, setMounted] = useState(false);
    useEffect(() => {
        setMounted(true);
    }, []);

    const eventDate = getSafeDate(date);

    if (!eventDate || !mounted) return (
        <div className="flex flex-col items-center justify-center w-14 sm:w-16 shrink-0 bg-transparent border-r border-zinc-800 pr-3 sm:pr-4">
            <div className="h-3 w-8 bg-zinc-800 rounded animate-pulse mb-1" />
            <div className="h-6 w-10 bg-zinc-800 rounded animate-pulse mb-1" />
            <div className="h-3 w-8 bg-zinc-800 rounded animate-pulse" />
        </div>
    );
    
    const dayOfWeek = formatDayOfWeekBRT(eventDate);
    const day = formatDayBRT(eventDate);
    const month = formatMonthBRT(eventDate);
    const isEventToday = isToday(eventDate);

    return (
        <div className="flex flex-col items-center justify-center w-14 sm:w-16 shrink-0 bg-transparent border-r border-zinc-800 pr-3 sm:pr-4">
            <span className={cn(
                "text-[10px] sm:text-xs font-bold",
                isEventToday ? "text-red-500" : "text-white/60"
            )}>
                {dayOfWeek}
            </span>
            <span className="text-xl sm:text-2xl font-black text-white leading-none my-0.5">
                {day}
            </span>
            <span className="text-[10px] sm:text-xs font-bold text-white/60">
                {month}
            </span>
        </div>
    );
}

function EventDetailsContent({ event, hostname, clubSlug, clubCustomDomain, clubId }: { event: Event, hostname?: string, clubSlug: string, clubCustomDomain?: string, clubId?: string }) {
    const [mounted, setMounted] = useState(false);
    const { toast } = useToast();

    useEffect(() => {
        setMounted(true);
    }, []);

    const formattedFullDate = formatInBRT(event.date, { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });

    const handleShare = async (e: React.MouseEvent) => {
        e.stopPropagation();
        const currentHostname = hostname || (typeof window !== 'undefined' ? window.location.hostname : '');
        const eventUrl = getEventUrl({ slug: clubSlug, customDomain: clubCustomDomain }, event.id, event.title, currentHostname);
        const url = eventUrl.startsWith('http') ? eventUrl : `${window.location.origin}${eventUrl}`;
        
        const shareData = {
            title: event.title,
            text: `Confira este evento: ${event.title}`,
            url: url
        };

        try {
            if (typeof navigator !== 'undefined' && navigator.share) {
                await navigator.share(shareData);
            } else {
                throw new Error('Not supported');
            }
        } catch (error) {
            try {
                await navigator.clipboard.writeText(url);
                toast({
                    title: 'Link copiado!',
                    description: 'O link do evento foi copiado para sua área de transferência.',
                });
            } catch (clipboardError) {
                console.error('Falha ao copiar:', clipboardError);
            }
        }
    };

    return (
        <div className="space-y-6 pt-6 border-t border-zinc-800/50 mt-4">
            {event.flyerUrl && (
                <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800">
                    <ManagedImage src={event.flyerUrl} alt={event.title} fill className="object-cover" />
                </div>
            )}

            <div className="space-y-4">
                <div className="flex items-start gap-4">
                    <div className="p-2.5 bg-zinc-900 rounded-xl border border-zinc-800">
                        <Clock className="w-4 h-4 text-white" />
                    </div>
                    <div>
                        <p className="text-[10px] font-black uppercase text-zinc-500 tracking-wider">Data e Hora</p>
                        <p className="text-sm font-bold text-white uppercase">{mounted ? formattedFullDate : '...'}</p>
                    </div>
                </div>

                <div className="flex items-start gap-4">
                    <div className="p-2.5 bg-zinc-900 rounded-xl border border-zinc-800">
                        <div className="w-4 h-4 bg-zinc-700/50 rounded-full" />
                    </div>
                    <div>
                        <p className="text-[10px] font-black uppercase text-zinc-500 tracking-wider">Localização</p>
                        <p className="text-sm font-bold text-white uppercase">{event.venue}</p>
                        {event.address && <p className="text-xs font-medium text-zinc-400 uppercase mt-0.5">{event.address}</p>}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <a 
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.address || event.venue)}`} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="w-full"
                    onClick={(e) => e.stopPropagation()}
                >
                    <Button variant="outline" className="w-full rounded-full border-zinc-800 h-12 uppercase text-[10px] font-black tracking-widest bg-transparent text-white hover:bg-zinc-800">
                        Como Chegar
                    </Button>
                </a>
                <Button 
                    variant="outline" 
                    onClick={handleShare}
                    className="w-full rounded-full border-zinc-800 h-12 uppercase text-[10px] font-black tracking-widest bg-transparent text-white hover:bg-zinc-800"
                >
                    <Share2 className="mr-2 h-4 w-4" /> Compartilhar
                </Button>
            </div>

            <GuestListButtons clubId={event.clubProfileId || clubId} clubSlug={clubSlug} eventId={event.id} size="compact" />

            {event.url && (
                <a href={event.url} target="_blank" rel="noopener noreferrer" className="block w-full" onClick={(e) => e.stopPropagation()}>
                    <Button className="w-full h-12 rounded-full bg-white text-black font-black uppercase text-[11px] tracking-widest hover:bg-zinc-200">
                        Ingressos / Lista <ExternalLink className="ml-2 h-4 w-4" />
                    </Button>
                </a>
            )}
        </div>
    );
}

function EventRowHeader({ event }: { event: Event }) {
    return (
        <div className="flex items-center gap-3 sm:gap-4 text-left w-full">
            <div className="relative h-24 w-24 sm:h-28 sm:w-28 shrink-0 rounded-xl overflow-hidden bg-zinc-800 border border-zinc-700/50 transition-all duration-500 ease-in-out group-data-[state=open]:w-0 group-data-[state=open]:h-0 group-data-[state=open]:opacity-0 group-data-[state=open]:mr-[-12px]">
                {event.flyerUrl ? (
                    <ManagedImage src={event.flyerUrl} alt={event.title} fill className="object-cover" />
                ) : (
                    <div className="flex items-center justify-center h-full w-full bg-zinc-900">
                        <Calendar className="w-6 h-6 text-zinc-700" />
                    </div>
                )}
            </div>
            
            <DateBlock date={event.date} />
            <div className="flex-1 min-w-0">
                <h3 className="font-black text-xs sm:text-base text-white truncate uppercase tracking-tight">
                    {event.title}
                </h3>
                <div className="mt-0.5 flex flex-col">
                    <span className="text-[10px] sm:text-xs font-bold text-white/50 truncate uppercase">
                        {event.venue}
                    </span>
                    <span className="text-[9px] sm:text-[10px] font-medium text-white/40 truncate uppercase">
                        {event.city}
                    </span>
                </div>
            </div>
        </div>
    );
}

const weekDays = [
    { label: 'DOM', value: 0 },
    { label: 'SEG', value: 1 },
    { label: 'TER', value: 2 },
    { label: 'QUA', value: 3 },
    { label: 'QUI', value: 4 },
    { label: 'SEX', value: 5 },
    { label: 'SAB', value: 6 },
];

export function EventSection({ events, hostname, clubSlug, clubCustomDomain, clubId }: { events: Event[], hostname?: string, clubSlug: string, clubCustomDomain?: string, clubId?: string }) {
    const isMobile = useIsMobile();
    const [selectedDay, setSelectedDay] = useState<number | null>(null);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const filteredEvents = useMemo(() => {
        if (selectedDay === null) return events;
        return events.filter(event => {
            const date = getSafeDate(event.date);
            return date && date.getDay() === selectedDay;
        });
    }, [events, selectedDay]);

    return (
        <Accordion type="single" collapsible defaultValue="agenda" className="w-full">
            <AccordionItem 
                value="agenda" 
                className={cn(
                    "border-none transition-all duration-500 ease-in-out overflow-hidden",
                    "data-[state=closed]:bg-card data-[state=closed]:rounded-2xl data-[state=closed]:mx-0",
                    "data-[state=open]:bg-black data-[state=open]:rounded-none data-[state=open]:-mx-4 sm:data-[state=open]:mx-0"
                )}
            >
                <AccordionTrigger className="p-5 hover:no-underline [&[data-state=open]>div>svg]:rotate-180">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-zinc-900 rounded-lg">
                            <Calendar className="w-5 h-5 text-white" />
                        </div>
                        <div className="text-left">
                            <h2 className="text-sm font-black text-white tracking-tighter uppercase leading-none">Agenda de Eventos</h2>
                            <p className="text-[10px] text-zinc-500 font-bold uppercase mt-1">Próximos shows e apresentações.</p>
                        </div>
                    </div>
                </AccordionTrigger>
                
                <AccordionContent className="px-4 pb-6 space-y-8">
                    <div className="flex flex-col items-center gap-4 pt-2">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            <Button 
                                onClick={() => setSelectedDay(null)}
                                variant="ghost"
                                size="icon"
                                className={cn(
                                    "rounded-full w-9 h-9 border border-zinc-800",
                                    selectedDay === null ? "bg-white text-black hover:bg-zinc-200" : "bg-zinc-900 text-zinc-400 hover:bg-zinc-800"
                                )}
                            >
                                <Calendar className="w-4 h-4" />
                            </Button>
                            {weekDays.map(day => (
                                <Button 
                                    key={day.value}
                                    onClick={() => setSelectedDay(day.value)}
                                    variant="ghost"
                                    className={cn(
                                        "rounded-full w-9 h-9 p-0 text-[10px] font-black border border-zinc-800 transition-all", 
                                        selectedDay === day.value ? "bg-red-600 text-white border-red-600" : "bg-zinc-900 text-zinc-500 hover:bg-zinc-800"
                                    )}
                                >
                                    {day.label[0]}
                                </Button>
                            ))}
                        </div>
                        
                        <div className="flex items-center gap-2 text-[9px] font-black text-zinc-500 uppercase tracking-widest">
                            <Clock className="w-3 h-3" />
                            <span>{filteredEvents.length} eventos na agenda</span>
                        </div>
                    </div>

                    {filteredEvents.length === 0 ? (
                        <div className="text-center py-20 bg-zinc-900/20 rounded-2xl border border-dashed border-zinc-800">
                            <p className="text-zinc-500 text-[10px] font-black uppercase tracking-widest">Nenhum evento agendado</p>
                        </div>
                    ) : (
                        <div className={cn(
                            "grid gap-3",
                            isMobile ? "grid-cols-1" : "grid-cols-2"
                        )}>
                            {isMobile ? (
                                <Accordion type="multiple" className="space-y-3">
                                    {filteredEvents.map((event) => (
                                        <AccordionItem 
                                            key={event.id} 
                                            value={event.id} 
                                            className="border-none bg-card rounded-2xl overflow-hidden"
                                        >
                                            <AccordionTrigger className="p-4 hover:no-underline py-4 group">
                                                <EventRowHeader event={event} />
                                            </AccordionTrigger>
                                            <AccordionContent className="px-4 pb-4 pt-0">
                                                <EventDetailsContent 
                                                    event={event} 
                                                    hostname={hostname} 
                                                    clubSlug={clubSlug}
                                                    clubCustomDomain={clubCustomDomain}
                                                    clubId={clubId}
                                                />
                                            </AccordionContent>
                                        </AccordionItem>
                                    ))}
                                </Accordion>
                            ) : (
                                filteredEvents.map((event) => {
                                    const currentHostname = hostname || (mounted ? window.location.hostname : '');
                                    const url = getEventUrl({ slug: clubSlug, customDomain: clubCustomDomain }, event.id, event.title, currentHostname);
                                    return (
                                        <Link 
                                            key={event.id} 
                                            href={url} 
                                            className="group block"
                                        >
                                            <div className="flex items-center gap-4 p-4 rounded-2xl bg-card border border-zinc-800/50 transition-all duration-300 hover:bg-zinc-800/60 hover:border-zinc-700 h-full">
                                                <EventRowHeader event={event} />
                                                <div className="h-8 w-8 rounded-full bg-white flex items-center justify-center shrink-0 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                                                    <ChevronRight className="w-4 h-4 text-black" />
                                                </div>
                                            </div>
                                        </Link>
                                    );
                                })
                            )}
                        </div>
                    )}
                </AccordionContent>
            </AccordionItem>
        </Accordion>
    );
}
