'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import type { NightclubProfile } from '@/types';

/** Busca o clube pelo slug ou pelo domínio personalizado (usado nas páginas públicas). */
export function useClubBySlug(slug?: string | string[]) {
    const firestore = useFirestore();
    const [club, setClub] = useState<NightclubProfile | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (!firestore || !slug || Array.isArray(slug)) return;
        const identifier = decodeURIComponent(slug);
        let cancelled = false;
        setIsLoading(true);
        (async () => {
            try {
                const bySlug = query(collection(firestore, 'nightclubProfiles'), where('slug', '==', identifier), limit(1));
                const byDomain = query(collection(firestore, 'nightclubProfiles'), where('customDomain', '==', identifier), limit(1));
                const [slugSnap, domainSnap] = await Promise.all([getDocs(bySlug), getDocs(byDomain)]);
                const snap = !slugSnap.empty ? slugSnap : domainSnap;
                if (!cancelled) {
                    setClub(snap.empty ? null : { ...(snap.docs[0].data() as NightclubProfile), id: snap.docs[0].id });
                }
            } catch (e) {
                console.error('Erro ao carregar clube:', e);
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        })();
        return () => { cancelled = true; };
    }, [firestore, slug]);

    return { club, isLoading };
}
