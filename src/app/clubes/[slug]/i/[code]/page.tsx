'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { doc, getDoc } from 'firebase/firestore';
import { AlertCircle, Loader2 } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { GuestQrView } from '@/components/club/guest-qr-view';
import { isTicketCode, type TicketCodeDoc } from '@/lib/ticket-code';

/** Ingresso pelo endereço curto: "/<casa>/i/<código>". */
export default function ShortTicketPage() {
    const { slug, code } = useParams<{ slug: string; code: string }>();
    const firestore = useFirestore();
    // undefined = procurando; null = não existe
    const [ticket, setTicket] = useState<TicketCodeDoc | null | undefined>(undefined);
    useEffect(() => {
        if (!firestore) return;
        if (!isTicketCode(code)) { setTicket(null); return; }
        getDoc(doc(firestore, 'ticketCodes', code))
            .then(snap => setTicket(snap.exists() ? (snap.data() as TicketCodeDoc) : null))
            .catch(() => setTicket(null));
    }, [firestore, code]);

    if (ticket === undefined) {
        return <div className="flex min-h-screen items-center justify-center bg-black"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;
    }
    if (!ticket) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center space-y-4 bg-black p-6 text-center text-white">
                <AlertCircle className="h-14 w-14 text-red-500" />
                <h1 className="text-2xl font-black uppercase tracking-tighter">QR code não encontrado</h1>
                <p className="max-w-xs text-sm text-zinc-500">Confira o link ou fale com quem te enviou.</p>
            </div>
        );
    }
    return <GuestQrView slug={slug} eventId={ticket.eventId} listId={ticket.listId} guestId={ticket.guestId} />;
}
