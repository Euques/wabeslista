'use client';
import type { Event } from "@/types";
import { Card } from "@/components/ui/card";
import Link from "next/link";
import { getSafeDate, formatDayOfWeekBRT as formatDayOfWeek, getEventUrl } from "@/lib/utils";
import { format, isToday } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Calendar, ShieldCheck, MapPin } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { useMemo, useState, useEffect } from 'react';

export function SimpleEventCard({ event, hostname }: { event: Event, hostname?: string }) {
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
        const eventEndTime = new Date(date.getTime() + 6 * 60 * 60 * 1000);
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
            <Card className="bg-card hover:bg-zinc-800/50 transition-colors h-full">
                 <div className="p-4 flex items-center gap-4 h-full">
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
                     <div className="border-l border-zinc-700 pl-4 flex-1 min-w-0 flex flex-col h-full">
                        <h3 className="font-bold truncate text-white">{event.title}</h3>
                        <div className="flex items-center gap-1.5 text-sm text-white mt-1 font-medium">
                            <MapPin className="w-4 h-4 shrink-0" />
                            <span className="truncate">{event.venue}, {event.city}</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-white mt-2 pt-1 flex-grow items-end font-medium">
                            <div className="flex items-center gap-2 hover:underline">
                                <Avatar className="h-6 w-6">
                                    <AvatarImage src={event.clubProfilePictureUrl} data-ai-hint="club logo" />
                                    <AvatarFallback>{event.clubName ? event.clubName.substring(0, 2) : 'CL'}</AvatarFallback>
                                </Avatar>
                                <span className="font-semibold text-white">{event.clubIsVerified && <ShieldCheck className="w-3 h-3 text-blue-500 inline-block mr-1" />} {event.clubName}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </Card>
        </Link>
    )
}
