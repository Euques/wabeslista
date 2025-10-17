'use client';

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from './ui/button';
import { User as UserIcon, LogOut, Loader2, Trash2, Calendar, MapPin } from 'lucide-react';
import { useAuth, useUser, useFirestore, useMemoFirebase, useCollection, deleteDocumentNonBlocking } from '@/firebase';
import { AuthForm } from './auth-form';
import { DjProfileForm } from './dj-profile-form';
import { useDoc } from '@/firebase/firestore/use-doc';
import { doc, collection, query, orderBy, where } from 'firebase/firestore';
import type { DjProfile, Event } from '@/types';
import { EventForm } from './event-form';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Badge } from './ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
import React from 'react';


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
        <div className="space-y-4">
             <div>
                <h3 className="text-lg font-semibold mb-4 text-center">Adicionar Novo Evento</h3>
                <EventForm djProfile={djProfile} />
            </div>
             <div className="space-y-4">
                <h3 className="text-lg font-semibold my-4 text-center">Minha Agenda</h3>
                {events && events.length > 0 ? (
                    <ul className="space-y-3">
                        {events.map(event => {
                             const eventDate = event.date && typeof event.date.toDate === 'function' ? event.date.toDate() : (event.date ? new Date(event.date) : null);
                             const isValidDate = eventDate instanceof Date && !isNaN(eventDate.getTime());
                            return (
                                <li key={event.id} className="bg-muted/50 p-3 rounded-lg flex justify-between items-start">
                                    <div>
                                        <p className="font-bold">{event.title}</p>
                                        <div className="text-sm text-muted-foreground flex items-center gap-4 mt-1">
                                            {isValidDate && (
                                                <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> {format(eventDate, "dd/MM/yy 'às' HH:mm", {locale: ptBR})}</span>
                                            )}
                                            <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" />{event.venue}, {event.city}</span>
                                        </div>
                                    </div>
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

                                </li>
                            )
                        })}
                    </ul>
                ) : (
                    <p className="text-center text-muted-foreground py-4">Nenhum evento na sua agenda.</p>
                )}
            </div>
        </div>
    )
}

interface ProfileSheetProps {
    trigger?: React.ReactNode;
}

export function ProfileSheet({ trigger }: ProfileSheetProps) {
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();

  const djProfileRef = useMemoFirebase(() => {
    if (isUserLoading || !user || !firestore) return null;
    return doc(firestore, 'djProfiles', user.uid);
  }, [isUserLoading, user, firestore]);

  const { data: djProfile, isLoading: isProfileLoading } = useDoc<DjProfile>(djProfileRef);

  const handleLogout = () => {
    auth.signOut();
  };

  const isLoading = isUserLoading || isProfileLoading;
  
  const customTrigger = trigger ? (
        <SheetTrigger asChild>{trigger}</SheetTrigger>
    ) : (
        <SheetTrigger asChild>
            <Button variant="ghost" size="icon">
                <UserIcon className="h-5 w-5" />
                <span className="sr-only">Perfil</span>
            </Button>
        </SheetTrigger>
    );


  return (
    <Sheet>
      {customTrigger}
      <SheetContent className="bg-background/90 backdrop-blur-sm w-full sm:max-w-lg overflow-y-auto">
        {isLoading && (
            <div className="flex justify-center items-center h-full">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
        )}

        {!isLoading && !user && (
          <>
            <SheetHeader>
              <SheetTitle>Login de DJ</SheetTitle>
              <SheetDescription>
                Faça login para gerenciar seu perfil e agenda.
              </SheetDescription>
            </SheetHeader>
            <AuthForm />
          </>
        )}
        
        {!isLoading && user && (
          <div className="h-full flex flex-col">
            {djProfile ? (
            <Tabs defaultValue="agenda" className="h-full flex flex-col">
                <SheetHeader>
                    <div className="pt-4 flex flex-col items-center text-center">
                        <Avatar className="h-24 w-24 border-4 border-background mb-2">
                        <AvatarImage
                            src={djProfile?.profilePictureUrl}
                            data-ai-hint="dj portrait"
                        />
                        <AvatarFallback>
                            {djProfile?.name ? djProfile.name.substring(0, 2) : 'DJ'}
                        </AvatarFallback>
                        </Avatar>
                        <SheetTitle className="text-2xl">{djProfile?.name || 'Novo DJ'}</SheetTitle>
                        <SheetDescription className="text-base">{djProfile.location}</SheetDescription>
                        
                         <div className="mt-4 w-full px-4">
                            <TabsList className="grid w-full grid-cols-2">
                                <TabsTrigger value="agenda">Agenda</TabsTrigger>
                                <TabsTrigger value="profile">Perfil</TabsTrigger>
                            </TabsList>
                        </div>
                    </div>
                </SheetHeader>
              
                <TabsContent value="agenda" className="flex-1 overflow-y-auto px-4 py-6">
                    <AgendaManager djProfile={djProfile} />
                </TabsContent>
                <TabsContent value="profile" className="flex-1 overflow-y-auto px-4 py-6">
                    <div>
                        <h3 className="text-lg font-semibold mb-4 text-center">Editar Perfil</h3>
                        <DjProfileForm djProfile={djProfile} />
                    </div>
                </TabsContent>
            </Tabs>
            ) : (
              <div className="pt-8 px-4">
                <SheetHeader>
                    <SheetTitle>Complete seu Perfil</SheetTitle>
                    <SheetDescription>
                        Preencha as informações abaixo para que todos possam te conhecer.
                    </SheetDescription>
                </SheetHeader>
                <div className="mt-6">
                    <DjProfileForm />
                </div>
              </div>
            )}

            <div className="mt-auto p-4 border-t border-border">
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="mr-2 h-4 w-4" />
                Sair
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
