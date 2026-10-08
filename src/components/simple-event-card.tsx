'use client';
import type { Event } from "@/types";
import { Card } from "@/components/ui/card";
import Link from "next/link";
import { getSafeDate, formatDayOfWeekBRT, formatDayBRT, formatMonthBRT, getEventUrl, cn } from "@/lib/utils";
import { isToday } from 'date-fns';
import { MapPin, ShieldCheck, Calendar } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { useMemo, useState, useEffect } from 'react';
import { ManagedImage } from "./managed-image";

export function SimpleEventCard({ event, hostname }: { event: Event, hostname?: string }) {
    const [mounted, setMounted] = useState(false);
    const [currentHostname, setCurrentHostname] = useState(hostname || '');

    useEffect(() => {
        setMounted(true);
        if (!hostname && typeof window !== 'undefined') {
            setCurrentHostname(window.location.hostname);
        }
    }, [hostname]);

    const eventDate = useMemo(() => getSafeDate(event.date), [event.date]);
    
    const { dayOfWeek, day, month, isEventToday, isHappeningNow } = useMemo(() => {
        if (!eventDate || !mounted) {
            return { dayOfWeek: '', day: '', month: '', isEventToday: false, isHappeningNow: false };
        }
        
        const now = new Date();
        const today = isToday(eventDate);
        const eventEndTime = new Date(eventDate.getTime() + 6 * 60 * 60 * 1000);
        const happeningNow = now >= eventDate && now <= eventEndTime;
        
        return {
            dayOfWeek: formatDayOfWeekBRT(eventDate),
            day: formatDayBRT(eventDate),
            month: formatMonthBRT(eventDate),
            isEventToday: today,
            isHappeningNow: happeningNow
        };
    }, [eventDate, mounted]);

    const eventLink = getEventUrl(
        { slug: event.clubSlug, customDomain: event.clubCustomDomain }, 
        event.id, 
        event.title, 
        currentHostname
    );

    return (
        <Link href={eventLink} className="block group h-full">
            <Card className="bg-[#121212] border-none rounded-[2rem] hover:bg-zinc-800/40 transition-all duration-300 h-full overflow-hidden">
                 <div className="p-4 flex items-center gap-4 h-full">
                    {/* Flyer Section */}
                    <div className="relative h-20 w-20 shrink-0 rounded-2xl overflow-hidden bg-zinc-900 border border-white/5">
                        {event.flyerUrl ? (
                            <ManagedImage
                                src={event.flyerUrl}
                                alt={event.title}
                                fill
                                className="object-cover transition-transform duration-500 group-hover:scale-110"
                            />
                        ) : (
                            <div className="flex items-center justify-center h-full w-full">
                                <Calendar className="w-6 h-6 text-zinc-800" />
                            </div>
                        )}
                    </div>

                    {/* Date Block Section */}
                    <div className="flex flex-col items-center justify-center w-14 shrink-0 text-center">
                        <span className={cn(
                            "text-[9px] font-black uppercase tracking-tighter",
                            (isEventToday || isHappeningNow) ? "text-red-500" : "text-zinc-500"
                        )}>
                            {isHappeningNow ? 'AGORA' : isEventToday ? 'HOJE' : dayOfWeek}
                        </span>
                        <span className="text-2xl font-black text-white leading-none my-0.5 tracking-tighter">
                            {day}
                        </span>
                        <span className="text-[9px] font-black uppercase text-zinc-500 tracking-widest">
                            {month}
                        </span>
                    </div>

                    {/* Vertical Divider */}
                    <div className="w-px h-12 bg-zinc-800/50" />

                    {/* Info Section */}
                    <div className="flex-1 min-w-0 flex flex-col justify-center py-1">
                        <h3 className="font-black text-xs sm:text-sm text-white truncate uppercase tracking-tight group-hover:text-primary transition-colors">
                            {event.title}
                        </h3>
                        
                        <div className="flex items-center gap-1.5 text-[10px] text-zinc-400 mt-1 font-bold uppercase truncate">
                            <MapPin className="w-3 h-3 shrink-0 text-zinc-600" />
                            <span className="truncate">{event.venue}, {event.city}</span>
                        </div>

                        <div className="flex items-center gap-2 mt-2">
                            <Avatar className="h-5 w-5 border border-white/5">
                                <AvatarImage src={event.clubProfilePictureUrl} />
                                <AvatarFallback className="bg-zinc-800 text-[8px] font-black">{event.clubName?.substring(0, 2).toUpperCase()}</AvatarFallback>
                            </Avatar>
                            <div className="flex items-center gap-1 min-w-0">
                                <span className="text-[10px] font-black text-zinc-300 uppercase tracking-tight truncate">{event.clubName}</span>
                                {event.clubIsVerified && <ShieldCheck className="w-3 h-3 text-blue-500 shrink-0" />}
                            </div>
                        </div>
                    </div>
                </div>
            </Card>
        </Link>
    )
}
