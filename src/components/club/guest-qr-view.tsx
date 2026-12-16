'use client';

import { useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { Loader2, AlertCircle } from 'lucide-react';
import { useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { useClubBySlug } from '@/hooks/use-club-by-slug';
import type { Event, Guest, GuestList } from '@/types';
import { buildGuestQrValue } from '@/types';
import { getEventUrl, isPlatformDomain } from '@/lib/utils';
import { ticketCodeOf } from '@/lib/ticket-code';
import { GuestTicket } from '@/components/club/guest-ticket';
import { useToast } from '@/hooks/use-toast';
import { useAccount } from '@/lib/roles';
import { usePromoterCard } from '@/hooks/use-promoter-card';

/** Página do ingresso (QR code de um nome). Mostra o endereço curto ("/<casa>/i/<código>") na barra. */
export function GuestQrView({ slug, eventId, listId, guestId }: { slug: string; eventId: string; listId: string; guestId: string }) {
    const firestore = useFirestore();
    const { toast } = useToast();
    const { user, account, isLoading: isAccountLoading } = useAccount();
    // Ingresso que está em Minhas listas de quem está vendo (nomes que ela colocou)
    const [inMyTickets, setInMyTickets] = useState(false);
    useEffect(() => {
        if (!firestore || !user || !guestId) { setInMyTickets(false); return; }
        getDoc(doc(firestore, 'accounts', user.uid, 'tickets', guestId as string))
            .then(snap => setInMyTickets(snap.exists()))
            .catch(() => setInMyTickets(false));
    }, [firestore, user, guestId]);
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
    // Veio pelo link de um promoter: o cartão público dele (nome e foto) no ingresso
    const promoterCard = usePromoterCard(firestore, club?.id, guest?.promoterId);

    // Endereço curto do ingresso: registra o código (uma vez) e troca o endereço da barra, que é o que se compartilha
    useEffect(() => {
        const code = ticketCodeOf(guestId);
        if (!firestore || !club?.id || !guest || !code) return;
        const target = doc(firestore, 'ticketCodes', code);
        const showShort = () => {
            const base = isPlatformDomain(window.location.hostname) ? `/${club.slug}` : '';
            const path = `${base}/i/${code}`;
            if (window.location.pathname !== path) window.history.replaceState(window.history.state, '', path);
        };
        getDoc(target).then(snap => {
            if (snap.exists()) { if (snap.data().guestId === guestId) showShort(); return; }
            return setDoc(target, { clubId: club.id, eventId, listId, guestId }).then(showShort);
        }).catch(() => { /* sem o código: fica o endereço longo, que também funciona */ });
    }, [firestore, club?.id, club?.slug, guest, eventId, listId, guestId]);

    // Primeiro nome do convidado ("Marília Gabriela Nunes" → "Marília")
    const guestFirst = (() => {
        const w = (guest?.name || '').trim().split(/\s+/)[0] || '';
        return w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : '';
    })();

    const handleShare = async () => {
        const url = window.location.href;
        try {
            if (navigator.share) {
                const friend = !!user && guest?.uid !== user.uid;
                await navigator.share(friend
                    ? { title: `Ingresso · ${guest?.name ?? ''}`, text: `${guestFirst}, seu ingresso para ${event?.title ?? 'a festa'}: apresente este QR code na portaria.`, url }
                    : { title: `QR code · ${guest?.name ?? ''}`, url });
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

    // Ingresso do próprio cliente (ou de um amigo que ele colocou) colocado antes de a foto ir junto:
    // usa a foto da conta de quem está vendo
    // Botão de baixo: logado com um amigo que colocou → "Enviar ingresso para X"; o próprio → compartilhar;
    // quem não está logado (o amigo abrindo o link) → "Saiba mais sobre essa festa"
    const shareMode: 'friend' | 'own' | 'visitor' | null = isAccountLoading ? null
        : !user ? 'visitor'
        : guest.uid === user.uid ? 'own'
        : (guest.addedByUid === user.uid || inMyTickets) ? 'friend' : 'visitor';
    const mine = !!user && (guest.uid === user.uid || guest.addedByUid === user.uid || inMyTickets);
    const ownerPhoto = mine && account?.photo ? account.photo : undefined;
    // Amigo que ela colocou antes de o "adicionado por" ir junto: mostra para ela mesma
    const adderFirst = (account?.name || user?.displayName || '').trim().split(/\s+/)[0] || '';
    const ownerAddedBy = mine && guest.uid !== user?.uid && !guest.addedByName
        ? (account?.nickname?.trim() || (adderFirst ? adderFirst.charAt(0).toUpperCase() + adderFirst.slice(1).toLowerCase() : ''))
        : undefined;

    return (
        <GuestTicket
            club={club}
            event={event}
            list={list}
            guest={guest}
            qrValue={buildGuestQrValue(eventId as string, listId as string, guest.id)}
            onShare={handleShare}
            hostname={hostname}
            ownerPhoto={ownerPhoto}
            shareMode={shareMode}
            guestFirstName={guestFirst}
            eventUrl={getEventUrl(club, event.id || (eventId as string), event.title || '', hostname || undefined, event.date)}
            ownerAddedBy={ownerAddedBy}
            promoter={promoterCard}
        />
    );
}
