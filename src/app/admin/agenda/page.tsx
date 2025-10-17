'use client';

import { useMemoFirebase, useCollection, deleteDocumentNonBlocking, useUser, useFirestore, useDoc } from '@/firebase';
import { doc, collection, query, orderBy } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Loader2, Trash2, Calendar, MapPin, Edit } from 'lucide-react';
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
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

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
                             const eventDate = event.date && typeof event.date.toDate === 'function' ? event.date.toDate() : (event.date ? new Date(event.date) : null);
                             const isValidDate = eventDate instanceof Date && !isNaN(eventDate.getTime());
                             const dateParts = isValidDate ? {
                                dayOfWeek: formatDayOfWeek(eventDate),
                                day: format(eventDate, 'dd'),
                                month: format(eventDate, 'MMM', { locale: ptBR }).toUpperCase(),
                            } : null;

                            return (
                                <div key={event.id} className="bg-zinc-800/50 rounded-lg p-4 flex items-center justify-between gap-4">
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
                                    <div className="flex items-center gap-1">
                                        <Button variant="ghost" size="icon" onClick={() => handleEdit(event)} className="text-muted-foreground hover:text-white hover:bg-white/10 shrink-0">
                                            <Edit className="w-4 h-4" />
                                        </Button>
                                        <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0">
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
         if (!isProfileLoading && !djProfile) {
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
    
    if (!user || !djProfile) {
        return (
            <div className="flex flex-col min-h-screen bg-background">
                <Header />
                <div className="flex-1 flex flex-col justify-center items-center text-center p-4">
                    <h1 className="text-2xl font-bold text-destructive mb-4">Acesso Negado</h1>
                    <p className="text-lg text-muted-foreground">Você precisa estar logado e ter um perfil de DJ para acessar esta página.</p>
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
