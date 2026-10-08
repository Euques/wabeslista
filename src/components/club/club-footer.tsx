'use client';

import React from 'react';
import { MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { NightclubProfile } from '@/types';

interface ClubFooterProps {
  club: NightclubProfile;
}

export function ClubFooter({ club }: ClubFooterProps) {
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(club.address || club.name + ' ' + club.location)}`;

  return (
    <footer className="mt-12 bg-zinc-950 border-t border-white/5 pt-16 pb-8">
      <div className="container mx-auto px-4 text-center space-y-8">
        {/* Club Brand Info */}
        <div className="space-y-4">
          <h2 className="text-3xl font-black uppercase tracking-tighter text-white">
            {club.name}
          </h2>
          <div className="max-w-md mx-auto space-y-6">
            <div className="flex flex-col items-center gap-2 text-zinc-400">
              <MapPin className="w-5 h-5 text-zinc-600" />
              <p className="text-sm font-medium leading-relaxed uppercase tracking-tight">
                {club.address || club.location}
              </p>
            </div>
            
            <a 
              href={googleMapsUrl} 
              target="_blank" 
              rel="noopener noreferrer"
              className="inline-block w-full sm:w-auto"
            >
              <Button 
                variant="outline" 
                className="w-full sm:px-12 h-14 rounded-full border-white/10 text-[10px] font-black uppercase tracking-[0.2em] hover:bg-white hover:text-black transition-all duration-300"
              >
                Como Chegar
              </Button>
            </a>
          </div>
        </div>

        {/* Platform Credits */}
        <div className="pt-16 space-y-4 border-t border-white/5">
          <div className="text-xl font-bold tracking-wider text-white/40 select-none">CLUB</div>
          <a 
            href="https://wabes.com.br" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-[9px] text-zinc-700 hover:text-zinc-500 transition-colors uppercase tracking-widest block"
          >
            © {new Date().getFullYear()} - CLUB BY WABES - TODOS OS DIREITOS RESERVADOS
          </a>
        </div>
      </div>
    </footer>
  );
}
