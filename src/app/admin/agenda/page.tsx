'use client';

import { useUser, useFirestore, useDoc, useMemoFirebase, useCollection, deleteDocumentNonBlocking, useFirebase } from '@/firebase';
import { doc, collection, query, orderBy } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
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

function AgendaManager({djProfile}: {djProfile: DjProfile}) {
    const { firestore } = useFirebase();
    const { toast } = useToast();

    const agendaQuery = useMemoFirebase(() => {
        if (!firestore || !djProfile.id) return null;
        return query(collection(firestore, 'djProfiles', djProfile.id, 'agenda'), orderBy('date', 'desc'));
    }, [firestore, djProfile.id]);

    const {data: events, isLoading} = useCollection<Event>(agendaQuery);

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
                <h3 className="text-2xl font-semibold mb-6 text-center md:text-left">Adicionar Novo Evento</h3>
                <EventForm djProfile={djProfile} />
            </div>
             <div className="space-y-4">
                <h3 className="text-2xl font-semibold mb-6 text-center md:text-left">Minha Agenda</h3>
                {events && events.length > 0 ? (
                    <ul className="space-y-3">
                        {events.map(event => {
                             const eventDate = event.date && typeof event.date.toDate === 'function' ? event.date.toDate() : (event.date ? new Date(event.date) : null);
                             const isValidDate = eventDate instanceof Date && !isNaN(eventDate.getTime());
                            return (
                                <li key={event.id} className="bg-zinc-900 border border-zinc-800 p-4 rounded-lg flex justify-between items-start gap-4">
                                    <div className="flex-1">
                                        <p className="font-bold text-lg">{event.title}</p>
                                        <div className="text-sm text-muted-foreground flex flex-col sm:flex-row sm:items-center gap-x-4 gap-y-1 mt-2">
                                            {isValidDate && (
                                                <span className="flex items-center gap-1.5"><Calendar className="w-4 h-4" /> {format(eventDate, "dd/MM/yy 'às' HH:mm", {locale: ptBR})}</span>
                                            )}
                                            <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4" />{event.venue}, {event.city}</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-white hover:bg-white/10 shrink-0">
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

                                </li>
                            )
                        })}
                    </ul>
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
