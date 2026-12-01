'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { doc } from 'firebase/firestore';
import { Loader2, AlertCircle } from 'lucide-react';
import { useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { useClubBySlug } from '@/hooks/use-club-by-slug';
import type { Event, Guest, GuestList } from '@/types';
import { buildGuestQrValue } from '@/types';
import { GuestTicket } from '@/components/club/guest-ticket';
import { useToast } from '@/hooks/use-toast';

export default function GuestQrPage() {
    const { slug, eventId, listId, guestId } = useParams();
    const firestore = useFirestore();
    const { toast } = useToast();
    const { club, isLoading: isClubLoading } = useClubBySlug(slug);
    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);

    const eventRef = useMemoFirebase(() => {
        if (!firestore || !club?.id || !eventId) return null;
        return doc(firestore, 'nightclubProfiles', club.id, 'agenda', eventId as string);
    }, [firestore, club?.id, eventId]);
    const { data: event, isLoading: isEventLoading } = useDoc<Event>(eventRef);

    const listRef = useMemoFirebase(() => {
        if (!eventRef || !listId) return null;
        return doc(eventRef, 'guestLists', listId as string);
    }, [eventRef, listId]);
    const { data: list, isLoading: isListLoading } = useDoc<GuestList>(listRef);

    const guestRef = useMemoFirebase(() => {
        if (!listRef || !guestId) return null;
        return doc(listRef, 'guests', guestId as string);
    }, [listRef, guestId]);
    const { data: guest, isLoading: isGuestLoading } = useDoc<Guest>(guestRef);

    const handleShare = async () => {
        const url = window.location.href;
        try {
            if (navigator.share) {
                await navigator.share({ title: `QR code · ${guest?.name ?? ''}`, url });
                return;
            }
        } catch {
            // cancelado: tenta copiar
        }
        try {
            await navigator.clipboard.writeText(url);
            toast({ title: 'Link copiado!', description: 'Envie para a pessoa da lista.' });
        } catch {}
    };

    if (isClubLoading || isEventLoading || isListLoading || isGuestLoading) {
        return (
            <div className="flex min-h-screen bg-black items-center justify-center">
                <Loader2 className="w-10 h-10 animate-spin text-primary" />
            </div>
        );
    }

    if (!club || !event || !list || !guest) {
        return (
            <div className="flex flex-col min-h-screen bg-black items-center justify-center p-6 text-center space-y-4 text-white">
                <AlertCircle className="w-14 h-14 text-red-500" />
                <h1 className="text-2xl font-black uppercase tracking-tighter">QR code não encontrado</h1>
                <p className="text-zinc-500 text-sm max-w-xs">Este nome pode ter sido removido da lista. Fale com quem te enviou o link.</p>
            </div>
        );
    }

    return (
        <GuestTicket
            club={club}
            event={event}
            list={list}
            guest={guest}
            qrValue={buildGuestQrValue(eventId as string, listId as string, guest.id)}
            onShare={handleShare}
            hostname={hostname}
        />
    );
}
