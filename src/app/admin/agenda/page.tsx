'use client';

import { useMemoFirebase, useCollection, deleteDocument, useUser, useFirestore, useDoc, useStorage } from '@/firebase';
import { doc, collection, query, orderBy, where } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useMemo } from 'react';
import { Loader2, PlusCircle } from 'lucide-react';
import { Header } from '@/components/header';
import type { NightclubProfile, Event, ClubProducer } from '@/types';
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
import { Footer } from '@/components/footer';
import { deleteStoredImage } from '@/lib/storage-cleanup';
import { confirmAction } from '@/components/confirm-dialog';
import { usePanelClub } from '@/hooks/use-panel-club';
import { SectionSettingSwitch } from '@/components/club/section-setting-switch';

function AdminEventFormWrapper({ 
    user, 
    clubProfile, 
    eventToEdit,
    onFinished,
    onDelete,
    producer
}: { 
    user: User, 
    clubProfile: NightclubProfile, 
    eventToEdit: Event | null,
    onFinished: () => void,
    onDelete?: () => void,
    producer?: { uid: string; name: string } | null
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
            onDelete={onDelete}
            producer={producer}
        />
    )
}

export default function AdminAgendaPage() {
    // Casa ativa do painel (a conta pode administrar mais de uma casa). Na área do produtor: só os eventos dele.
    const { user, isLoading: isUserLoading, clubId, producerUid } = usePanelClub();
    const firestore = useFirestore();
    const router = useRouter();
    const { toast } = useToast();
    
    const [sheetOpen, setSheetOpen] = useState(false);
    const [editingEvent, setEditingEvent] = useState<Event | null>(null);

    const clubProfileRef = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        if (!user || !firestore || !clubId) return null;
        return doc(firestore, 'nightclubProfiles', clubId);
    }, [user, firestore, clubId]);

    // Produtor: o nome dele vai junto no evento (etiqueta na agenda da casa)
    const producerRef = useMemoFirebase(() => (firestore && clubId && producerUid ? doc(firestore, 'nightclubProfiles', clubId, 'producers', producerUid) : null), [firestore, clubId, producerUid]);
    const { data: producerDoc } = useDoc<ClubProducer>(producerRef);
    const producer = producerUid && user ? { uid: producerUid, name: producerDoc?.name || user.displayName || user.email?.split('@')[0] || 'Produtor' } : null;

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
            router.push(producerUid ? '/produtor' : '/admin/profile');
        }
    }, [user, isUserLoading, clubProfile, isProfileLoading, router, producerUid]);

    const agendaQuery = useMemoFirebase(() => {
        if (!firestore || !clubId) return null;
        const agenda = collection(firestore, 'nightclubProfiles', clubId!, 'agenda');
        // Produtor: só os eventos dele (ordenados aqui, sem índice composto)
        return producerUid ? query(agenda, where('producerUid', '==', producerUid)) : query(agenda, orderBy('date', 'desc'));
    }, [firestore, clubId, producerUid]);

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
        return {
            upcomingEvents: upcoming.sort((a,b) => getSafeDate(a.date)!.getTime() - getSafeDate(b.date)!.getTime()),
            pastEvents: past.sort((a,b) => getSafeDate(b.date)!.getTime() - getSafeDate(a.date)!.getTime()),
        };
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

    const storage = useStorage();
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
        const eventRef = doc(firestore, 'nightclubProfiles', clubId!, 'agenda', eventId);
        try {
            await deleteDocument(eventRef);
            // O flyer da festa sai do servidor junto
            deleteStoredImage(storage, `clubes/${clubId!}/events/${eventId}/flyer.webp`, clubId!);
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
                        <h1 className="text-3xl font-bold">{producer ? 'Meus eventos' : 'Gerenciar Agenda'}</h1>
                        <p className="text-muted-foreground mt-2">
                            {producer ? `Seus eventos no ${clubProfile.name}.` : 'Adicione, visualize e remova seus eventos.'}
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
                                    {editingEvent ? "Atualize os detalhes do seu evento." : "Preencha as informações do novo evento."}
                                </SheetDescription>
                            </SheetHeader>
                            <div className="mt-6">
                                <AdminEventFormWrapper 
                                    user={user}
                                    clubProfile={clubProfile} 
                                    eventToEdit={editingEvent}
                                    onFinished={handleSheetClose}
                                    onDelete={editingEvent?.id ? () => confirmDelete(editingEvent) : undefined}
                                    producer={producer}
                                />
                            </div>
                        </SheetContent>
                    </Sheet>
                </div>
                
                {/* Casa: agenda começa aberta na página (o produtor não mexe nisso) */}
                {!producer && (
                    <SectionSettingSwitch
                        clubId={clubProfile.id || clubId!}
                        field="agendaAccordionOpen"
                        value={clubProfile.agendaAccordionOpen !== false}
                        label="Agenda começa aberta"
                        description="A página da casa abre com a agenda aberta quando tem festa. Um por vez: desligada, abre o cardápio ou os links, se estiverem marcados para começar abertos."
                        savedText={on => on ? 'A agenda começa aberta na página da casa.' : 'A agenda começa fechada.'}
                    />
                )}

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
                                    showProducer={!producer}
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="text-center text-muted-foreground py-10 px-4 rounded-lg bg-card">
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
                            <h3 className="text-center font-semibold text-muted-foreground tracking-[0.06em] text-sm">EVENTOS PASSADOS</h3>
                            <Separator className="flex-1 bg-zinc-700" />
                        </div>
                        <div className="space-y-3">
                            {pastEvents.map((event, index) => (
                                event && <AdminEventItem 
                                    key={event?.id || index}
                                    event={event}
                                    onEdit={handleEdit}
                                    showProducer={!producer}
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
