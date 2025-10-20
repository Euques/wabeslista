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
import { LayoutDashboard, User as UserIcon, Calendar, LogOut, Loader2, ChevronDown, Menu, Eye } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useProfileContext } from '@/app/admin/profile/page';


function UserNavContent() {
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();
  const pathname = usePathname();

  // Determine if we are on the profile page to use the context
  const isProfilePage = pathname === '/admin/profile';
  
  // Use context only if on the profile page
  const profileContext = isProfilePage ? useProfileContext() : null;

  // Fallback to fetching from Firestore if not on profile page or context is not available
  const djProfileRef = useMemoFirebase(() => {
    if (isUserLoading || !user || !firestore || (isProfilePage && profileContext)) return null;
    return doc(firestore, 'djProfiles', user.uid);
  }, [isUserLoading, user, firestore, isProfilePage, profileContext]);

  const { data: fetchedDjProfile, isLoading: isProfileLoading } = useDoc<DjProfile>(djProfileRef);
  
  // Decide which profile data to use
  const djProfile = isProfilePage ? profileContext?.profile : fetchedDjProfile;
  const isLoading = isUserLoading || (!isProfilePage && isProfileLoading);


  const handleLogout = () => {
    auth.signOut();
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
          <span className="text-sm font-medium">{avatarName}</span>
          <Avatar className="h-8 w-8">
            <AvatarImage src={avatarUrl} alt={avatarName} />
            <AvatarFallback>{avatarName ? avatarName.substring(0, 2) : 'DJ'}</AvatarFallback>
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
  const pathname = usePathname();
  // The ProfileProvider is only available on /admin/profile, so we can't always render UserNavContent directly
  // This seems like a safe check, as UserNav won't be in a context-providing tree on other pages.
  // We can wrap UserNav in a suspense boundary if it causes issues.
  return <UserNavContent />
}
