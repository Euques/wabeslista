'use client';

import { useEffect, useState } from 'react';
import { collection, getCountFromServer, getDocs, query, Timestamp, where } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import { EVENT_QUERY_LOOKBACK_MS, isEventOver } from '@/lib/utils';
import type { Event } from '@/types';

/**
 * Eventos da casa contados no banco (o campo eventCount do perfil é antigo e não é mais atualizado).
 * total: todos da agenda; upcoming: só as festas que ainda não terminaram (as que estão rolando entram).
 */
export function useClubEventCounts(clubId?: string) {
    const firestore = useFirestore();
    const [counts, setCounts] = useState<{ total: number; upcoming: number } | null>(null);
    useEffect(() => {
        if (!firestore || !clubId) return;
        let cancelled = false;
        const agenda = collection(firestore, 'nightclubProfiles', clubId, 'agenda');
        const since = Timestamp.fromMillis(Date.now() - EVENT_QUERY_LOOKBACK_MS);
        Promise.all([
            getCountFromServer(agenda),
            // Busca a partir de ontem (festas que viram a noite) e tira as que já terminaram
            getDocs(query(agenda, where('date', '>=', since))),
        ])
            .then(([all, next]) => {
                if (cancelled) return;
                const now = new Date();
                const upcoming = next.docs.filter(d => !isEventOver(d.data() as Event, now)).length;
                setCounts({ total: all.data().count, upcoming });
            })
            .catch(() => { if (!cancelled) setCounts({ total: 0, upcoming: 0 }); });
        return () => { cancelled = true; };
    }, [firestore, clubId]);
    return counts;
}
