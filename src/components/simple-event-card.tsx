'use client';
import type { Event } from "@/types";
import { Card } from "@/components/ui/card";
import Link from "next/link";
import { getSafeDate } from "@/lib/utils";
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Calendar, ShieldCheck, MapPin } from "lucide-react";
import { ManagedImage } from "./managed-image";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";

export function SimpleEventCard({ event }: { event: Event }) {
    const eventDate = getSafeDate(event.date);
    const formattedDate = eventDate ? format(eventDate, "dd/MM/yy 'às' HH:mm", { locale: ptBR }) : 'Data a confirmar';

    return (
        <Card className="bg-card border-none hover:bg-zinc-800/50 transition-colors h-full">
            <div className="p-4 flex items-start gap-4 h-full">
                 {event.flyerUrl ? (
                    <Link href={`/djs/${event.djSlug}`} className="block">
                        <ManagedImage
                            src={event.flyerUrl}
                            alt={`Flyer do evento ${event.title}`}
                            width={80}
                            height={80}
                            className="object-cover rounded-md aspect-square"
                            wrapperClassName="w-20 h-20 shrink-0"
                        />
                    </Link>
                ) : (
                     <div className="h-20 w-20 shrink-0 rounded-md bg-zinc-700/50 flex items-center justify-center">
                        <Calendar className="w-8 h-8 text-muted-foreground" />
                    </div>
                )}
                <div className="flex-1 min-w-0 flex flex-col h-full">
                    <Link href={`/djs/${event.djSlug}`} className="block">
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
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mt-2 pt-1 flex-grow items-end">
                        <Link href={`/djs/${event.djSlug}`} className="flex items-center gap-2 hover:underline">
                            <Avatar className="h-6 w-6">
                                <AvatarImage src={event.djProfilePictureUrl} data-ai-hint="dj portrait" />
                                <AvatarFallback>{event.djName ? event.djName.substring(0, 2) : 'DJ'}</AvatarFallback>
                            </Avatar>
                            <span className="font-semibold">{event.djName}</span>
                            {event.djIsVerified && <ShieldCheck className="w-3 h-3 text-blue-500" />}
                        </Link>
                    </div>
                </div>
            </div>
        </Card>
    )
}
