'use client';

import { useEffect, useState } from 'react';
import { collection, getCountFromServer, query, Timestamp, where } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import { EVENT_QUERY_LOOKBACK_MS } from '@/lib/utils';

/**
 * Eventos da casa contados no banco (o campo eventCount do perfil é antigo e não é mais atualizado).
 * total: todos da agenda; upcoming: os que ainda estão na agenda (a partir de ontem, como nas listagens).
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
            getCountFromServer(query(agenda, where('date', '>=', since))),
        ])
            .then(([all, next]) => { if (!cancelled) setCounts({ total: all.data().count, upcoming: next.data().count }); })
            .catch(() => { if (!cancelled) setCounts({ total: 0, upcoming: 0 }); });
        return () => { cancelled = true; };
    }, [firestore, clubId]);
    return counts;
}
