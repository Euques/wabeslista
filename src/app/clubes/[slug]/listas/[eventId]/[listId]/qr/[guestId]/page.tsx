'use client';

import { useParams } from 'next/navigation';
import { GuestQrView } from '@/components/club/guest-qr-view';

/** Endereço longo do ingresso: continua funcionando (a página troca para o curto na barra). */
export default function GuestQrPage() {
    const { slug, eventId, listId, guestId } = useParams<{ slug: string; eventId: string; listId: string; guestId: string }>();
    return <GuestQrView slug={slug} eventId={eventId} listId={listId} guestId={guestId} />;
}
