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

const getSafeDate = (date: any): Date | null => {
    if (!date) return null;
    try {
        const d = date && typeof date.toDate === 'function' ? date.toDate() : new Date(date);
        if (d instanceof Date && !isNaN(d.getTime())) {
            return d;
        }
        return null;
    } catch (e) {
        return null;
    }
};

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
        if (!firestore || !djProfile.id) return;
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
                        <Button variant="ghost" onClick={handleCancelEdit}>Cancelar</Button>
                    )}
                </div>
                <EventForm 
                    djProfile={djProfile} 
                    eventToEdit={editingEvent}
                    onFinished={() => setEditingEvent(null)}
                />
            </div>
             <div className="space-y-4">
                <h3 className="text-2xl font-semibold mb-6 text-center md:text-left">Minha Agenda</h3>
                {events && events.length > 0 ? (
                    <div className="space-y-3">
                        {events.map(event => {
                             const eventDate = getSafeDate(event.date);
                             const dateParts = eventDate ? {
                                dayOfWeek: formatDayOfWeek(eventDate),
                                day: format(eventDate, 'dd'),
                                month: format(eventDate, 'MMM', { locale: ptBR }).toUpperCase(),
                            } : null;

                            return (
                                <div key={event.id} className="flex items-center gap-1">
                                    <Sheet>
                                        <SheetTrigger asChild>
                                            <div className="bg-zinc-800/50 rounded-lg p-4 flex items-center justify-between gap-4 cursor-pointer hover:bg-zinc-800 transition-colors flex-1 min-w-0">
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
                                                    <div className="border-l border-zinc-700 pl-4 min-w-0">
                                                        <h3 className="font-bold text-md sm:text-lg truncate">{event.title}</h3>
                                                        <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                                                            <MapPin className="w-4 h-4 shrink-0" />
                                                            <span className="truncate">{event.venue}, {event.city}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </SheetTrigger>
                                        <SheetContent side="bottom" className="bg-zinc-900/95 backdrop-blur-sm border-t border-zinc-800 text-white overflow-y-auto h-auto rounded-t-2xl pb-8">
                                            <SheetClose className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-secondary text-white" />
                                            <div className="w-full flex justify-center pt-2 pb-4">
                                                <div className="w-12 h-1.5 bg-zinc-700 rounded-full" />
                                            </div>
                                            <SheetHeader className="text-center">
                                                <SheetTitle className="text-xl font-bold">{event.title}</SheetTitle>
                                                <SheetDescription className="text-muted-foreground">
                                                {event.venue}, {event.city}
                                                </SheetDescription>
                                            </SheetHeader>
                                            <div className="py-6 space-y-4 max-w-sm mx-auto">
                                                <div className="flex items-center justify-center gap-3">
                                                <Calendar className="w-5 h-5 text-primary"/>
                                                    {eventDate ? (
                                                    <p className="text-muted-foreground">{format(eventDate, "dd/MM/yyyy 'às' HH:mm'h'", { locale: ptBR })}</p>
                                                    ) : (
                                                    <p className="text-muted-foreground">Data não especificada</p>
                                                    )}
                                                </div>
                                            </div>
                                            {event.url && (
                                                <SheetFooter className="max-w-sm mx-auto w-full">
                                                <a href={event.url} target="_blank" rel="noopener noreferrer" className="w-full">
                                                    <Button className="w-full bg-red-600 hover:bg-red-700 text-white font-bold" size="lg">
                                                    GO - Ir para o link
                                                    <ExternalLink className="ml-2 h-4 w-4" />
                                                    </Button>
                                                </a>
                                                </SheetFooter>
                                            )}
                                        </SheetContent>
                                    </Sheet>

                                    <div className="flex items-center flex-col gap-1">
                                        <Button variant="ghost" size="icon" onClick={() => handleEdit(event)} className="text-muted-foreground hover:text-white hover:bg-white/10 shrink-0 h-9 w-9">
                                            <Edit className="w-4 h-4" />
                                        </Button>
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0 h-9 w-9">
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
         if (!isProfileLoading && user && !djProfile) {
            router.push('/admin/profile');
        }
    }, [user, isUserLoading, djProfile, isProfileLoading, router]);

     if (isLoading) {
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
                {djProfile ? (
                  <AgendaManager djProfile={djProfile} />
                ) : (
                  <div className="flex justify-center items-center py-10">
                     <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                     <p className="ml-4 text-muted-foreground">Carregando perfil do DJ...</p>
                  </div>
                )}
            </main>
        </div>
    );
}
