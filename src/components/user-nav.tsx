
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
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth, useUser, useFirestore, useMemoFirebase, useDoc } from '@/firebase';
import { doc } from 'firebase/firestore';
import type { NightclubProfile } from '@/types';
import { 
    LayoutDashboard, 
    User as UserIcon, 
    Calendar, 
    LogOut, 
    Loader2, 
    Eye, 
    ShieldCheck, 
    Link as LinkIcon,
    Users,
    ScanLine,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { isHostessAccount } from '@/lib/staff';

const SUPER_ADMIN_EMAIL = "euques@gmail.com";

function UserNavContent() {
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  // Hostess (login e senha da portaria): só vê Portaria e Sair
  const isHostess = isHostessAccount(user?.email);

  const clubProfileRef = useMemoFirebase(() => {
    if (isUserLoading || !user || !firestore || isHostess) return null;
    return doc(firestore, 'nightclubProfiles', user.uid);
  }, [isUserLoading, user, firestore, isHostess]);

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
    return <Loader2 className="h-8 w-8 animate-spin text-zinc-500" />;
  }

  if (!user) {
    return (
       <Link href="/login">
         <Button variant="outline" className="rounded-full px-6 border-white/10 hover:bg-white hover:text-black uppercase text-[10px] font-black tracking-widest">
            Entrar
         </Button>
       </Link>
    );
  }
  
  const avatarUrl = clubProfile?.profilePictureUrl;
  const avatarName = isHostess ? 'Hostess' : clubProfile?.name || 'Clube';
  // E-mail interno: <login>.<clubId>@... → mostra só o login
  const hostessLocal = isHostess ? user.email!.split('@')[0] : '';
  const hostessLogin = isHostess ? hostessLocal.slice(0, hostessLocal.lastIndexOf('.')) : null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="bg-zinc-900/50 border-white/10 hover:bg-zinc-800 hover:text-white flex items-center gap-3 px-4 py-1.5 rounded-full h-auto focus-visible:ring-0 transition-all duration-300">
          <span className="text-[11px] font-black uppercase tracking-tight text-white/90">{avatarName}</span>
          <Avatar className="h-7 w-7 border border-white/20">
            <AvatarImage src={avatarUrl} alt={avatarName} />
            <AvatarFallback className="bg-zinc-800 text-[10px] font-black">{avatarName.substring(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      
      <DropdownMenuContent className="w-64 bg-zinc-950 border-white/10 text-white p-2 rounded-xl shadow-2xl" align="end" sideOffset={10}>
        {/* User Header */}
        <div className="px-3 py-4 space-y-0.5">
          <p className="text-[11px] font-black uppercase tracking-widest text-white">{avatarName}</p>
          <p className="text-[10px] font-medium text-zinc-500 lowercase truncate">{hostessLogin ? `login: ${hostessLogin}` : user.email}</p>
        </div>
        
        <DropdownMenuSeparator className="bg-white/5 mx-[-8px] mb-2" />

        {/* Primary Menu Items */}
        <div className="space-y-1">
          {isHostess ? (
          <Link href="/portaria">
            <DropdownMenuItem className="focus:bg-white/5 focus:text-white py-3 px-3 cursor-pointer group rounded-lg">
              <ScanLine className="mr-4 h-4 w-4 text-zinc-500 group-hover:text-white transition-colors" />
              <span className="text-[10px] font-black uppercase tracking-[0.15em]">Portaria</span>
            </DropdownMenuItem>
          </Link>
          ) : (<>
          <Link href="/admin/painel-de-controle">
            <DropdownMenuItem className="focus:bg-white/5 focus:text-white py-3 px-3 cursor-pointer group rounded-lg">
              <LayoutDashboard className="mr-4 h-4 w-4 text-zinc-500 group-hover:text-white transition-colors" />
              <span className="text-[10px] font-black uppercase tracking-[0.15em]">Painel de Controle</span>
            </DropdownMenuItem>
          </Link>
          
          <Link href="/admin/listas">
            <DropdownMenuItem className="focus:bg-white/5 focus:text-white py-3 px-3 cursor-pointer group rounded-lg">
              <Users className="mr-4 h-4 w-4 text-zinc-500 group-hover:text-white transition-colors" />
              <span className="text-[10px] font-black uppercase tracking-[0.15em]">Lista de Convidados</span>
            </DropdownMenuItem>
          </Link>

          <Link href="/portaria">
            <DropdownMenuItem className="focus:bg-white/5 focus:text-white py-3 px-3 cursor-pointer group rounded-lg">
              <ScanLine className="mr-4 h-4 w-4 text-zinc-500 group-hover:text-white transition-colors" />
              <span className="text-[10px] font-black uppercase tracking-[0.15em]">Portaria</span>
            </DropdownMenuItem>
          </Link>

          <Link href="/admin/agenda">
            <DropdownMenuItem className="focus:bg-white/5 focus:text-white py-3 px-3 cursor-pointer group rounded-lg">
              <Calendar className="mr-4 h-4 w-4 text-zinc-500 group-hover:text-white transition-colors" />
              <span className="text-[10px] font-black uppercase tracking-[0.15em]">Minha Agenda</span>
            </DropdownMenuItem>
          </Link>
          
          <Link href="/admin/links">
            <DropdownMenuItem className="focus:bg-white/5 focus:text-white py-3 px-3 cursor-pointer group rounded-lg">
              <LinkIcon className="mr-4 h-4 w-4 text-zinc-500 group-hover:text-white transition-colors" />
              <span className="text-[10px] font-black uppercase tracking-[0.15em]">Gerenciar Links</span>
            </DropdownMenuItem>
          </Link>
          
          <Link href="/admin/profile">
            <DropdownMenuItem className="focus:bg-white/5 focus:text-white py-3 px-3 cursor-pointer group rounded-lg">
              <UserIcon className="mr-4 h-4 w-4 text-zinc-500 group-hover:text-white transition-colors" />
              <span className="text-[10px] font-black uppercase tracking-[0.15em]">Editar Perfil</span>
            </DropdownMenuItem>
          </Link>
          </>)}
        </div>

        {/* Super Admin Section */}
        {isSuperAdmin && (
          <>
            <DropdownMenuSeparator className="bg-white/5 mx-[-8px] my-2" />
            <div className="px-3 py-2">
              <p className="text-[9px] font-black text-zinc-600 uppercase tracking-[0.25em]">Super Admin</p>
            </div>
            <Link href="/super-admin/painel">
              <DropdownMenuItem className="focus:bg-blue-500/10 focus:text-blue-400 py-3 px-3 cursor-pointer group rounded-lg">
                <ShieldCheck className="mr-4 h-4 w-4 text-zinc-500 group-hover:text-blue-400 transition-colors" />
                <span className="text-[10px] font-black uppercase tracking-[0.15em]">Gerenciar Clubes</span>
              </DropdownMenuItem>
            </Link>
          </>
        )}

        <DropdownMenuSeparator className="bg-white/5 mx-[-8px] my-2" />

        {/* Logout Item */}
        <DropdownMenuItem 
          onClick={handleLogout} 
          className="focus:bg-red-500/10 focus:text-red-500 py-3 px-3 cursor-pointer group rounded-lg mb-1"
        >
          <LogOut className="mr-4 h-4 w-4 text-zinc-500 group-hover:text-red-500 transition-colors" />
          <span className="text-[10px] font-black uppercase tracking-[0.15em]">Sair</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function UserNav() {
  return <UserNavContent />;
}
