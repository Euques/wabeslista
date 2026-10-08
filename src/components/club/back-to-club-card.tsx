'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight, MapPin } from 'lucide-react';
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
      <div className="relative overflow-hidden bg-zinc-900/60 border border-white/5 rounded-[2rem] p-5 sm:p-6 transition-all duration-300 hover:bg-zinc-900/80 hover:border-white/10">
        {/* Dynamic Color Background Glow */}
        {club.profilePictureUrl && (
          <div 
            className="absolute inset-0 opacity-20 blur-[80px] scale-150 pointer-events-none"
            style={{ 
              backgroundImage: `url(${club.profilePictureUrl})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center'
            }}
          />
        )}

        <div className="relative flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Avatar className="h-16 w-16 sm:h-20 sm:w-20 border-2 border-white/10 shadow-2xl">
              <AvatarImage src={club.profilePictureUrl} className="object-cover" />
              <AvatarFallback className="bg-zinc-800 text-lg font-black">
                {club.name?.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tighter text-white leading-none">
                {club.name}
              </h2>
              <div className="flex items-center gap-1.5 mt-2 text-zinc-500">
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="text-[10px] sm:text-xs font-black uppercase tracking-widest">
                  {club.location}
                </span>
              </div>
            </div>
          </div>

          <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-full bg-white flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110">
            <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6 text-black" />
          </div>
        </div>
      </div>
    </Link>
  );
}
