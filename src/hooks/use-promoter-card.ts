'use client';

import { useEffect, useState } from 'react';
import { doc, getDoc, type Firestore } from 'firebase/firestore';
import type { PromoterCard } from '@/lib/promoter';

/** Lê o cartão público do promoter (null = não tem). */
export function usePromoterCard(firestore: Firestore | null | undefined, clubId?: string | null, code?: string | null): PromoterCard | null {
    const [card, setCard] = useState<PromoterCard | null>(null);
    useEffect(() => {
        if (!firestore || !clubId || !code) { setCard(null); return; }
        let cancelled = false;
        getDoc(doc(firestore, 'nightclubProfiles', clubId, 'promoterProfiles', code))
            .then(snap => {
                if (cancelled) return;
                const d = snap.data();
                setCard(d?.name ? { name: String(d.name), photo: d.photo ? String(d.photo) : undefined } : null);
            })
            .catch(() => { if (!cancelled) setCard(null); });
        return () => { cancelled = true; };
    }, [firestore, clubId, code]);
    return card;
}
