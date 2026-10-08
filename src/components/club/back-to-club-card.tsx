'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronLeft, MapPin } from 'lucide-react';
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
      <div className="relative overflow-hidden bg-zinc-900 rounded-[2rem] h-28 sm:h-32 flex items-center px-6 sm:px-8 border border-white/5 shadow-2xl transition-all duration-500 hover:scale-[1.01]">
        
        {/* Background Dinâmico Vivido (Extrai cores da foto) */}
        {club.profilePictureUrl && (
          <div 
            className="absolute inset-0 opacity-60 blur-[60px] scale-150 pointer-events-none transition-transform duration-700 group-hover:scale-[1.6]"
            style={{ 
              backgroundImage: `url(${club.profilePictureUrl})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center'
            }}
          />
        )}
        
        {/* Overlay para contraste */}
        <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-transparent to-black/20" />

        <div className="relative flex items-center justify-between w-full">
          <div className="flex items-center gap-4 sm:gap-6 min-w-0">
            <Avatar className="h-16 w-16 sm:h-20 sm:w-20 border-2 border-white/20 shadow-2xl shrink-0 aspect-square">
              <AvatarImage src={club.profilePictureUrl} className="object-cover aspect-square" />
              <AvatarFallback className="bg-zinc-800 text-xl font-black">
                {club.name?.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            
            <div className="min-w-0">
              <h2 className="text-xl sm:text-3xl font-black uppercase tracking-tighter text-white leading-none drop-shadow-md">
                {club.name}
              </h2>
              <div className="flex items-center gap-1.5 mt-2 text-white/80">
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="text-[10px] sm:text-xs font-bold uppercase tracking-[0.2em] drop-shadow-sm">
                  {club.location}
                </span>
              </div>
            </div>
          </div>

          {/* Botão Voltar Discreto à Direita */}
          <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-full border border-white/10 bg-black/20 flex items-center justify-center shrink-0 transition-all duration-300 group-hover:bg-white/10 group-hover:border-white/30">
            <ChevronLeft className="w-5 h-5 sm:w-6 sm:w-6 text-white/80" />
          </div>
        </div>
      </div>
    </Link>
  );
}
