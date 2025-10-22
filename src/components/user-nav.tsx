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
import type { DjProfile } from '@/types';
import { LayoutDashboard, User as UserIcon, Calendar, LogOut, Loader2, ChevronDown, Menu, Eye, ShieldCheck } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useProfileContext } from '@/app/admin/profile/page';

const SUPER_ADMIN_EMAIL = "euques@gmail.com";

function UserNavContent() {
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();
  const pathname = usePathname();

  const isProfilePage = pathname === '/admin/profile';
  let profileFromContext: DjProfile | null = null;
  
  // Safely try to access context only on the profile page
  try {
    if (isProfilePage) {
        // eslint-disable-next-line react-hooks/rules-of-hooks
        const context = useProfileContext();
        if (context) {
            profileFromContext = context.profile;
        }
    }
  } catch (e) {
      // Context not available, which is fine on other pages.
  }

  const djProfileRef = useMemoFirebase(() => {
    // We don't need to fetch if we already have the profile from context
    if (isProfilePage || isUserLoading || !user || !firestore) return null;
    return doc(firestore, 'djProfiles', user.uid);
  }, [isUserLoading, user, firestore, isProfilePage]);

  // Fetch the doc only if the ref is not null
  const { data: fetchedDjProfile, isLoading: isProfileLoading } = useDoc<DjProfile>(djProfileRef);
  
  // Prioritize context profile, then fetched profile
  const djProfile = isProfilePage ? profileFromContext : fetchedDjProfile;
  const isLoading = isUserLoading || (djProfileRef ? isProfileLoading : false);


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
            <span className="sr-only">Área do DJ</span>
         </Button>
       </Link>
    );
  }
  
  const avatarUrl = djProfile?.profilePictureUrl;
  const avatarName = djProfile?.name;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="flex items-center gap-2 p-2 rounded-full h-auto focus-visible:ring-0 focus-visible:ring-offset-0">
          <span className="text-sm font-medium">{avatarName || user.email}</span>
          <Avatar className="h-8 w-8">
            <AvatarImage src={avatarUrl} alt={avatarName || ''} />
            <AvatarFallback>{avatarName ? avatarName.substring(0, 2).toUpperCase() : 'DJ'}</AvatarFallback>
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
          {djProfile?.slug && (
              <Link href={`/djs/${djProfile.slug}`}>
                  <DropdownMenuItem>
                      <Eye className="mr-2 h-4 w-4" />
                      <span>Visualizar perfil</span>
                  </DropdownMenuItem>
              </Link>
          )}
        </DropdownMenuGroup>
        
        {user.email === SUPER_ADMIN_EMAIL && (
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
