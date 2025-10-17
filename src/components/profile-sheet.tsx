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
import { User as UserIcon, LogOut, Loader2, LayoutDashboard } from 'lucide-react';
import { useAuth, useUser, useFirestore, useMemoFirebase } from '@/firebase';
import { AuthForm } from './auth-form';
import { useDoc } from '@/firebase/firestore/use-doc';
import { doc } from 'firebase/firestore';
import type { DjProfile } from '@/types';
import Link from 'next/link';

export function ProfileSheet() {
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
  
  return (
    <Sheet>
      <SheetTrigger asChild>
        <div className="flex items-center gap-2 text-sm font-semibold text-white hover:text-primary transition-colors cursor-pointer">
            {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
            ) : user && djProfile ? (
                 <Avatar className="h-8 w-8 border-2 border-transparent group-hover:border-primary transition-colors">
                    <AvatarImage src={djProfile.profilePictureUrl} />
                    <AvatarFallback>{djProfile.name ? djProfile.name.substring(0, 2) : 'DJ'}</AvatarFallback>
                </Avatar>
            ) : (
                <UserIcon className="w-5 h-5"/>
            )}
            <span>Área do DJ</span>
        </div>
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
              <SheetTitle>Acesso Restrito</SheetTitle>
              <SheetDescription>
                Faça login ou crie sua conta para gerenciar seu perfil de DJ.
              </SheetDescription>
            </SheetHeader>
            <AuthForm />
          </>
        )}
        
        {!isLoading && user && (
          <div className="h-full flex flex-col">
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
                    <SheetDescription className="text-base">{user.email}</SheetDescription>
                </div>
            </SheetHeader>
              
            <div className="flex-1 flex flex-col items-center justify-center gap-4">
              <Link href="/admin/dashboard" className="w-full">
                <Button className="w-full" size="lg">
                    <LayoutDashboard className="mr-2 h-5 w-5"/>
                    Acessar Painel
                </Button>
              </Link>
            </div>
            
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
