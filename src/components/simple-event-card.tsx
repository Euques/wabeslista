'use client';
import type { Event } from "@/types";
import { Card } from "@/components/ui/card";
import Link from "next/link";
import { eventDayStatus, getSafeDate, formatDayOfWeekBRT, formatDayBRT, formatMonthBRT, getEventUrl, cn, cardHidesVenue, eventSubtitle } from "@/lib/utils";
import { useNow } from "@/hooks/use-now";
import { ShieldCheck, Calendar, ChevronRight } from "lucide-react";
import { useMemo, useState, useEffect } from 'react';
import { ManagedImage } from "./managed-image";
import { useEventHasOpenList } from "./club/guest-list-buttons";
import { EventSubtitle } from "./club/event-subtitle";
import { EventPromotionsLine } from "./club/promotions";

export function SimpleEventCard({ event, hostname, clubAddress, showChevron = false, clubLogo = false }: {
    event: Event, hostname?: string, clubAddress?: string, showChevron?: boolean,
    /** Miniatura com o logo da casa em vez do flyer (home: festas de várias casas) */
    clubLogo?: boolean,
}) {
    const logo = clubLogo ? event.clubProfilePictureUrl : undefined;
    const hideVenue = cardHidesVenue(event, clubAddress);
    const hasOpenList = useEventHasOpenList(event.clubProfileId, event.id);
    const subtitle = eventSubtitle(event, hasOpenList);
    const [currentHostname, setCurrentHostname] = useState(hostname || '');

    useEffect(() => {
        if (!hostname && typeof window !== 'undefined') {
            setCurrentHostname(window.location.hostname);
        }
    }, [hostname]);

    const eventDate = useMemo(() => getSafeDate(event.date), [event.date]);
    // Atualiza a cada minuto: "HOJE" vira "AGORA" no início e sai no término sem recarregar
    const now = useNow();

    const { dayOfWeek, day, month, isEventToday, isHappeningNow } = useMemo(() => {
        if (!eventDate || !now) {
            return { dayOfWeek: '', day: '', month: '', isEventToday: false, isHappeningNow: false };
        }
        // AGORA entre o início e o término; HOJE no dia do evento (horário de Brasília)
        const status = eventDayStatus(event, now);
        return {
            dayOfWeek: formatDayOfWeekBRT(eventDate),
            day: formatDayBRT(eventDate),
            month: formatMonthBRT(eventDate),
            isEventToday: status === 'hoje',
            isHappeningNow: status === 'agora',
        };
    }, [eventDate, event, now]);

    const eventLink = getEventUrl(
        { slug: event.clubSlug, customDomain: event.clubCustomDomain }, 
        event.id, 
        event.title, 
        currentHostname,
        event.date
    );

    return (
        <Link href={eventLink} className="block group h-full">
            <Card className="bg-card rounded-2xl hover:bg-zinc-800 transition-colors duration-300 h-full overflow-hidden">
                <div className="p-3 flex items-center gap-4 h-full">
                    {/* Miniatura */}
                    <div className="relative h-16 w-16 sm:h-20 sm:w-20 shrink-0 rounded-xl overflow-hidden bg-zinc-800">
                        {logo ? (
                            <ManagedImage src={logo} alt={event.clubName || event.venue || ''} fill className="object-cover" />
                        ) : event.flyerUrl ? (
                            <ManagedImage
                                src={event.flyerUrl}
                                alt={event.title}
                                fill
                                className="object-cover object-top transition-transform duration-500 group-hover:scale-105"
                            />
                        ) : (
                            <div className="flex items-center justify-center h-full w-full">
                                <Calendar className="w-6 h-6 text-zinc-500" />
                            </div>
                        )}
                    </div>

                    {/* Data em destaque (na home, com o logo da casa, a data vai numa linha acima do nome) */}
                    {!logo && <>
                    <div className="flex flex-col items-center justify-center w-12 sm:w-14 shrink-0 text-center">
                        <span className={cn(
                            "text-[10px] font-bold uppercase tracking-[0.06em]",
                            (isEventToday || isHappeningNow) ? "text-red-500" : "text-white"
                        )}>
                            {isHappeningNow ? 'AGORA' : isEventToday ? 'HOJE' : dayOfWeek}
                        </span>
                        <span className="text-[22px] font-bold text-white leading-none my-1 tabular-nums">
                            {day}
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-white">
                            {month}
                        </span>
                    </div>

                    {/* Título, local e cidade */}
                    <div className="h-10 w-px shrink-0 bg-zinc-700" />
                    </>}
                    <div className="flex-1 min-w-0">
                        {logo && (
                            <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.06em] text-zinc-400">
                                <span className={(isEventToday || isHappeningNow) ? 'text-red-500' : 'text-white'}>{isHappeningNow ? 'Agora' : isEventToday ? 'Hoje' : dayOfWeek}</span>
                                {' · '}{day} {month}
                            </p>
                        )}
                        <h3 className="font-bold text-[15px] sm:text-base text-white truncate uppercase leading-tight">
                            {logo ? (event.clubName || event.venue || event.title) : event.title}
                        </h3>
                        {(logo || !hideVenue || subtitle) && (
                            <div className="mt-1 flex flex-col gap-0.5">
                                {/* Na home: o nome da festa logo abaixo do nome da casa */}
                                {(logo || !hideVenue) && (
                                    <span className="flex items-center gap-1 text-[11px] font-semibold text-zinc-200 uppercase tracking-[0.06em] min-w-0">
                                        <span className="truncate">{logo ? event.title : event.venue}</span>
                                        {event.clubIsVerified && <ShieldCheck className="w-3 h-3 text-blue-500 shrink-0" />}
                                    </span>
                                )}
                                {/* Subtítulo do produtor ou, se vazio, "Lista VIP · Ingressos" */}
                                {subtitle && (
                                    <EventSubtitle event={event} hasOpenList={hasOpenList} className="text-[11px] text-zinc-400 uppercase tracking-[0.06em]" />
                                )}
                            </div>
                        )}
                        {/* Promoções do cardápio que valem na noite da festa */}
                        <EventPromotionsLine clubId={event.clubProfileId} date={event.date} className="mt-1" />
                    </div>

                    {showChevron && (
                        <ChevronRight className="w-5 h-5 shrink-0 text-zinc-500 transition-colors group-hover:text-white" />
                    )}
                </div>
            </Card>
        </Link>
    )
}
