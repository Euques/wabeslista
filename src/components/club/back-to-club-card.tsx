'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import type { NightclubProfile } from '@/types';
import { getClubUrl } from '@/lib/utils';

interface BackToClubCardProps {
  club: NightclubProfile;
  hostname: string;
}

export function BackToClubCard({ club, hostname }: BackToClubCardProps) {
  const clubUrl = getClubUrl({ slug: club.slug, customDomain: club.customDomain }, hostname);

  return (
    <Link href={clubUrl} className="block group">
      <div className="relative overflow-hidden bg-card rounded-full h-[72px] sm:h-20 flex items-center pl-2 pr-3 sm:pl-2.5 sm:pr-4 shadow-2xl transition-all duration-500 hover:scale-[1.01]">
        
        {/* Background Dinâmico Vivido (Extrai cores da foto) */}
        {club.profilePictureUrl && (
          <div 
            className="absolute inset-0 opacity-100 saturate-150 blur-[40px] scale-150 pointer-events-none transition-transform duration-700 group-hover:scale-[1.6]"
            style={{ 
              backgroundImage: `url(${club.profilePictureUrl})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center'
            }}
          />
        )}
        
        <div className="relative flex items-center justify-between w-full">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <Avatar className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 aspect-square">
              <AvatarImage src={club.profilePictureUrl} className="object-cover aspect-square rounded-full border-2 border-white/40 shadow-2xl animate-in fade-in duration-300" />
              <AvatarFallback className={club.profilePictureUrl ? 'bg-transparent' : 'bg-zinc-800 text-xl font-black border-2 border-white/40'}>
                {club.profilePictureUrl ? null : club.name?.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            
            <div className="min-w-0">
              <h2 className="text-lg sm:text-2xl font-black uppercase tracking-tighter text-white leading-none drop-shadow-md">
                {club.name}
              </h2>
              <div className="flex items-center gap-1.5 mt-1 text-white/90">
                <span className="text-[10px] sm:text-xs font-bold uppercase tracking-[0.06em] drop-shadow-sm">
                  {club.location}
                </span>
              </div>
            </div>
          </div>

          {/* Botão Voltar Discreto à Direita */}
          <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-full border border-white/10 bg-black/25 flex items-center justify-center shrink-0 transition-all duration-300 group-hover:bg-white/10 group-hover:border-white/30">
            <ChevronLeft className="w-5 h-5 sm:w-6 sm:w-6 text-white/80" />
          </div>
        </div>
      </div>
    </Link>
  );
}
