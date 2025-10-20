'use client';
import type { Event } from "@/types";
import { getSafeDate } from "@/lib/utils";
import { format, isToday } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Calendar, MapPin, Edit, Trash2 } from "lucide-react";
import { Button } from "./ui/button";
import Image from "next/image";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

interface AdminEventItemProps {
    event: Event;
    onEdit: (event: Event) => void;
    onDelete: (eventId: string) => void;
}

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

export function AdminEventItem({ event, onEdit, onDelete }: AdminEventItemProps) {
    if (!event) return null;
    
    const eventDate = getSafeDate(event.date);
    const isEventToday = eventDate ? isToday(eventDate) : false;

    const dateParts = eventDate ? {
        dayOfWeek: formatDayOfWeek(eventDate),
        day: format(eventDate, 'dd'),
        month: format(eventDate, 'MMM', { locale: ptBR }).toUpperCase(),
    } : null;

    return (
        <div className="flex items-start gap-3 p-3 rounded-lg bg-zinc-800/50 hover:bg-zinc-800 transition-colors">
            {event.flyerUrl ? (
                <div className="relative h-16 w-16 shrink-0 rounded-md overflow-hidden">
                    <Image
                        src={event.flyerUrl}
                        alt={`Flyer do evento ${event.title}`}
                        fill
                        className="object-cover"
                    />
                </div>
            ) : (
                <div className="h-16 w-16 shrink-0 rounded-md bg-zinc-700/50 flex items-center justify-center">
                    <Calendar className="w-6 h-6 text-muted-foreground" />
                </div>
            )}
            
            {dateParts ? (
                <div className="font-bold text-sm text-center text-muted-foreground w-12 shrink-0 flex flex-col pt-1">
                    <span className={isEventToday ? "text-xs font-bold text-red-500" : "text-xs"}>
                        {isEventToday ? 'HOJE' : dateParts.dayOfWeek}
                    </span>
                    <span className="text-2xl text-white font-bold tracking-tight">{dateParts.day}</span>
                    <span className="text-xs">{dateParts.month}</span>
                </div>
            ) : (
                <div className="flex items-center justify-center w-12 shrink-0 h-16">
                    <Calendar className="w-5 h-5 text-muted-foreground" />
                </div>
            )}

            <div className="flex-1 flex flex-col sm:flex-row sm:items-start sm:justify-between min-w-0 border-l border-zinc-700 pl-3">
                <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-md truncate">{event.title || 'Evento sem título'}</h3>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
                        <MapPin className="w-4 h-4 shrink-0" />
                        <span className="truncate">{event.venue || 'Local não informado'}, {event.city || 'cidade não informada'}</span>
                    </div>
                     <div className="flex sm:hidden items-center gap-1 mt-2">
                        <Button variant="ghost" size="sm" onClick={() => onEdit(event)} className="text-muted-foreground hover:text-white hover:bg-white/10 h-8 px-2">
                            <Edit className="w-4 h-4 mr-1" /> Editar
                        </Button>
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive hover:bg-destructive/10 h-8 px-2" disabled={!event.id}>
                                    <Trash2 className="w-4 h-4 mr-1" /> Excluir
                                </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                <AlertDialogTitle>Você tem certeza?</AlertDialogTitle>
                                <AlertDialogDescription>
                                    Essa ação não pode ser desfeita. Isso excluirá permanentemente o evento da sua agenda.
                                </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction onClick={() => onDelete(event.id!)}>Excluir</AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    </div>
                </div>

                <div className="hidden sm:flex items-center gap-1 sm:ml-2">
                    <Button variant="ghost" size="icon" onClick={() => onEdit(event)} className="text-muted-foreground hover:text-white hover:bg-white/10 shrink-0 h-8 w-8">
                        <Edit className="w-4 h-4" />
                    </Button>
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0 h-8 w-8" disabled={!event.id}>
                                <Trash2 className="w-4 h-4" />
                            </Button>
                        </AlertDialogTrigger>
                         <AlertDialogContent>
                            <AlertDialogHeader>
                            <AlertDialogTitle>Você tem certeza?</AlertDialogTitle>
                            <AlertDialogDescription>
                                Essa ação não pode ser desfeita. Isso excluirá permanentemente o evento da sua agenda.
                            </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction onClick={() => onDelete(event.id!)}>Excluir</AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </div>
            </div>
        </div>
    )
}
