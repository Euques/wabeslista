'use client';

import Link from 'next/link';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth, useUser, useFirestore, useMemoFirebase, useDoc } from '@/firebase';
import { doc } from 'firebase/firestore';
import type { DjProfile } from '@/types';
import { LayoutDashboard, User as UserIcon, Calendar, LogOut, Loader2, ChevronDown } from 'lucide-react';
import { AuthForm } from './auth-form';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

export function UserNav() {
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

  if (isLoading) {
    return <Loader2 className="h-8 w-8 animate-spin" />;
  }

  if (!user) {
    return (
       <Sheet>
        <SheetTrigger asChild>
            <Button variant="ghost">Área do DJ</Button>
        </SheetTrigger>
        <SheetContent className="bg-background/90 backdrop-blur-sm w-full sm:max-w-lg overflow-y-auto">
             <SheetHeader>
              <SheetTitle>Acesso Restrito</SheetTitle>
              <SheetDescription>
                Faça login ou crie sua conta para gerenciar seu perfil de DJ.
              </SheetDescription>
            </SheetHeader>
            <AuthForm />
        </SheetContent>
       </Sheet>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="flex items-center gap-2 p-2 rounded-full h-auto focus-visible:ring-0 focus-visible:ring-offset-0">
          {djProfile?.name && <span className="text-sm font-medium">{djProfile.name}</span>}
          <Avatar className="h-8 w-8">
            <AvatarImage src={djProfile?.profilePictureUrl} alt={djProfile?.name} />
            <AvatarFallback>{djProfile?.name ? djProfile.name.substring(0, 2) : 'DJ'}</AvatarFallback>
          </Avatar>
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="end" forceMount>
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none">{djProfile?.name}</p>
            <p className="text-xs leading-none text-muted-foreground">
              {user.email}
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <Link href="/admin/dashboard">
            <DropdownMenuItem>
              <LayoutDashboard className="mr-2 h-4 w-4" />
              <span>Dashboard</span>
            </DropdownMenuItem>
          </Link>
          <Link href="/admin/profile">
            <DropdownMenuItem>
              <UserIcon className="mr-2 h-4 w-4" />
              <span>Perfil</span>
            </DropdownMenuItem>
          </Link>
          <Link href="/admin/agenda">
            <DropdownMenuItem>
              <Calendar className="mr-2 h-4 w-4" />
              <span>Agenda</span>
            </DropdownMenuItem>
          </Link>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleLogout}>
          <LogOut className="mr-2 h-4 w-4" />
          <span>Sair</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
