'use client';

import Link from 'next/link';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@/components/ui/avatar';
import { Button } from './ui/button';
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
import type { NightclubProfile } from '@/types';
import { LayoutDashboard, User as UserIcon, Calendar, LogOut, Loader2, ChevronDown, Menu, Eye, ShieldCheck } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

const SUPER_ADMIN_EMAIL = "euques@gmail.com";

function UserNavContent() {
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const clubProfileRef = useMemoFirebase(() => {
    if (isUserLoading || !user || !firestore) return null;
    return doc(firestore, 'nightclubProfiles', user.uid);
  }, [isUserLoading, user, firestore]);

  const { data: clubProfile, isLoading: isProfileLoading } = useDoc<NightclubProfile>(clubProfileRef);
  
  const isLoading = isUserLoading || isProfileLoading;

  useEffect(() => {
    if (user && !isUserLoading) {
      if (user.email === SUPER_ADMIN_EMAIL) {
        setIsSuperAdmin(true);
        return;
      }
      user.getIdTokenResult().then((idTokenResult) => {
        const isAdminClaim = !!idTokenResult.claims.isSuperAdmin;
        setIsSuperAdmin(isAdminClaim);
      });
    } else {
      setIsSuperAdmin(false);
    }
  }, [user, isUserLoading]);


  const handleLogout = () => {
    if(auth) {
        auth.signOut();
    }
  };

  if (isLoading) {
    return <Loader2 className="h-8 w-8 animate-spin" />;
  }

  if (!user) {
    return (
       <Link href="/login">
         <Button variant="ghost" size="icon">
            <Menu className="h-6 w-6" />
            <span className="sr-only">Área do Clube</span>
         </Button>
       </Link>
    );
  }
  
  const avatarUrl = clubProfile?.profilePictureUrl;
  const avatarName = clubProfile?.name;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="flex items-center gap-2 p-2 rounded-full h-auto focus-visible:ring-0 focus-visible:ring-offset-0">
          <span className="text-sm font-medium">{avatarName || user.email}</span>
          <Avatar className="h-8 w-8">
            <AvatarImage src={avatarUrl} alt={avatarName || ''} />
            <AvatarFallback>{avatarName ? avatarName.substring(0, 2).toUpperCase() : 'CL'}</AvatarFallback>
          </Avatar>
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="end" forceMount>
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none">{avatarName}</p>
            <p className="text-xs leading-none text-muted-foreground">
              {user.email}
            </p>
          </div>
        </DropdownMenuLabel>
        
        <DropdownMenuSeparator />

        <DropdownMenuGroup>
          <Link href="/admin/agenda">
            <DropdownMenuItem>
              <Calendar className="mr-2 h-4 w-4" />
              <span>Gerenciar Agenda</span>
            </DropdownMenuItem>
          </Link>
          <Link href="/admin/painel-de-controle">
            <DropdownMenuItem>
              <LayoutDashboard className="mr-2 h-4 w-4" />
              <span>Painel de Controle</span>
            </DropdownMenuItem>
          </Link>
          <Link href="/admin/profile">
            <DropdownMenuItem>
              <UserIcon className="mr-2 h-4 w-4" />
              <span>Editar Perfil</span>
            </DropdownMenuItem>
          </Link>
          {clubProfile?.slug && (
              <Link href={`/clubes/${clubProfile.slug}`}>
                  <DropdownMenuItem>
                      <Eye className="mr-2 h-4 w-4" />
                      <span>Visualizar perfil</span>
                  </DropdownMenuItem>
              </Link>
          )}
        </DropdownMenuGroup>
        
        {isSuperAdmin && (
            <>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                    <DropdownMenuLabel>Super Admin</DropdownMenuLabel>
                     <Link href="/super-admin/painel">
                        <DropdownMenuItem>
                            <ShieldCheck className="mr-2 h-4 w-4" />
                            <span>Painel Super Admin</span>
                        </DropdownMenuItem>
                    </Link>
                </DropdownMenuGroup>
            </>
        )}

        <DropdownMenuSeparator />

        <DropdownMenuItem onClick={handleLogout}>
          <LogOut className="mr-2 h-4 w-4" />
          <span>Sair</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function UserNav() {
  return <UserNavContent />;
}
