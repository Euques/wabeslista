'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { format, isToday, getDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Calendar, Clock, Info, ExternalLink, MapPin, Maximize, Minimize, Loader2 } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import type { Event } from '@/types';
import { getSafeDate } from '@/lib/utils';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible';
import { useIsMobile } from '@/hooks/use-mobile';
import { ManagedImage } from '../managed-image';


const formatDayOfWeek = (date: Date) => {
    const day = format(date, 'EEEE', { locale: ptBR });
    const abbreviations: { [key: string]: string } = {
        'Domingo': 'DOM',
        'Segunda-feira': 'SEG',
        'Terça-feira': 'TER',
        'Quarta-feira': 'QUA',
        'Quinta-feira': 'QUI',
        'Sexta-feira': 'SEX',
        'Sábado': 'SAB',
    };
    return abbreviations[day] || day.substring(0, 3).toUpperCase();
};

function PublicEventItem({ event, index }: { event: Event, index: number }) {
    if (!event) return null;

    const [isClient, setIsClient] = useState(false);
    const [isFlyerOpen, setIsFlyerOpen] = useState(false);
    const [isAccordionOpen, setIsAccordionOpen] = useState(false);
    const [isFlyerLoading, setIsFlyerLoading] = useState(true);

    useEffect(() => {
        setIsClient(true);
    }, []);

    const { eventDate, dateParts, isEventToday, isHappeningNow } = useMemo(() => {
        const date = getSafeDate(event.date);
        if (!date) {
            return { eventDate: null, dateParts: null, isEventToday: false, isHappeningNow: false };
        }
        
        const now = new Date();
        const today = isToday(date);
        const eventEndTime = new Date(date.getTime() + 6 * 60 * 60 * 1000);
        const happeningNow = now >= date && now <= eventEndTime;
        
        const parts = {
            dayOfWeek: formatDayOfWeek(date),
            day: format(date, 'dd'),
            month: format(date, 'MMM', { locale: ptBR }).toUpperCase(),
        };

        return { eventDate: date, dateParts: parts, isEventToday: today, isHappeningNow: happeningNow };
    }, [event.date]);

    const dayLabel = () => {
        if (!dateParts) return null;
        if (isHappeningNow) {
            return 'AGORA';
        }
        if (isEventToday) {
            return 'HOJE';
        }
        return dateParts.dayOfWeek;
    };


    return (
        <Accordion type="single" collapsible onValueChange={(value) => setIsAccordionOpen(!!value)} className="w-full bg-card rounded-lg data-[state=open]:bg-card">
            <AccordionItem value={event.id || `event-item-${index}`} className="border-b-0">
                <AccordionTrigger className="p-4 w-full cursor-pointer hover:no-underline [&>svg]:hidden">
                     <div className="flex justify-between items-center gap-3 flex-1 min-w-0">
                        <div className="flex items-center gap-4 flex-1">
                             {!isClient ? (
                                <div className="w-12 h-12 shrink-0 flex items-center justify-center">
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                </div>
                             ) : dateParts ? (
                                <div className="font-bold text-sm text-center text-muted-foreground w-12 shrink-0 flex flex-col">
                                    <span className={(isEventToday || isHappeningNow) ? "text-xs font-bold text-red-500" : "text-xs"}>
                                        {dayLabel()}
                                    </span>
                                    <span className="text-2xl text-white font-bold tracking-tight">{dateParts.day}</span>
                                    <span className="text-xs">{dateParts.month}</span>
                                </div>
                            ) : (
                                <div className="flex items-center justify-center w-12 shrink-0">
                                    <Calendar className="w-6 h-6 text-muted-foreground" />
                                </div>
                            )}
                            
                            <div className="border-l border-zinc-700 pl-4 text-left flex-1 min-w-0">
                                <h3 className="font-bold text-md sm:text-lg">{event.title || 'Evento sem título'}</h3>
                                <div className="text-xs text-muted-foreground mt-1">
                                    <div className="uppercase">{event.venue || 'Local não informado'}</div>
                                    <div className="text-xs">{event.city || 'cidade não informada'}</div>
                                </div>
                            </div>
                        </div>
                        {event.url && (
                             <div className="bg-primary rounded-full h-6 w-6 flex items-center justify-center shrink-0 font-bold text-xs text-primary-foreground ml-2 mt-1">
                                GO
                            </div>
                        )}
                    </div>
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-4 space-y-4">
                    
                    {event.flyerUrl && (
                        <Collapsible open={isFlyerOpen} onOpenChange={setIsFlyerOpen} className="relative overflow-hidden rounded-lg group">
                            {isFlyerLoading && (
                                <div className="absolute inset-0 flex items-start justify-center bg-card z-10" style={{ paddingTop: '100px' }}>
                                    <Loader2 className="w-10 h-10 animate-spin text-muted-foreground" />
                                </div>
                            )}
                            <CollapsibleTrigger asChild>
                                <div
                                    className={cn(
                                        "relative w-full overflow-hidden transition-all duration-300 ease-in-out cursor-pointer",
                                        "data-[state=open]:max-h-[800px] data-[state=closed]:max-h-[250px]"
                                    )}
                                    >
                                    <ManagedImage
                                        src={event.flyerUrl}
                                        alt={`Flyer for ${event.title}`}
                                        width={600}
                                        height={800}
                                        className="object-top object-contain w-full h-auto"
                                        wrapperClassName="flex items-center justify-center"
                                        onLoadingStateChange={setIsFlyerLoading}
                                        unoptimized
                                    />
                                    <div className={cn(
                                        "absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-card to-transparent",
                                        isFlyerOpen && "hidden"
                                    )}/>
                                </div>
                            </CollapsibleTrigger>
                            <button 
                                className="absolute bottom-2 right-2 bg-zinc-700 text-white h-8 w-8 rounded-full flex items-center justify-center transition-opacity hover:bg-zinc-600 z-10" 
                                onClick={() => setIsFlyerOpen(prev => !prev)}
                            >
                                {isFlyerOpen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                            </button>
                        </Collapsible>
                    )}
                    
                    <div className="space-y-3 text-sm text-muted-foreground pt-4">
                         {eventDate && (
                            <div className="flex items-center gap-3">
                                <Clock className="w-4 h-4 text-primary shrink-0" />
                                <span>{format(eventDate, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</span>
                            </div>
                         )}
                        {event.address && (
                            <div className="flex items-start gap-3">
                                <MapPin className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                                <span>{event.address}</span>
                            </div>
                        )}
                         {event.description && (
                            <div className="flex items-start gap-3">
                                <Info className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                                <p className="text-pretty">{event.description}</p>
                            </div>
                        )}
                    </div>
                    
                    {(event.address || event.url) && (
                        <div className={cn(
                            "grid gap-2 pt-4",
                            event.address && event.url ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"
                        )}>
                            {event.address && (
                                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.address)}`} target="_blank" rel="noopener noreferrer">
                                    <Button variant="ghost" className="w-full">
                                    <MapPin className="mr-2 h-4 w-4" />
                                    Como Chegar
                                    </Button>
                                </a>
                            )}
                            {event.url && (
                                <a href={event.url} target="_blank" rel="noopener noreferrer">
                                    <Button className="w-full bg-red-600 hover:bg-red-700 text-white font-bold">
                                    GO - Ir para o link
                                    <ExternalLink className="ml-2 h-4 w-4" />
                                    </Button>
                                </a>
                            )}
                        </div>
                    )}
                </AccordionContent>
            </AccordionItem>
        </Accordion>
    );
}

const weekDays = [
    { label: 'DOM', mobileLabel: 'D', value: 0, fullName: 'DOMINGO' },
    { label: 'SEG', mobileLabel: 'S', value: 1, fullName: 'SEGUNDA' },
    { label: 'TER', mobileLabel: 'T', value: 2, fullName: 'TERÇA' },
    { label: 'QUA', mobileLabel: 'Q', value: 3, fullName: 'QUARTA' },
    { label: 'QUI', mobileLabel: 'Q', value: 4, fullName: 'QUINTA' },
    { label: 'SEX', mobileLabel: 'S', value: 5, fullName: 'SEXTA' },
    { label: 'SAB', mobileLabel: 'S', value: 6, fullName: 'SÁBADO' },
];

export function EventSection({ events }: { events: Event[] }) {
    const [selectedDay, setSelectedDay] = useState<number | null>(null);
    const isMobile = useIsMobile();

    const filteredEvents = useMemo(() => {
        if (selectedDay === null) {
            return events;
        }
        return events.filter(event => {
            const eventDate = getSafeDate(event.date);
            if (!eventDate) return false;
            return getDay(eventDate) === selectedDay;
        });
    }, [events, selectedDay]);

    const eventCount = filteredEvents?.length || 0;
    
     const eventCountText = useMemo(() => {
        if (selectedDay !== null) {
            const dayName = weekDays.find(d => d.value === selectedDay)?.fullName || '';
            const eventLabel = eventCount === 1 ? 'EVENTO' : 'EVENTOS';
            return `${eventCount} ${eventLabel} ${dayName}`;
        }
        const eventLabel = eventCount === 1 ? 'EVENTO AGENDADO' : 'EVENTOS AGENDADOS';
        return `${eventCount} ${eventLabel}`;
    }, [eventCount, selectedDay]);

    return (
        <div className="space-y-4">
            <div className="flex flex-col justify-center items-center gap-4">
                 <div className="flex items-center justify-center gap-2">
                    <Button 
                        onClick={() => setSelectedDay(null)}
                        variant={selectedDay === null ? 'default' : 'secondary'}
                        size="sm"
                        className={cn(
                            "rounded-full w-9 h-9 p-0",
                            selectedDay !== null && "bg-[#151515] hover:bg-zinc-800"
                        )}
                    >
                        <Calendar className="w-4 h-4" />
                    </Button>
                    {weekDays.map(day => (
                        <Button 
                            key={day.value}
                            onClick={() => setSelectedDay(day.value)}
                            variant={selectedDay === day.value ? 'default' : 'secondary'}
                            size="sm"
                           className={cn(
                                "rounded-full text-sm h-9", 
                                isMobile ? 'w-9 px-0' : 'px-3',
                                selectedDay !== day.value && "bg-[#151515] hover:bg-zinc-800"
                            )}
                        >
                            {isMobile ? day.mobileLabel : day.label}
                        </Button>
                    ))}
                </div>
                <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                    <Calendar className="w-4 h-4" />
                    <span>{eventCountText}</span>
                </div>
            </div>

            {!filteredEvents || filteredEvents.length === 0 ? (
                 <p className="text-muted-foreground text-center py-10">Nenhum evento agendado para este dia.</p>
            ): (
                <div className="space-y-3">
                    {filteredEvents.map((event, index) => (event && <PublicEventItem key={event.id || `event-${index}`} event={event} index={index} />))}
                </div>
            )}
        </div>
    );
}
