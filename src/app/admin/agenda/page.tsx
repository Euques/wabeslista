'use client';

import { useMemoFirebase, useCollection, deleteDocumentNonBlocking, useUser, useFirestore, useDoc } from '@/firebase';
import { doc, collection, query, orderBy } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useMemo } from 'react';
import { Loader2, Trash2, Calendar, MapPin, Edit, ExternalLink } from 'lucide-react';
import { Header } from '@/components/header';
import type { DjProfile, Event } from '@/types';
import { EventForm } from '@/components/event-form';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetFooter,
  SheetClose,
} from "@/components/ui/sheet"
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { getSafeDate } from '@/lib/utils';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Separator } from '@/components/ui/separator';
import { Clock, Info } from 'lucide-react';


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

function AgendaManager({djProfile}: {djProfile: DjProfile}) {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [editingEvent, setEditingEvent] = useState<Event | null>(null);


    const agendaQuery = useMemoFirebase(() => {
        if (!firestore || !djProfile.id) return null;
        return query(collection(firestore, 'djProfiles', djProfile.id, 'agenda'), orderBy('date', 'desc'));
    }, [firestore, djProfile.id]);

    const {data: events, isLoading} = useCollection<Event>(agendaQuery);

    const handleEdit = (event: Event) => {
        setEditingEvent(event);
    }

    const handleCancelEdit = () => {
        setEditingEvent(null);
    }

    const handleDelete = (eventId: string) => {
        if (!firestore || !djProfile.id || !eventId) return;
        const eventRef = doc(firestore, 'djProfiles', djProfile.id, 'agenda', eventId);
        deleteDocumentNonBlocking(eventRef);
        toast({
            title: "Evento Removido",
            description: "O evento foi removido da sua agenda."
        })
    }

    if (isLoading) {
        return <div className="flex justify-center items-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
    }

    return (
        <div className="grid md:grid-cols-2 gap-12">
             <div>
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-2xl font-semibold text-center md:text-left">{editingEvent ? "Editar Evento" : "Adicionar Novo Evento"}</h3>
                    {editingEvent && (
                        <Button variant="ghost" onClick={handleCancelEdit}>Cancelar Edição</Button>
                    )}
                </div>
                {djProfile && (
                  <EventForm 
                      djProfile={djProfile} 
                      eventToEdit={editingEvent}
                      onFinished={() => setEditingEvent(null)}
                  />
                )}
            </div>
             <div className="space-y-4">
                <h3 className="text-2xl font-semibold mb-6 text-center md:text-left">Minha Agenda</h3>
                {events && events.length > 0 ? (
                    <div className="space-y-3">
                        {events.filter(Boolean).map((event, index) => {
                             const eventDate = getSafeDate(event.date);
                             const dateParts = eventDate ? {
                                dayOfWeek: formatDayOfWeek(eventDate),
                                day: format(eventDate, 'dd'),
                                month: format(eventDate, 'MMM', { locale: ptBR }).toUpperCase(),
                            } : null;

                            return (
                                <div key={event.id || `event-${index}`} className="flex items-stretch gap-1">
                                    <Accordion type="single" collapsible className="w-full bg-zinc-800/50 rounded-lg hover:bg-zinc-800 transition-colors flex-1">
                                        <AccordionItem value={event.id || `event-item-${index}`} className="border-b-0">
                                            <AccordionTrigger className="p-4 w-full cursor-pointer hover:no-underline [&>svg]:hidden">
                                                <div className="flex items-center justify-between gap-4 flex-1 min-w-0">
                                                    <div className="flex items-center gap-4 flex-1 min-w-0">
                                                        {dateParts ? (
                                                            <div className="font-bold text-sm text-center text-muted-foreground w-16 shrink-0 flex flex-col">
                                                                <span className="text-xs">{dateParts.dayOfWeek}</span>
                                                                <span className="text-2xl text-white font-bold tracking-tight">{dateParts.day}</span>
                                                                <span className="text-xs">{dateParts.month}</span>
                                                            </div>
                                                        ) : (
                                                            <div className="flex items-center justify-center w-16 shrink-0">
                                                                <Calendar className="w-6 h-6 text-muted-foreground" />
                                                            </div>
                                                        )}
                                                        <div className="border-l border-zinc-700 pl-4 min-w-0 text-left">
                                                            <h3 className="font-bold text-md sm:text-lg truncate">{event.title || 'Evento sem título'}</h3>
                                                            <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                                                                <MapPin className="w-4 h-4 shrink-0" />
                                                                <span className="truncate">{event.venue || 'Local não informado'}, {event.city || 'cidade não informada'}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </AccordionTrigger>
                                            <AccordionContent className="px-4 pb-4 space-y-4">
                                                <Separator className="bg-zinc-700" />
                                                <div className="space-y-3 text-sm text-muted-foreground">
                                                    {eventDate && (
                                                        <div className="flex items-center gap-3">
                                                            <Clock className="w-4 h-4 text-primary" />
                                                            <span>{format(eventDate, "dd/MM/yyyy 'às' HH:mm'h'", { locale: ptBR })}</span>
                                                        </div>
                                                    )}
                                                    {event.address && (
                                                        <div className="flex items-start gap-3">
                                                            <MapPin className="w-4 h-4 text-primary mt-0.5" />
                                                            <span>{event.address}</span>
                                                        </div>
                                                    )}
                                                    {event.description && (
                                                        <div className="flex items-start gap-3">
                                                            <Info className="w-4 h-4 text-primary mt-0.5" />
                                                            <p className="text-pretty">{event.description}</p>
                                                        </div>
                                                    )}
                                                </div>
                                                {event.url && (
                                                    <a href={event.url} target="_blank" rel="noopener noreferrer" className="w-full">
                                                        <Button className="w-full bg-red-600 hover:bg-red-700 text-white font-bold" size="lg">
                                                        GO - Ir para o link
                                                        <ExternalLink className="ml-2 h-4 w-4" />
                                                        </Button>
                                                    </a>
                                                )}
                                            </AccordionContent>
                                        </AccordionItem>
                                    </Accordion>

                                    <div className="flex items-center flex-col gap-1">
                                        <Button variant="ghost" size="icon" onClick={() => handleEdit(event)} className="text-muted-foreground hover:text-white hover:bg-white/10 shrink-0 h-9 w-9">
                                            <Edit className="w-4 h-4" />
                                        </Button>
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0 h-9 w-9" disabled={!event.id}>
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
                                                <AlertDialogAction onClick={() => handleDelete(event.id)}>Excluir</AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                ) : (
                    <p className="text-center text-muted-foreground py-10 bg-zinc-900 rounded-lg border border-zinc-800">Nenhum evento na sua agenda.</p>
                )}
            </div>
        </div>
    )
}


export default function AdminAgendaPage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const router = useRouter();

    const djProfileRef = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        return doc(firestore, 'djProfiles', user.uid);
    }, [user, firestore]);

    const { data: djProfile, isLoading: isProfileLoading } = useDoc<DjProfile>(djProfileRef);
    const isLoading = isUserLoading || isProfileLoading;

    useEffect(() => {
        if (!isUserLoading && !user) {
            router.push('/');
        }
         if (!isUserLoading && user && !isProfileLoading && !djProfile) {
            router.push('/admin/profile');
        }
    }, [user, isUserLoading, djProfile, isProfileLoading, router]);

     if (isLoading || !djProfile) {
        return (
            <div className="flex flex-col min-h-screen bg-background">
                <Header />
                <div className="flex-1 flex justify-center items-center">
                    <Loader2 className="w-12 h-12 animate-spin text-primary" />
                </div>
            </div>
        );
    }
    
    if (!user) {
        return (
            <div className="flex flex-col min-h-screen bg-background">
                <Header />
                <div className="flex-1 flex flex-col justify-center items-center text-center p-4">
                    <h1 className="text-2xl font-bold text-destructive mb-4">Acesso Negado</h1>
                    <p className="text-lg text-muted-foreground">Você precisa estar logado para acessar esta página.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col min-h-screen bg-background text-white">
            <Header />
            <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-8">
                 <div className="text-center mb-8">
                    <h1 className="text-3xl font-bold">Gerenciar Agenda</h1>
                    <p className="text-muted-foreground mt-2">
                        Adicione, visualize e remova seus eventos para manter seu público informado.
                    </p>
                </div>
                <AgendaManager djProfile={djProfile} />
            </main>
        </div>
    );
}
