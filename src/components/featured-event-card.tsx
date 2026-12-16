'use client';
import type { Event } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";
import { ManagedImage } from "./managed-image";
import { useEventHasOpenList } from "./club/guest-list-buttons";
import { EventSubtitle } from "./club/event-subtitle";
import { EventPromotionsLine } from "./club/promotions";
import { Avatar, AvatarImage, AvatarFallback } from "./ui/avatar";
import { eventDayStatus, getSafeDate, formatDayOfWeekBRT as formatDayOfWeek, getEventUrl, cardHidesVenue, eventSubtitle } from "@/lib/utils";
import { format } from "date-fns";
import { useNow } from "@/hooks/use-now";
import { ptBR } from 'date-fns/locale';
import { Calendar, ShieldCheck } from "lucide-react";
import { useMemo, useState, useEffect } from 'react';

export function FeaturedEventCard({ event, hostname, clubAddress }: { event: Event, hostname?: string, clubAddress?: string }) {
    const hideVenue = cardHidesVenue(event, clubAddress);
    const hasOpenList = useEventHasOpenList(event.clubProfileId, event.id);
    const subtitle = eventSubtitle(event, hasOpenList);
    const [currentHostname, setCurrentHostname] = useState(hostname || '');

    useEffect(() => {
        if (!hostname && typeof window !== 'undefined') {
            setCurrentHostname(window.location.hostname);
        }
    }, [hostname]);

    // Atualiza a cada minuto: "HOJE" vira "AGORA" no início e sai no término sem recarregar
    const now = useNow();

    const { dateParts, isEventToday, isHappeningNow } = useMemo(() => {
        const date = getSafeDate(event.date);
        if (!date || !now) {
            return { dateParts: null, isEventToday: false, isHappeningNow: false };
        }
        // AGORA entre o início e o término; HOJE no dia do evento (horário de Brasília)
        const status = eventDayStatus(event, now);
        const parts = {
            dayOfWeek: formatDayOfWeek(date),
            day: format(date, 'dd'),
            month: format(date, 'MMM', { locale: ptBR }).toUpperCase(),
        };

        return { dateParts: parts, isEventToday: status === 'hoje', isHappeningNow: status === 'agora' };
    }, [event, now]);

    const dayLabel = () => {
        if (!dateParts) return null;
        if (isHappeningNow) return 'AGORA';
        if (isEventToday) return 'HOJE';
        return dateParts.dayOfWeek;
    };

    const eventLink = getEventUrl(
        { slug: event.clubSlug, customDomain: event.clubCustomDomain }, 
        event.id, 
        event.title, 
        currentHostname,
        event.date
    );

    return (
        <Link href={eventLink} className="block group h-full">
            <Card className="overflow-hidden bg-card h-full flex flex-col">
                <div className="relative aspect-[4/3]">
                    <ManagedImage
                        src={event.flyerUrl || 'https://picsum.photos/seed/event-placeholder/600/800'}
                        alt={event.title || 'Flyer do evento'}
                        fill
                        className="object-cover object-top"
                        data-ai-hint="event flyer"
                    />
                     <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-card to-transparent" />
                     {/* Logo da casa à esquerda; a atração e, embaixo, o nome da casa */}
                     <div className="absolute inset-x-4 bottom-4 flex items-center gap-3 text-white">
                        <Avatar className="h-12 w-12 shrink-0 border-2 border-white/30">
                            <AvatarImage src={event.clubProfilePictureUrl} alt={event.clubName} className="object-cover" />
                            <AvatarFallback>{event.clubName ? event.clubName.substring(0, 2).toUpperCase() : 'CL'}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                            <h3 className="truncate text-xl font-bold leading-tight drop-shadow-lg">{event.title}</h3>
                            <div className="flex items-center gap-1 text-sm font-medium drop-shadow-lg">
                                <span className="truncate">{event.clubName}</span>
                                {event.clubIsVerified && <ShieldCheck className="w-4 h-4 text-blue-500 shrink-0" />}
                            </div>
                            {!hideVenue && event.venue && event.venue !== event.clubName && (
                                <p className="truncate text-xs uppercase text-zinc-300 drop-shadow-lg">{event.venue}</p>
                            )}
                        </div>
                     </div>
                </div>

                <CardContent className="p-4 flex-grow flex items-center">
                     <div className="flex items-center gap-4 h-full w-full">
                        {dateParts ? (
                            <div className="font-bold text-sm text-center text-white w-12 shrink-0 flex flex-col">
                                <span className={(isEventToday || isHappeningNow) ? "text-xs font-bold text-red-500" : "text-xs text-white"}>
                                    {dayLabel()}
                                </span>
                                <span className="text-2xl text-white font-bold tracking-tight">{dateParts.day}</span>
                                <span className="text-xs text-white">{dateParts.month}</span>
                            </div>
                        ) : (
                            <div className="flex items-center justify-center w-12 shrink-0">
                                <Calendar className="w-6 h-6 text-white" />
                            </div>
                        )}
                        <div className="border-l border-zinc-700 pl-4 flex-1 min-w-0 flex items-center gap-3">
                                <div className="flex-1 min-w-0">
                                    {/* Subtítulo do produtor ou, se vazio, "Lista VIP · Ingressos" */}
                                    {subtitle && (
                                        <EventSubtitle event={event} hasOpenList={hasOpenList} className="text-xs text-zinc-300 font-medium uppercase tracking-[0.06em]" />
                                    )}
                                    {/* Promoções do cardápio que valem na noite da festa */}
                                    <EventPromotionsLine clubId={event.clubProfileId} date={event.date} className="mt-1" />
                                </div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </Link>
    )
}
