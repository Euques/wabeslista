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
import { User as UserIcon, LogOut } from 'lucide-react';
import { useAuth, useUser, useFirestore, useMemoFirebase, useCollection } from '@/firebase';
import { AuthForm } from './auth-form';
import { DjProfileForm } from './dj-profile-form';
import { useDoc } from '@/firebase/firestore/use-doc';
import { doc, collection, query, where } from 'firebase/firestore';
import type { DjProfile, Event } from '@/types';
import { EventForm } from './event-form';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export function ProfileSheet() {
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();

  const djProfileRef = useMemoFirebase(() => {
    if (!user || !firestore) return null;
    return doc(firestore, 'djProfiles', user.uid);
  }, [user, firestore]);

  const { data: djProfile, isLoading: isProfileLoading } = useDoc<DjProfile>(djProfileRef);

  const djEventsQuery = useMemoFirebase(() => {
    if (!user || !firestore) return null;
    return query(collection(firestore, 'events'), where('djProfileId', '==', user.uid));
  }, [user, firestore]);

  const { data: djEvents, isLoading: areEventsLoading } = useCollection<Event>(djEventsQuery);


  const handleLogout = () => {
    auth.signOut();
  };

  const isLoading = isUserLoading || isProfileLoading;

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon">
          <UserIcon className="h-5 w-5" />
          <span className="sr-only">Perfil</span>
        </Button>
      </SheetTrigger>
      <SheetContent className="bg-background/90 backdrop-blur-sm w-full sm:max-w-lg overflow-y-auto">
        {isLoading && <div>Carregando...</div>}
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
          <>
            <SheetHeader>
              <SheetTitle>Meu Perfil</SheetTitle>
              <SheetDescription>
                Seu espaço pessoal na Agenda de DJs.
              </SheetDescription>
            </SheetHeader>
            <div className="py-8 flex flex-col items-center gap-4">
              <Avatar className="h-24 w-24">
                <AvatarImage
                  src={djProfile?.coverPhotoUrl || `https://avatar.vercel.sh/${user.uid}.png`}
                  data-ai-hint="dj portrait"
                />
                <AvatarFallback>
                  {djProfile?.displayName?.substring(0, 2) || 'DJ'}
                </AvatarFallback>
              </Avatar>
              <div className="text-center">
                <h2 className="text-2xl font-bold">
                  {djProfile?.displayName || 'Novo DJ'}
                </h2>
                <p className="text-muted-foreground">
                  {djProfile?.bio || 'Mestre dos Decks Digitais'}
                </p>
              </div>
            </div>

            {djProfile ? (
              <div className="space-y-6">
                <div>
                    <h3 className="text-lg font-semibold mb-4">Meus Eventos</h3>
                    <div className="space-y-4">
                        {areEventsLoading && <p>Carregando eventos...</p>}
                        {djEvents && djEvents.length === 0 && <p className="text-sm text-muted-foreground">Você ainda não cadastrou nenhum evento.</p>}
                        {djEvents?.map(
                            (event) => (
                            <div key={event.id} className="p-3 bg-muted/50 rounded-md">
                                <p className="font-medium">{event.title}</p>
                                <p className="text-sm text-muted-foreground">
                                {format(new Date(event.date), "d 'de' MMMM, yyyy 'às' HH:mm", { locale: ptBR })}
                                </p>
                                <p className="text-sm text-muted-foreground">{event.location}</p>
                            </div>
                            )
                        )}
                    </div>
                </div>
                <div>
                    <h3 className="text-lg font-semibold mb-4">Adicionar Novo Evento</h3>
                    <EventForm djProfile={djProfile} />
                </div>
              </div>
            ) : (
              <DjProfileForm />
            )}

            <div className="absolute bottom-4 right-4">
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="mr-2 h-4 w-4" />
                Sair
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
