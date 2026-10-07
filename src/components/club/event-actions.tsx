'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { MapPin, Share2, ExternalLink } from 'lucide-react';

interface EventActionsProps {
  eventTitle: string;
  venue: string;
  address?: string;
  eventUrl?: string;
}

export function EventActions({ eventTitle, venue, address, eventUrl }: EventActionsProps) {
  const handleShare = () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({
        title: eventTitle,
        url: window.location.href
      }).catch(console.error);
    }
  };

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address || venue)}`;

  return (
    <div className="space-y-4 pt-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <a 
          href={googleMapsUrl} 
          target="_blank" 
          rel="noopener noreferrer"
          className="flex-1"
        >
          <Button className="w-full h-16 text-xs lg:text-sm font-black uppercase tracking-[0.2em] bg-transparent border-white/10 border-2 text-white hover:bg-white hover:text-black rounded-full transition-all duration-300">
            <MapPin className="mr-3 h-5 w-5" /> Como Chegar
          </Button>
        </a>
        <Button 
          variant="outline"
          onClick={handleShare}
          className="w-full sm:w-auto px-8 h-16 rounded-full border-white/10 text-[10px] font-black uppercase tracking-widest"
        >
          <Share2 className="mr-2 h-4 w-4" /> Compartilhar
        </Button>
      </div>
      
      {eventUrl && (
        <a href={eventUrl} target="_blank" rel="noopener noreferrer" className="block">
          <Button className="w-full h-16 text-xs lg:text-sm font-black uppercase tracking-[0.2em] bg-white text-black hover:bg-zinc-200 rounded-full">
            Garantir Ingressos / Lista
            <ExternalLink className="ml-3 h-5 w-5" />
          </Button>
        </a>
      )}
    </div>
  );
}
