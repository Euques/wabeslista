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
import { useAuth, useUser, useFirestore, useMemoFirebase } from '@/firebase';
import { AuthForm } from './auth-form';
import { DjProfileForm } from './dj-profile-form';
import { useDoc } from '@/firebase/firestore/use-doc';
import { doc } from 'firebase/firestore';
import type { DjProfile } from '@/types';

export function ProfileSheet() {
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();

  const djProfileRef = useMemoFirebase(() => {
    if (!user || !firestore) return null;
    return doc(firestore, 'djProfiles', user.uid);
  }, [user, firestore]);

  const { data: djProfile, isLoading: isProfileLoading } = useDoc<DjProfile>(djProfileRef);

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
      <SheetContent className="bg-background/90 backdrop-blur-sm">
        {isLoading && <div>Carregando...</div>}
        {!isLoading && !user && (
          <>
            <SheetHeader>
              <SheetTitle>Login de DJ</SheetTitle>
              <SheetDescription>
                Faça login para gerenciar seu perfil e mixes.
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
                Seu espaço pessoal no DJ Studio.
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
              <div>
                <h3 className="text-lg font-semibold mb-4">Meus Mixes</h3>
                <div className="space-y-4">
                  {['Sunrise Set', 'After Hours Session', 'Techno Journey'].map(
                    (mix) => (
                      <div key={mix} className="p-3 bg-muted/50 rounded-md">
                        <p className="font-medium">{mix}</p>
                        <p className="text-sm text-muted-foreground">
                          3 faixas - 15:30
                        </p>
                      </div>
                    )
                  )}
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
