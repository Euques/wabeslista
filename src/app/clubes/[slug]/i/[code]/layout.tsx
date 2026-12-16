import type { Metadata } from 'next';
import { doc, getDoc, getFirestore } from 'firebase/firestore';
import { getApps, initializeApp } from 'firebase/app';
import { firebaseConfig } from '@/firebase/config';
import { guestTicketMetadata } from '@/lib/og';
import { isTicketCode, type TicketCodeDoc } from '@/lib/ticket-code';

/** Prévia do link curto do ingresso: a mesma do endereço longo. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string; code: string }> }): Promise<Metadata> {
    const { slug, code } = await params;
    if (!isTicketCode(code)) return {};
    if (!getApps().length) initializeApp(firebaseConfig);
    const snap = await getDoc(doc(getFirestore(), 'ticketCodes', code)).catch(() => null);
    if (!snap?.exists()) return {};
    const t = snap.data() as TicketCodeDoc;
    return guestTicketMetadata(decodeURIComponent(slug), t.eventId, t.listId, t.guestId);
}

export default function Layout({ children }: { children: React.ReactNode }) {
    return children;
}
