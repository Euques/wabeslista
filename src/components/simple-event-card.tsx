'use client';
import type { Event } from "@/types";
import { Card } from "@/components/ui/card";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { getSafeDate } from "@/lib/utils";
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Calendar, ShieldCheck, MapPin } from "lucide-react";

export function SimpleEventCard({ event }: { event: Event }) {
    const eventDate = getSafeDate(event.date);
    const formattedDate = eventDate ? format(eventDate, "dd/MM/yy 'às' HH:mm", { locale: ptBR }) : 'Data a confirmar';

    return (
        <Card className="bg-card border-none hover:bg-zinc-800/50">
            <div className="p-4">
                <div className="flex items-start gap-4">
                     <div className="flex-1 min-w-0">
                        <Link href={`/djs/${event.djSlug}`}>
                            <h3 className="font-bold truncate text-white hover:underline">{event.title}</h3>
                        </Link>
                        <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-1">
                            <MapPin className="w-4 h-4 shrink-0" />
                            <span className="truncate">{event.venue}, {event.city}</span>
                        </div>
                         <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-1">
                            <Calendar className="w-4 h-4 shrink-0" />
                            <span>{formattedDate}</span>
                        </div>
                    </div>
                    <Link href={`/djs/${event.djSlug}`} className="shrink-0">
                        <div className="flex flex-col items-center gap-2">
                             <Avatar className="h-12 w-12 border-2 border-zinc-700">
                                <AvatarImage src={event.djProfilePictureUrl} data-ai-hint="dj portrait" />
                                <AvatarFallback>{event.djName ? event.djName.substring(0, 2) : 'DJ'}</AvatarFallback>
                            </Avatar>
                             <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <span className="font-semibold">{event.djName}</span>
                                {event.djIsVerified && <ShieldCheck className="w-3 h-3 text-blue-500" />}
                            </div>
                        </div>
                    </Link>
                </div>
            </div>
        </Card>
    )
}
