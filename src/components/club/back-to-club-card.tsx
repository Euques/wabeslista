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
      <div className="relative overflow-hidden bg-zinc-900/40 border border-white/5 rounded-[2.5rem] p-6 transition-all duration-500 hover:bg-zinc-900/60">
        {/* Efeito de Brilho Dinâmico no Fundo */}
        {club.profilePictureUrl && (
          <div 
            className="absolute inset-0 opacity-20 blur-[100px] scale-150 pointer-events-none"
            style={{ 
              backgroundImage: `url(${club.profilePictureUrl})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center'
            }}
          />
        )}

        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-5 min-w-0">
            <Avatar className="h-20 w-20 border-2 border-white/10 shadow-2xl">
              <AvatarImage src={club.profilePictureUrl} className="object-cover" />
              <AvatarFallback className="bg-zinc-800 text-xl font-black">
                {club.name?.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            
            <div className="min-w-0">
              <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tighter text-white leading-none flex items-center gap-2">
                {club.name}
              </h2>
              <div className="flex items-center gap-1.5 mt-2 text-zinc-400">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-zinc-500" />
                <span className="text-xs font-bold uppercase tracking-widest">
                  {club.location}
                </span>
              </div>
            </div>
          </div>

          <div className="h-10 w-10 rounded-full bg-white/10 flex items-center justify-center shrink-0 transition-all duration-300 group-hover:bg-white/20">
            <ChevronLeft className="w-5 h-5 text-white/70" />
          </div>
        </div>
      </div>
    </Link>
  );
}
