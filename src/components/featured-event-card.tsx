'use client';
import type { Event } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";
import { ManagedImage } from "./managed-image";
import { useEventHasOpenList } from "./club/guest-list-buttons";
import { EventSubtitle } from "./club/event-subtitle";
import { EventPromotionsLine } from "./club/promotions";
import { Avatar, AvatarImage, AvatarFallback } from "./ui/avatar";
import { EVENT_VISIBLE_MS, getSafeDate, formatDayOfWeekBRT as formatDayOfWeek, getEventUrl, cardHidesVenue, eventSubtitle } from "@/lib/utils";
import { format, isToday } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Calendar, ShieldCheck } from "lucide-react";
import { useMemo, useState, useEffect } from 'react';

export function FeaturedEventCard({ event, hostname, clubAddress }: { event: Event, hostname?: string, clubAddress?: string }) {
    const hideVenue = cardHidesVenue(event, clubAddress);
    const hasOpenList = useEventHasOpenList(event.clubProfileId, event.id);
    const subtitle = eventSubtitle(event, hasOpenList);
    const [mounted, setMounted] = useState(false);
    const [currentHostname, setCurrentHostname] = useState(hostname || '');

    useEffect(() => {
        setMounted(true);
        if (!hostname && typeof window !== 'undefined') {
            setCurrentHostname(window.location.hostname);
        }
    }, [hostname]);

    const { dateParts, isEventToday, isHappeningNow } = useMemo(() => {
        const date = getSafeDate(event.date);
        if (!date || !mounted) {
            return { dateParts: null, isEventToday: false, isHappeningNow: false };
        }
        
        const now = new Date();
        const today = isToday(date);
        const eventEndTime = new Date(date.getTime() + EVENT_VISIBLE_MS);
        const happeningNow = now >= date && now <= eventEndTime;
        
        const parts = {
            dayOfWeek: formatDayOfWeek(date),
            day: format(date, 'dd'),
            month: format(date, 'MMM', { locale: ptBR }).toUpperCase(),
        };

        return { dateParts: parts, isEventToday: today, isHappeningNow: happeningNow };
    }, [event.date, mounted]);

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
        currentHostname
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
                     <div className="absolute bottom-4 left-4 text-white space-y-1">
                        <h3 className="text-xl font-bold drop-shadow-lg">{event.title}</h3>
                        {!hideVenue && (
                            <div className="flex items-center gap-1.5 text-sm drop-shadow-lg text-white font-medium">
                                <span className="truncate uppercase">{event.venue}</span>
                            </div>
                        )}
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
                                <Avatar className="h-12 w-12 border-2 border-zinc-700 shrink-0">
                                    <AvatarImage src={event.clubProfilePictureUrl} data-ai-hint="club logo" />
                                    <AvatarFallback>{event.clubName ? event.clubName.substring(0, 2) : 'CL'}</AvatarFallback>
                                </Avatar>
                                <div className="flex-1 min-w-0">
                                     <div className="flex items-center gap-2">
                                        <span className="font-semibold text-white truncate">{event.clubName}</span>
                                        {event.clubIsVerified && <ShieldCheck className="w-4 h-4 text-blue-500 shrink-0" />}
                                    </div>
                                    {/* Subtítulo do produtor ou, se vazio, "Lista VIP · Ingressos" */}
                                    {subtitle && (
                                        <EventSubtitle event={event} hasOpenList={hasOpenList} className="mt-1 text-xs text-zinc-300 font-medium uppercase tracking-[0.06em]" />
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
