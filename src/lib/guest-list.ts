'use client';

import { collection, deleteDoc, doc, getDocs, increment, serverTimestamp, updateDoc, writeBatch, type Firestore } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { getSafeDate, isPlatformDomain } from '@/lib/utils';
import type { GuestList } from '@/types';

/**
 * Caminho da página pública da lista.
 * No domínio da plataforma: /clubes/<slug>/listas/...; no domínio próprio do clube: /listas/...
 */
export function getGuestListPath(clubSlug: string, eventId: string, listId: string, hostname?: string) {
    const isPlatform = !hostname || isPlatformDomain(hostname);
    const base = isPlatform ? `/clubes/${clubSlug}` : '';
    return `${base}/listas/${eventId}/${listId}`;
}

/** Caminho de uma página do clube ("" = home, "/eventos", ...), no domínio da plataforma ou no próprio. */
export function getClubPagePath(clubSlug: string, sub: string, hostname?: string) {
    const isPlatform = !hostname || isPlatformDomain(hostname);
    if (isPlatform) return `/clubes/${clubSlug}${sub}`;
    return sub || '/';
}

/** Caminho da página "Comemorar aniversário" do clube. */
export function getBirthdayPath(clubSlug: string, hostname?: string) {
    const isPlatform = !hostname || isPlatformDomain(hostname);
    return `${isPlatform ? `/clubes/${clubSlug}` : ''}/aniversario`;
}

/**
 * Reduz uma foto para um quadrado de `size` px em WebP (ou JPEG, se o navegador não suportar),
 * pequena o bastante para ficar direto no documento da lista (~30–80 KB).
 */
export async function compressPhotoToDataUrl(file: File, size = 480): Promise<string> {
    const url = URL.createObjectURL(file);
    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
            el.src = url;
        });
        // Recorte quadrado central
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        const sx = (img.naturalWidth - side) / 2;
        const sy = (img.naturalHeight - side) / 2;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Não foi possível processar a imagem.');
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        for (const quality of [0.8, 0.65, 0.5]) {
            let data = canvas.toDataURL('image/webp', quality);
            if (!data.startsWith('data:image/webp')) data = canvas.toDataURL('image/jpeg', quality);
            if (data.length <= 190000) return data;
        }
        throw new Error('A foto ficou grande demais. Tente outra.');
    } finally {
        URL.revokeObjectURL(url);
    }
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
    // Lista de aniversário: reflete o check-in na cópia pública que a aniversariante acompanha.
    // À parte e sem travar: listas comuns (ou nomes antigos) não têm a cópia e o updateDoc só falha.
    publicNameId(guestId)
        .then(id => updateDoc(doc(firestore, ...listPath(clubId, eventId, listId), 'guestNames', id), {
            checkedIn,
            checkedInAt: checkedIn ? serverTimestamp() : null,
        }))
        .catch(() => {});
}

/** Remove um convidado e libera a vaga no contador da lista. */
export async function removeGuest(firestore: Firestore, clubId: string, eventId: string, listId: string, guestId: string) {
    const batch = writeBatch(firestore);
    batch.delete(guestDocRef(firestore, clubId, eventId, listId, guestId));
    // Some também da lista pública de nomes (listas de aniversário); apagar algo inexistente não dá erro
    batch.delete(doc(firestore, ...listPath(clubId, eventId, listId), 'guestNames', await publicNameId(guestId)));
    batch.update(doc(firestore, ...listPath(clubId, eventId, listId)), { guestCount: increment(-1) });
    await batch.commit();
}

/**
 * ID do nome na lista pública (guestNames) das listas de aniversário.
 * É um hash do ID do convidado: dá para achar/remover a cópia, mas não dá para
 * voltar ao ID original, que é o que o QR code da portaria usa.
 */
export async function publicNameId(guestId: string): Promise<string> {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`guest-name:${guestId}`));
    return Array.from(new Uint8Array(bytes)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

/** Remove a lista e todos os nomes dela (o Firestore não apaga subcoleções sozinho). */
export async function deleteGuestList(firestore: Firestore, clubId: string, eventId: string, listId: string) {
    const listRef = doc(firestore, ...listPath(clubId, eventId, listId));
    const [guestsSnap, namesSnap] = await Promise.all([
        getDocs(collection(listRef, 'guests')),
        getDocs(collection(listRef, 'guestNames')),
    ]);
    // Lotes de até 500 operações (limite do Firestore); a lista sai no último lote.
    const refs = [...guestsSnap.docs, ...namesSnap.docs].map(d => d.ref);
    for (let i = 0; i < refs.length; i += 499) {
        const batch = writeBatch(firestore);
        refs.slice(i, i + 499).forEach(ref => batch.delete(ref));
        if (i + 499 >= refs.length) batch.delete(listRef);
        await batch.commit();
    }
    if (refs.length === 0) await deleteDoc(listRef);
}

// --- Timer de encerramento ---
// O horário é sempre o de Brasília (UTC-3, sem horário de verão desde 2019),
// independente do fuso do aparelho de quem configura ou acessa a lista.
const BRT_OFFSET_MS = 3 * 60 * 60 * 1000;

/** Converte o valor de um <input type="datetime-local"> (horário de Brasília) em Date. */
export function brtInputToDate(value: string): Date | null {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
    const d = new Date(`${value}:00-03:00`);
    return isNaN(d.getTime()) ? null : d;
}

/** Converte uma data no valor de um <input type="datetime-local"> (horário de Brasília). */
export function dateToBrtInput(date: Date | null): string {
    if (!date) return '';
    return new Date(date.getTime() - BRT_OFFSET_MS).toISOString().slice(0, 16);
}

/** Data/hora em que a lista encerra sozinha, ou null se não tiver timer. */
export function getListClosesAt(list: Pick<GuestList, 'closesAt'>): Date | null {
    return getSafeDate(list.closesAt);
}

/** A lista aceita nomes agora? (aberta e com o timer ainda correndo) */
export function isListOpen(list: Pick<GuestList, 'isActive' | 'closesAt'>, now: number = Date.now()): boolean {
    if (!list.isActive) return false;
    const closesAt = getListClosesAt(list);
    return !closesAt || now < closesAt.getTime();
}

/** "2d 05h 12m", "05:12:09" ou "12:09". */
export function formatCountdown(ms: number): string {
    const total = Math.max(0, Math.floor(ms / 1000));
    const days = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    if (days > 0) return `${days}d ${pad(h)}h ${pad(m)}m`;
    if (h > 0) return `${pad(h)}:${pad(m)}:${pad(s)}`;
    return `${pad(m)}:${pad(s)}`;
}

/** Relógio que atualiza sozinho (para contagens regressivas). */
export function useNow(intervalMs = 1000) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), intervalMs);
        return () => clearInterval(t);
    }, [intervalMs]);
    return now;
}

/** Remove acentos e deixa em maiúsculas, para a busca por nome. */
export function normalizeForSearch(value: string) {
    return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
}
