'use client';

import { useMemoFirebase, useCollection, deleteDocument, useUser, useFirestore, useDoc } from '@/firebase';
import { doc, collection, query, orderBy } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useMemo } from 'react';
import { Loader2, PlusCircle } from 'lucide-react';
import { Header } from '@/components/header';
import type { NightclubProfile, Event } from '@/types';
import { EventForm } from '@/components/event-form';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { AdminEventItem } from '@/components/admin-event-item';
import type { User } from 'firebase/auth';
import { getSafeDate } from '@/lib/utils';
import { Separator } from '@/components/ui/separator';

function AdminEventFormWrapper({ 
    user, 
    clubProfile, 
    eventToEdit,
    onFinished
}: { 
    user: User, 
    clubProfile: NightclubProfile, 
    eventToEdit: Event | null,
    onFinished: () => void
}) {
    const firestore = useFirestore();

    if (!firestore) return <Loader2 className="w-6 h-6 animate-spin" />;

    return (
        <EventForm 
            user={user}
            firestore={firestore}
            clubProfile={clubProfile} 
            eventToEdit={eventToEdit}
            onFinished={onFinished}
        />
    )
}

export default function AdminAgendaPage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const router = useRouter();
    const { toast } = useToast();
    
    const [sheetOpen, setSheetOpen] = useState(false);
    const [editingEvent, setEditingEvent] = useState<Event | null>(null);

    const clubProfileRef = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        return doc(firestore, 'nightclubProfiles', user.uid);
    }, [user, firestore]);

    const { data: clubProfile, isLoading: isProfileLoading } = useDoc<NightclubProfile>(clubProfileRef);
    
    useEffect(() => {
        // 1. Redireciona para o login se não estiver autenticado
        if (!isUserLoading && !user) {
            router.push('/login');
            return;
        }

        // 2. Filtro para Novos Usuários: Só redireciona se o carregamento do perfil terminou 
        // e o documento realmente não existe (null).
        if (!isUserLoading && user && !isProfileLoading && !clubProfile) {
            router.push('/admin/profile');
        }
    }, [user, isUserLoading, clubProfile, isProfileLoading, router]);

    const agendaQuery = useMemoFirebase(() => {
        if (!firestore || !user?.uid) return null;
        return query(collection(firestore, 'nightclubProfiles', user.uid, 'agenda'), orderBy('date', 'desc'));
    }, [firestore, user?.uid]);

    const {data: allEvents, isLoading: areEventsLoading} = useCollection<Event>(agendaQuery);

    const { upcomingEvents, pastEvents } = useMemo(() => {
        if (!allEvents) return { upcomingEvents: [], pastEvents: [] };
        const now = new Date();
        const upcoming: Event[] = [];
        const past: Event[] = [];
        allEvents.forEach(event => {
            const eventDate = getSafeDate(event.date);
            if (eventDate) {
                const eventEndTime = new Date(eventDate.getTime() + 6 * 60 * 60 * 1000); // Duração aproximada do evento
                if (eventEndTime >= now) {
                    upcoming.push(event);
                } else {
                    past.push(event);
                }
            }
        });
        return { upcomingEvents: upcoming.sort((a,b) => getSafeDate(a.date)!.getTime() - getSafeDate(b.date)!.getTime()), pastEvents: past };
    }, [allEvents]);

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

    const handleDelete = async (eventId: string) => {
        if (!firestore || !user?.uid || !eventId) return;
        const eventRef = doc(firestore, 'nightclubProfiles', user.uid, 'agenda', eventId);
        try {
            await deleteDocument(eventRef);
            toast({
                title: "Evento Removido",
                description: "O evento foi removido da sua agenda."
            })
        } catch(e) {
            toast({
                variant: 'destructive',
                title: "Falha ao remover",
                description: "Não foi possível remover o evento. Tente novamente.",
            });
        }
    }

    // Enquanto carrega o usuário ou o perfil, ou se o usuário não tem perfil e ainda não redirecionou
    if (isUserLoading || isProfileLoading || !user || !clubProfile) {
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
                            <Button onClick={handleAddNew} className="rounded-full bg-white text-black hover:bg-zinc-200 font-bold">
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Adicionar Evento
                            </Button>
                        </SheetTrigger>
                        <SheetContent className="bg-zinc-950 border-l border-zinc-800 w-full sm:max-w-lg overflow-y-auto">
                            <SheetHeader>
                                <SheetTitle>{editingEvent ? "Editar Evento" : "Adicionar Novo Evento"}</SheetTitle>
                                <SheetDescription>
                                    {editingEvent ? "Atualize os detalhes do seu evento." : "Preencha as informações do novo evento."}
                                </SheetDescription>
                            </SheetHeader>
                            <div className="mt-6">
                                <AdminEventFormWrapper 
                                    user={user}
                                    clubProfile={clubProfile} 
                                    eventToEdit={editingEvent}
                                    onFinished={handleSheetClose}
                                />
                            </div>
                        </SheetContent>
                    </Sheet>
                </div>
                
                <div className="space-y-4">
                     <div className="text-left">
                        <h2 className="text-2xl font-bold">Próximos Eventos</h2>
                        <p className="text-muted-foreground mt-1 text-sm">
                            {upcomingEvents && upcomingEvents.length > 0 ? `Você tem ${upcomingEvents.length} próximo(s) evento(s).` : "Nenhum próximo evento cadastrado."}
                        </p>
                    </div>
                    
                    {areEventsLoading ? (
                         <div className="flex justify-center items-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
                    ) : upcomingEvents && upcomingEvents.length > 0 ? (
                        <div className="space-y-3">
                            {upcomingEvents.map((event, index) => (
                                event && <AdminEventItem 
                                    key={event?.id || index}
                                    event={event}
                                    onEdit={handleEdit}
                                    onDelete={handleDelete}
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="text-center text-muted-foreground py-10 px-4 rounded-lg bg-card border border-border">
                          <p>Nenhum evento na sua agenda futura.</p>
                          <Button onClick={handleAddNew} size="sm" className="mt-4 rounded-full bg-white text-black hover:bg-zinc-200 font-bold">
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Adicionar primeiro evento
                          </Button>
                        </div>
                    )}
                </div>

                {pastEvents && pastEvents.length > 0 && (
                     <div className="space-y-4 pt-8">
                         <div className="flex items-center gap-4">
                            <Separator className="flex-1 bg-zinc-700" />
                            <h3 className="text-center font-semibold text-muted-foreground tracking-widest text-sm">EVENTOS PASSADOS</h3>
                            <Separator className="flex-1 bg-zinc-700" />
                        </div>
                        <div className="space-y-3">
                            {pastEvents.map((event, index) => (
                                event && <AdminEventItem 
                                    key={event?.id || index}
                                    event={event}
                                    onEdit={handleEdit}
                                    onDelete={handleDelete}
                                />
                            ))}
                        </div>
                    </div>
                )}
            </main>
             <footer className="py-8 text-center flex flex-col items-center justify-center gap-4">
                <div className="text-2xl font-bold tracking-wider text-white">CLUB</div>
                <a 
                  href="https://wabes.com.br" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-[10px] text-muted-foreground/60 hover:text-muted-foreground transition-colors"
                >
                  © {new Date().getFullYear()} - CLUB BY WABES - TODOS OS DIREITOS RESERVADOS
                </a>
              </footer>
        </div>
    );
}
