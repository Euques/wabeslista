'use client';

import { useMemoFirebase, useCollection, deleteDocument, useUser, useFirestore, useDoc } from '@/firebase';
import { doc, collection, query, orderBy } from 'firebase/firestore';
import { useRouter, useParams } from 'next/navigation';
import { useEffect, useState, useMemo } from 'react';
import { Loader2, PlusCircle, ArrowLeft, ShieldCheck } from 'lucide-react';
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
import { getSafeDate, isEventOver } from '@/lib/utils';
import { Separator } from '@/components/ui/separator';
import Image from 'next/image';
import Link from 'next/link';
import { Footer } from '@/components/footer';
import { confirmAction } from '@/components/confirm-dialog';


const SUPER_ADMIN_EMAIL = "euques@gmail.com";

function AdminEventFormWrapper({ 
    clubId,
    clubProfile, 
    eventToEdit,
    onFinished,
    onDelete
}: { 
    clubId: string,
    clubProfile: NightclubProfile, 
    eventToEdit: Event | null,
    onFinished: () => void,
    onDelete?: () => void
}) {
    const firestore = useFirestore();
    const { user } = useUser(); // use the currently logged-in user
    const fakeUser = useMemo(() => ({ uid: clubId } as User), [clubId]);

    if (!firestore || !user) return <Loader2 className="w-6 h-6 animate-spin" />;

    return (
        <EventForm 
            user={fakeUser} // The user being edited
            firestore={firestore}
            clubProfile={clubProfile} 
            eventToEdit={eventToEdit}
            onFinished={onFinished}
            onDelete={onDelete}
        />
    )
}

export default function SuperAdminAgendaPage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const router = useRouter();
    const params = useParams();
    const clubId = params.clubId as string;
    const { toast } = useToast();
    
    const [sheetOpen, setSheetOpen] = useState(false);
    const [editingEvent, setEditingEvent] = useState<Event | null>(null);

    const currentUserProfileRef = useMemoFirebase(() => {
        if (!isUserLoading && user && firestore) {
            return doc(firestore, 'nightclubProfiles', user.uid);
        }
        return null;
    }, [user, isUserLoading, firestore]);
    const { data: currentUserProfile, isLoading: isCurrentUserProfileLoading } = useDoc<NightclubProfile>(currentUserProfileRef);

    const clubProfileRef = useMemoFirebase(() => {
        if (!firestore || !clubId) return null;
        return doc(firestore, 'nightclubProfiles', clubId);
    }, [firestore, clubId]);

    const { data: clubProfile, isLoading: isProfileLoading } = useDoc<NightclubProfile>(clubProfileRef);
    
    const agendaQuery = useMemoFirebase(() => {
        if (!firestore || !clubId) return null;
        return query(collection(firestore, 'nightclubProfiles', clubId, 'agenda'), orderBy('date', 'desc'));
    }, [firestore, clubId]);

    const {data: allEvents, isLoading: areEventsLoading} = useCollection<Event>(agendaQuery);

    const { upcomingEvents, pastEvents } = useMemo(() => {
        if (!allEvents) return { upcomingEvents: [], pastEvents: [] };
        const now = new Date();
        const upcoming: Event[] = [];
        const past: Event[] = [];
        allEvents.forEach(event => {
            const eventDate = getSafeDate(event.date);
            if (eventDate) {
                // Próximos até o horário de término (eventos antigos sem término: início + 5h)
                if (!isEventOver(event, now)) {
                    upcoming.push(event);
                } else {
                    past.push(event);
                }
            }
        });
        return { upcomingEvents: upcoming.sort((a,b) => getSafeDate(a.date)!.getTime() - getSafeDate(b.date)!.getTime()), pastEvents: past };
    }, [allEvents]);

    useEffect(() => {
       if (!isUserLoading && !isCurrentUserProfileLoading) {
            if (!user || (user.email !== SUPER_ADMIN_EMAIL && !currentUserProfile?.isSuperAdmin)) {
                router.push('/');
            }
        }
    }, [user, isUserLoading, currentUserProfile, isCurrentUserProfileLoading, router]);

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

    // Excluir pelo painel de edição: confirma na própria página, apaga e fecha o painel
    const confirmDelete = async (event: Event) => {
        if (!(await confirmAction({
            title: `Excluir "${event.title || 'este evento'}"?`,
            description: 'O evento e o flyer saem da agenda. Não dá para desfazer.',
            confirmText: 'Excluir',
            destructive: true,
        }))) return;
        await handleDelete(event.id);
        handleSheetClose();
    };

    const handleDelete = async (eventId: string) => {
        if (!firestore || !clubId || !eventId) return;
        const eventRef = doc(firestore, 'nightclubProfiles', clubId, 'agenda', eventId);
        try {
            await deleteDocument(eventRef);
            toast({
                title: "Evento Removido",
                description: "O evento foi removido da agenda do clube."
            })
        } catch(e) {
            toast({
                variant: 'destructive',
                title: "Falha ao remover",
                description: "Não foi possível remover o evento. Tente novamente.",
            });
        }
    }

    if (isUserLoading || isProfileLoading || isCurrentUserProfileLoading || !user) {
        return (
            <div className="flex flex-col min-h-screen bg-background">
                <Header />
                <div className="flex-1 flex justify-center items-center">
                    <Loader2 className="w-12 h-12 animate-spin text-primary" />
                </div>
            </div>
        );
    }
    
    if (!clubProfile) {
         return (
            <div className="flex flex-col min-h-screen bg-background">
                <Header />
                <div className="flex-1 flex justify-center items-center">
                   <p>Perfil de clube não encontrado.</p>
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
                        <Link href="/super-admin/painel">
                            <Button variant="ghost" className='mb-4'>
                                <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para o painel
                            </Button>
                        </Link>
                        <h1 className="text-3xl font-bold flex items-center gap-2">
                            {clubProfile.verified && <ShieldCheck className="w-6 h-6 text-blue-500" />}
                            Agenda de: {clubProfile.name}
                        </h1>
                        <p className="text-muted-foreground mt-2">
                           Adicione, visualize e remova eventos para este clube.
                        </p>
                    </div>
                    <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                        <SheetTrigger asChild>
                            <Button onClick={handleAddNew} className="rounded-full bg-white text-black hover:bg-zinc-200 font-bold">
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Adicionar Evento
                            </Button>
                        </SheetTrigger>
                        <SheetContent className="bg-black border-l-0 w-full sm:max-w-lg overflow-y-auto">
                            <SheetHeader>
                                <SheetTitle>{editingEvent ? "Editar Evento" : "Adicionar Novo Evento"}</SheetTitle>
                                <SheetDescription>
                                    {editingEvent ? "Atualize os detalhes do evento." : "Preencha as informações do novo evento."}
                                </SheetDescription>
                            </SheetHeader>
                            <div className="mt-6">
                                <AdminEventFormWrapper 
                                    clubId={clubId}
                                    clubProfile={clubProfile} 
                                    eventToEdit={editingEvent}
                                    onFinished={handleSheetClose}
                                    onDelete={editingEvent?.id ? () => confirmDelete(editingEvent) : undefined}
                                />
                            </div>
                        </SheetContent>
                    </Sheet>
                </div>
                
                <div className="space-y-4">
                     <div className="text-left">
                        <h2 className="text-2xl font-bold">Próximos Eventos</h2>
                        <p className="text-muted-foreground mt-1 text-sm">
                            {upcomingEvents && upcomingEvents.length > 0 ? `${clubProfile.name} tem ${upcomingEvents.length} próximo(s) evento(s).` : "Nenhum próximo evento cadastrado."}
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
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="text-center text-muted-foreground py-10 px-4 rounded-lg bg-card">
                          <p>Nenhum evento na agenda futura deste clube.</p>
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
                            <h3 className="text-center font-semibold text-muted-foreground tracking-[0.06em] text-sm">EVENTOS PASSADOS</h3>
                            <Separator className="flex-1 bg-zinc-700" />
                        </div>
                        <div className="space-y-3">
                            {pastEvents.map((event, index) => (
                                event && <AdminEventItem 
                                    key={event?.id || index}
                                    event={event}
                                    onEdit={handleEdit}
                                />
                            ))}
                        </div>
                    </div>
                )}
            </main>
             <Footer />
        </div>
    );
}
