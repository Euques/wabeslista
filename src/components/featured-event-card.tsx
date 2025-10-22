'use client';
import type { Event } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";
import { ManagedImage } from "./managed-image";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { getSafeDate } from "@/lib/utils";
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Calendar, ShieldCheck } from "lucide-react";

export function FeaturedEventCard({ event }: { event: Event }) {
    const eventDate = getSafeDate(event.date);
    const formattedDate = eventDate ? format(eventDate, "dd MMM, yyyy 'às' HH:mm", { locale: ptBR }) : 'Data a confirmar';

    return (
        <Link href={`/djs/${event.djSlug}`} className="block group h-full">
            <Card className="overflow-hidden bg-card border-none h-full flex flex-col">
                <div className="relative">
                    <ManagedImage
                        src={event.flyerUrl || 'https://picsum.photos/seed/event-placeholder/600/600'}
                        alt={event.title || 'Flyer do evento'}
                        width={600}
                        height={600}
                        className="object-cover aspect-square w-full"
                        data-ai-hint="event flyer"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <div className="absolute bottom-4 left-4 text-white">
                        <h3 className="text-xl font-bold drop-shadow-lg">{event.title}</h3>
                        <p className="text-sm text-white/90 drop-shadow-md">{event.venue}</p>
                    </div>
                </div>

                <CardContent className="p-4 flex-grow flex flex-col">
                    <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10 border-2 border-zinc-700">
                             <AvatarImage src={event.djProfilePictureUrl} data-ai-hint="dj portrait" />
                             <AvatarFallback>{event.djName ? event.djName.substring(0, 2) : 'DJ'}</AvatarFallback>
                        </Avatar>
                        <div>
                            <p className="font-semibold text-sm text-white">{event.djName}</p>
                             <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <span>Artista</span>
                                {event.djIsVerified && <ShieldCheck className="w-3 h-3 text-blue-500" />}
                            </div>
                        </div>
                    </div>
                    <div className="border-t border-zinc-800 my-3"/>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mt-auto">
                        <Calendar className="w-4 h-4" />
                        <span>{formattedDate}</span>
                    </div>
                </CardContent>
            </Card>
        </Link>
    )
}
