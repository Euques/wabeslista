'use client';
import type { Event } from "@/types";
import { eventDayStatus, getSafeDate, formatInBRT, formatTimeBRT } from "@/lib/utils";
import { useNow } from "@/hooks/use-now";

import { Calendar, Disc3, MapPin } from "lucide-react";
import { EditButton } from "./card-controls";
import { ManagedImage } from "./managed-image";

interface AdminEventItemProps {
    event: Event;
    onEdit: (event: Event) => void;
    /** Agenda da casa: etiqueta do produtor dono do evento */
    showProducer?: boolean;
}

/** Cartão do evento na agenda do admin (excluir fica dentro do painel de edição). */
export function AdminEventItem({ event, onEdit, showProducer }: AdminEventItemProps) {
    // Atualiza a cada minuto: "HOJE" vira "AGORA" no início e sai no término sem recarregar
    const now = useNow();
    const mounted = !!now;

    if (!event) return null;

    const eventDate = getSafeDate(event.date);
    // AGORA entre o início e o término; HOJE no dia do evento (horário de Brasília)
    const status = now ? eventDayStatus(event, now) : null;
    const isEventToday = status === 'hoje';
    const isHappeningNow = status === 'agora';
    
    const formattedDate = eventDate && mounted ? formatInBRT(eventDate, { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) : '...';

    const getDateLabel = () => {
        if (!mounted) return "...";
        if (isHappeningNow) {
            return `AGORA - ${formattedDate}`;
        }
        if (isEventToday) {
            return `HOJE - ${formattedDate}`;
        }
        return formattedDate;
    };


    return (
        <div className="flex items-start gap-3 p-3 rounded-lg bg-zinc-800/50 transition-colors">
            {event.flyerUrl ? (
                <ManagedImage
                    src={event.flyerUrl}
                    alt={`Flyer do evento ${event.title}`}
                    fill
                    className="object-cover object-top"
                    wrapperClassName="relative h-16 w-16 shrink-0 rounded-md overflow-hidden"
                />
            ) : (
                <div className="h-16 w-16 shrink-0 rounded-md bg-zinc-700/50 flex items-center justify-center">
                    <Calendar className="w-6 h-6 text-white" />
                </div>
            )}
            
            <div className="flex-1 flex flex-col sm:flex-row sm:items-start sm:justify-between min-w-0">
                <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-md truncate text-white">{event.title || 'Evento sem título'}</h3>
                    <div className="flex items-center gap-1.5 text-xs text-white mt-1 font-medium">
                        <MapPin className="w-4 h-4 shrink-0" />
                        <span className="truncate">{[event.venue || event.clubName, event.subtitle?.trim()].filter(Boolean).join(' · ')}</span>
                    </div>
                     <div className="flex items-center gap-1.5 text-xs text-white mt-1 font-medium">
                        <Calendar className="w-4 h-4 shrink-0" />
                        <span className={(mounted && (isEventToday || isHappeningNow)) ? 'font-bold text-red-500' : ''}>
                           {getDateLabel()}
                        </span>
                    </div>
                    {showProducer && event.producerUid && (
                        <span className="mt-1.5 inline-flex max-w-full items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-zinc-200">
                            <Disc3 className="h-3 w-3 shrink-0" />
                            <span className="truncate">Produtor: {event.producerName || '—'}</span>
                        </span>
                    )}
                </div>

                <div className="flex items-center justify-end w-full sm:w-auto mt-2 sm:mt-0 sm:ml-2">
                    <EditButton label="Editar evento" onClick={() => onEdit(event)} />
                </div>
            </div>
        </div>
    )
}