'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { MapPin, Share2, ExternalLink, Cake } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { GuestListButtons } from '@/components/club/guest-list-buttons';
import { getBirthdayPath } from '@/lib/guest-list';

interface EventActionsProps {
  eventTitle: string;
  venue: string;
  address?: string;
  eventUrl?: string;
  clubId?: string;
  clubSlug?: string;
  eventId?: string;
  /** Data do evento (ISO). O botão de aniversário só aparece para eventos que ainda não passaram. */
  eventDate?: string;
  /** Festa aceita aniversariantes (toggle do evento). */
  birthdaysEnabled?: boolean;
  /** Regra do aniversariante, mostrada abaixo do botão. */
  birthdayRules?: string;
}

export function EventActions({ eventTitle, venue, address, eventUrl, clubId, clubSlug, eventId, eventDate, birthdaysEnabled = true, birthdayRules }: EventActionsProps) {
  const { toast } = useToast();
  const [birthdayHref, setBirthdayHref] = React.useState<string | null>(null);

  // Calculado no navegador: depende do domínio (plataforma ou próprio) e do horário atual
  React.useEffect(() => {
    if (!clubSlug || !eventId || !birthdaysEnabled) return;
    const startsAt = eventDate ? new Date(eventDate).getTime() : NaN;
    // Mesmo critério da página de aniversário: eventos que começaram há até 6h ou futuros
    if (!isNaN(startsAt) && startsAt < Date.now() - 6 * 60 * 60 * 1000) return;
    setBirthdayHref(`${getBirthdayPath(clubSlug, window.location.hostname)}?evento=${encodeURIComponent(eventId)}`);
  }, [clubSlug, eventId, eventDate, birthdaysEnabled]);

  const handleShare = async () => {
    const url = window.location.href;
    const shareData = {
      title: eventTitle,
      url: url
    };

    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share(shareData);
      } else {
        throw new Error('Navegador não suporta compartilhamento nativo.');
      }
    } catch (error) {
      // Fallback para cópia em área de transferência se o share falhar ou for negado
      try {
        await navigator.clipboard.writeText(url);
        toast({
          title: 'Link copiado!',
          description: 'O link do evento foi copiado para sua área de transferência.',
        });
      } catch (clipboardError) {
        console.error('Falha ao copiar link:', clipboardError);
      }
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
      
      <GuestListButtons clubId={clubId} clubSlug={clubSlug} eventId={eventId} size="large" />

      {birthdayHref && (
        <a href={birthdayHref} className="block">
          <Button className="w-full h-16 text-xs lg:text-sm font-black uppercase tracking-[0.2em] bg-pink-500 hover:bg-pink-500/90 text-white rounded-full">
            <Cake className="mr-3 h-5 w-5" /> Comemorar aniversário
          </Button>
          {birthdayRules && (
            <p className="mt-2 px-4 text-center text-xs text-pink-300/90 whitespace-pre-wrap">🎁 {birthdayRules}</p>
          )}
        </a>
      )}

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
