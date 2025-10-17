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
import { User as UserIcon, LogOut, Instagram, Facebook, Music, Globe, Loader2, Link as LinkIcon, Twitter } from 'lucide-react';
import { useAuth, useUser, useFirestore, useMemoFirebase, useCollection } from '@/firebase';
import { AuthForm } from './auth-form';
import { DjProfileForm } from './dj-profile-form';
import { useDoc } from '@/firebase/firestore/use-doc';
import { doc, collection, query, where, orderBy } from 'firebase/firestore';
import type { DjProfile, Event } from '@/types';
import { EventForm } from './event-form';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Badge } from './ui/badge';
import Image from 'next/image';

export function ProfileSheet() {
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();

  const djProfileRef = useMemoFirebase(() => {
    if (isUserLoading || !user || !firestore) return null;
    return doc(firestore, 'djProfiles', user.uid);
  }, [isUserLoading, user, firestore]);

  const { data: djProfile, isLoading: isProfileLoading } = useDoc<DjProfile>(djProfileRef);

  const djEventsQuery = useMemoFirebase(() => {
    if (isUserLoading || !user || !firestore || !djProfile?.id) return null;
    return query(collection(firestore, 'events'), where('djProfileId', '==', user.uid), orderBy('date', 'desc'));
  }, [isUserLoading, user, firestore, djProfile]);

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
          <>
            {djProfile ? (
            <>
            <SheetHeader className="text-center">
              <div className="relative h-32 w-full">
                 <Image
                    src={djProfile.coverPhotoUrl || 'https://picsum.photos/seed/placeholder/1200/400'}
                    alt={`Foto de capa de ${djProfile.name}`}
                    fill
                    className="object-cover rounded-t-lg"
                    data-ai-hint="dj banner"
                />
                <div className="absolute -bottom-12 left-1/2 -translate-x-1/2">
                   <Avatar className="h-24 w-24 border-4 border-background">
                    <AvatarImage
                      src={djProfile?.profilePictureUrl}
                      data-ai-hint="dj portrait"
                    />
                    <AvatarFallback>
                      {djProfile?.name ? djProfile.name.substring(0, 2) : 'DJ'}
                    </AvatarFallback>
                  </Avatar>
                </div>
              </div>
              
              <div className="pt-14">
                <SheetTitle className="text-2xl">{djProfile?.name || 'Novo DJ'}</SheetTitle>
                <SheetDescription className="text-base">{djProfile.location}</SheetDescription>
              </div>

            </SheetHeader>
            <div className="py-8 flex flex-col items-center gap-6">
              
              <p className="text-center text-muted-foreground px-4">{djProfile.bio}</p>

              {djProfile.tags && djProfile.tags.length > 0 && (
                <div className="flex flex-wrap justify-center gap-2">
                  {djProfile.tags.map(tag => <Badge key={tag} variant="secondary">{tag}</Badge>)}
                </div>
              )}

              <div className="flex items-center justify-center gap-4">
                {djProfile.socials?.instagram && (
                  <a href={djProfile.socials.instagram} target="_blank" rel="noopener noreferrer">
                    <Instagram className="h-6 w-6 text-muted-foreground hover:text-primary transition-colors" />
                  </a>
                )}
                {djProfile.socials?.facebook && (
                  <a href={djProfile.socials.facebook} target="_blank" rel="noopener noreferrer">
                    <Facebook className="h-6 w-6 text-muted-foreground hover:text-primary transition-colors" />
                  </a>
                )}
                {djProfile.socials?.tiktok && (
                  <a href={djProfile.socials.tiktok} target="_blank" rel="noopener noreferrer">
                    <Music className="h-6 w-6 text-muted-foreground hover:text-primary transition-colors" />
                  </a>
                )}
                {djProfile.socials?.soundcloud && (
                   <a href={djProfile.socials.soundcloud} target="_blank" rel="noopener noreferrer">
                    <LinkIcon className="h-6 w-6 text-muted-foreground hover:text-primary transition-colors" />
                  </a>
                )}
                {djProfile.socials?.spotify && (
                   <a href={djProfile.socials.spotify} target="_blank" rel="noopener noreferrer">
                    <Music className="h-6 w-6 text-muted-foreground hover:text-primary transition-colors" />
                  </a>
                )}
                 {djProfile.socials?.twitter && (
                   <a href={djProfile.socials.twitter} target="_blank" rel="noopener noreferrer">
                    <Twitter className="h-6 w-6 text-muted-foreground hover:text-primary transition-colors" />
                  </a>
                )}
                 {djProfile.whatsapp && (
                  <a href={`https://wa.me/${djProfile.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">
                    <Globe className="h-6 w-6 text-muted-foreground hover:text-primary transition-colors" />
                  </a>
                )}
              </div>
              

              <div className="space-y-6 w-full px-2">
                <div>
                    <h3 className="text-lg font-semibold mb-4 text-center">Meus Próximos Eventos</h3>
                    <div className="space-y-4">
                        {areEventsLoading && <div className="flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>}
                        {!areEventsLoading && djEvents && djEvents.length === 0 && <p className="text-sm text-muted-foreground text-center">Você ainda não cadastrou nenhum evento.</p>}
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
                    <h3 className="text-lg font-semibold my-4 text-center">Adicionar Novo Evento</h3>
                    <EventForm djProfile={djProfile} />
                </div>
              </div>
            </div>
            </>
            ) : (
              <div className="pt-8">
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
