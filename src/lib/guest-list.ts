'use client';

import { collection, deleteDoc, doc, getDocs, increment, serverTimestamp, updateDoc, writeBatch, type Firestore } from 'firebase/firestore';
import { isPlatformDomain } from '@/lib/utils';

/**
 * Caminho da página pública da lista.
 * No domínio da plataforma: /clubes/<slug>/listas/...; no domínio próprio do clube: /listas/...
 */
export function getGuestListPath(clubSlug: string, eventId: string, listId: string, hostname?: string) {
    const isPlatform = !hostname || isPlatformDomain(hostname);
    const base = isPlatform ? `/clubes/${clubSlug}` : '';
    return `${base}/listas/${eventId}/${listId}`;
}

/** Caminho da página com o QR code de um nome. */
export function getGuestQrPath(clubSlug: string, eventId: string, listId: string, guestId: string, hostname?: string) {
    return `${getGuestListPath(clubSlug, eventId, listId, hostname)}/qr/${guestId}`;
}

function listPath(clubId: string, eventId: string, listId: string) {
    return ['nightclubProfiles', clubId, 'agenda', eventId, 'guestLists', listId] as const;
}

export function guestDocRef(firestore: Firestore, clubId: string, eventId: string, listId: string, guestId: string) {
    return doc(firestore, ...listPath(clubId, eventId, listId), 'guests', guestId);
}

/** Marca ou desmarca a entrada (check-in) de um convidado. */
export async function setGuestCheckIn(
    firestore: Firestore,
    clubId: string,
    eventId: string,
    listId: string,
    guestId: string,
    checkedIn: boolean,
) {
    await updateDoc(guestDocRef(firestore, clubId, eventId, listId, guestId), {
        checkedIn,
        checkedInAt: checkedIn ? serverTimestamp() : null,
    });
}

/** Remove um convidado e libera a vaga no contador da lista. */
export async function removeGuest(firestore: Firestore, clubId: string, eventId: string, listId: string, guestId: string) {
    const batch = writeBatch(firestore);
    batch.delete(guestDocRef(firestore, clubId, eventId, listId, guestId));
    batch.update(doc(firestore, ...listPath(clubId, eventId, listId)), { guestCount: increment(-1) });
    await batch.commit();
}

/** Remove a lista e todos os nomes dela (o Firestore não apaga subcoleções sozinho). */
export async function deleteGuestList(firestore: Firestore, clubId: string, eventId: string, listId: string) {
    const listRef = doc(firestore, ...listPath(clubId, eventId, listId));
    const guestsSnap = await getDocs(collection(listRef, 'guests'));
    // Lotes de até 500 operações (limite do Firestore); a lista sai no último lote.
    const refs = guestsSnap.docs.map(d => d.ref);
    for (let i = 0; i < refs.length; i += 499) {
        const batch = writeBatch(firestore);
        refs.slice(i, i + 499).forEach(ref => batch.delete(ref));
        if (i + 499 >= refs.length) batch.delete(listRef);
        await batch.commit();
    }
    if (refs.length === 0) await deleteDoc(listRef);
}

/** Remove acentos e deixa em maiúsculas, para a busca por nome. */
export function normalizeForSearch(value: string) {
    return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
}
