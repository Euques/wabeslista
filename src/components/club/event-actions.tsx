'use client';

import React from 'react';
import { MapPin, Share2, Cake, Ticket } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { GuestListButtons } from '@/components/club/guest-list-buttons';
import { MenuButton } from '@/components/club/menu-button';
import { getBirthdayPath } from '@/lib/guest-list';
import { isEventOver } from '@/lib/utils';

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
  /** Término do evento (ISO). Ausente = início + 5h (eventos antigos). */
  eventEndDate?: string;
  /** Festa aceita aniversariantes (toggle do evento). */
  birthdaysEnabled?: boolean;
  /** Regra do aniversariante, mostrada abaixo do botão. */
  birthdayRules?: string;
}

export function EventActions({ eventTitle, venue, address, eventUrl, clubId, clubSlug, eventId, eventDate, eventEndDate, birthdaysEnabled = true, birthdayRules }: EventActionsProps) {
  const { toast } = useToast();
  const [birthdayHref, setBirthdayHref] = React.useState<string | null>(null);

  // Calculado no navegador: depende do domínio (plataforma ou próprio) e do horário atual
  React.useEffect(() => {
    if (!clubSlug || !eventId || !birthdaysEnabled) return;
    const startsAt = eventDate ? new Date(eventDate).getTime() : NaN;
    // Mesmo critério da página de aniversário: só eventos que ainda não terminaram
    if (!isNaN(startsAt) && isEventOver({ date: eventDate, endDate: eventEndDate })) return;
    setBirthdayHref(`${getBirthdayPath(clubSlug, window.location.hostname)}?evento=${encodeURIComponent(eventId)}`);
  }, [clubSlug, eventId, eventDate, eventEndDate, birthdaysEnabled]);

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
    <div className="space-y-3 pt-4">
      {/* Ação principal: ingressos */}
      {eventUrl && (
        <MenuButton label="Ingressos" icon={Ticket} href={eventUrl} external variant="solid" />
      )}

      {/* Listas públicas do evento */}
      <GuestListButtons clubId={clubId} clubSlug={clubSlug} eventId={eventId} size="large" />

      {birthdayHref && (
        <div className="space-y-2">
          <MenuButton label="Comemorar aniversário" icon={Cake} href={birthdayHref} />
          {birthdayRules && (
            <p className="px-6 text-xs leading-relaxed text-zinc-400 whitespace-pre-wrap">{birthdayRules}</p>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <MenuButton label="Como chegar" icon={MapPin} href={googleMapsUrl} external variant="outline" size="sm" />
        <MenuButton label="Compartilhar" icon={Share2} onClick={handleShare} variant="outline" size="sm" />
      </div>
    </div>
  );
}
