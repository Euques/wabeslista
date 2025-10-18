'use client';

import { useMemoFirebase, useCollection, deleteDocumentNonBlocking, useUser, useFirestore, useDoc } from '@/firebase';
import { doc, collection, query, orderBy } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useMemo } from 'react';
import { Loader2, Trash2, Calendar, MapPin, Edit, PlusCircle } from 'lucide-react';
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
} from "@/components/ui/sheet"
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { getSafeDate } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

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

export default function AdminAgendaPage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const router = useRouter();
    const { toast } = useToast();
    
    const [sheetOpen, setSheetOpen] = useState(false);
    const [editingEvent, setEditingEvent] = useState<Event | null>(null);

    const djProfileRef = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        return doc(firestore, 'djProfiles', user.uid);
    }, [user, firestore]);

    const { data: djProfile, isLoading: isProfileLoading } = useDoc<DjProfile>(djProfileRef);
    
    const agendaQuery = useMemoFirebase(() => {
        if (!firestore || !user?.uid) return null;
        return query(collection(firestore, 'djProfiles', user.uid, 'agenda'), orderBy('date', 'desc'));
    }, [firestore, user?.uid]);

    const {data: events, isLoading: areEventsLoading} = useCollection<Event>(agendaQuery);

    const isLoading = isUserLoading || isProfileLoading || areEventsLoading;

    useEffect(() => {
        if (!isUserLoading && !user) {
            router.push('/');
        }
         if (!isUserLoading && user && !isProfileLoading && !djProfile) {
            router.push('/admin/profile');
        }
    }, [user, isUserLoading, djProfile, isProfileLoading, router]);

    const handleAddNew = () => {
        setEditingEvent(null);
        setSheetOpen(true);
    };

    const handleEdit = (event: Event) => {
        setEditingEvent(event);
        setSheetOpen(true);
    };
    
    const handleSheetClose = () => {
        setSheetOpen(false);
        setEditingEvent(null);
    }

    const handleDelete = (eventId: string) => {
        if (!firestore || !user?.uid || !eventId) return;
        const eventRef = doc(firestore, 'djProfiles', user.uid, 'agenda', eventId);
        deleteDocumentNonBlocking(eventRef);
        toast({
            title: "Evento Removido",
            description: "O evento foi removido da sua agenda."
        })
    }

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

    return (
        <div className="flex flex-col min-h-screen bg-background text-white">
            <Header />
            <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-8">
                 <div className="flex justify-between items-center">
                    <div className="text-left">
                        <h1 className="text-3xl font-bold">Gerenciar Agenda</h1>
                        <p className="text-muted-foreground mt-2">
                            Adicione, visualize e remova seus eventos.
                        </p>
                    </div>
                    <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                        <SheetTrigger asChild>
                            <Button onClick={handleAddNew}>
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Adicionar Evento
                            </Button>
                        </SheetTrigger>
                        <SheetContent className="bg-background/90 backdrop-blur-sm w-full sm:max-w-lg overflow-y-auto">
                            <SheetHeader>
                                <SheetTitle>{editingEvent ? "Editar Evento" : "Adicionar Novo Evento"}</SheetTitle>
                                <SheetDescription>
                                    {editingEvent ? "Atualize os detalhes do seu evento." : "Preencha as informações do novo evento."}
                                </SheetDescription>
                            </SheetHeader>
                            <div className="mt-6">
                                <EventForm 
                                    djProfile={djProfile} 
                                    eventToEdit={editingEvent}
                                    onFinished={handleSheetClose}
                                />
                            </div>
                        </SheetContent>
                    </Sheet>
                </div>
                
                <Card className="bg-zinc-900 border-zinc-800">
                    <CardHeader>
                        <CardTitle>Minha Agenda</CardTitle>
                        <CardDescription>
                            {events && events.length > 0 ? `Você tem ${events.length} evento(s) cadastrado(s).` : "Nenhum evento cadastrado."}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {areEventsLoading ? (
                             <div className="flex justify-center items-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
                        ) : events && events.length > 0 ? (
                            <div className="space-y-3">
                                {events.filter(Boolean).map((event) => {
                                     const eventDate = getSafeDate(event.date);
                                     const dateParts = eventDate ? {
                                        dayOfWeek: formatDayOfWeek(eventDate),
                                        day: format(eventDate, 'dd'),
                                        month: format(eventDate, 'MMM', { locale: ptBR }).toUpperCase(),
                                    } : null;

                                    return (
                                        <div key={event.id} className="flex items-center gap-2 p-3 rounded-lg bg-zinc-800/50 hover:bg-zinc-800 transition-colors">
                                            {dateParts ? (
                                                <div className="font-bold text-sm text-center text-muted-foreground w-14 shrink-0 flex flex-col">
                                                    <span className="text-xs">{dateParts.dayOfWeek}</span>
                                                    <span className="text-xl text-white font-bold tracking-tight">{dateParts.day}</span>
                                                    <span className="text-xs">{dateParts.month}</span>
                                                </div>
                                            ) : (
                                                <div className="flex items-center justify-center w-14 shrink-0">
                                                    <Calendar className="w-5 h-5 text-muted-foreground" />
                                                </div>
                                            )}
                                            <div className="flex-1 min-w-0 border-l border-zinc-700 pl-3">
                                                <h3 className="font-bold text-md truncate">{event.title || 'Evento sem título'}</h3>
                                                <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-1">
                                                    <MapPin className="w-4 h-4 shrink-0" />
                                                    <span className="truncate">{event.venue || 'Local não informado'}, {event.city || 'cidade não informada'}</span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1">
                                                <Button variant="ghost" size="icon" onClick={() => handleEdit(event)} className="text-muted-foreground hover:text-white hover:bg-white/10 shrink-0 h-8 w-8">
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
                                                        <AlertDialogAction onClick={() => handleDelete(event.id!)}>Excluir</AlertDialogAction>
                                                        </AlertDialogFooter>
                                                    </AlertDialogContent>
                                                </AlertDialog>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        ) : (
                            <p className="text-center text-muted-foreground py-10">Nenhum evento na sua agenda.</p>
                        )}
                    </CardContent>
                </Card>
            </main>
        </div>
    );
}

    