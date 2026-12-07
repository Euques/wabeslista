
'use client';
import { useState, useEffect } from 'react';
import { useFirestore, useMemoFirebase, errorEmitter, FirestorePermissionError } from '@/firebase';
import {
  collection,
  query,
  onSnapshot,
  FirestoreError,
  DocumentData,
  QuerySnapshot,
  collectionGroup,
  where,
  getDocs,
  Timestamp,
} from 'firebase/firestore';
import type { NightclubProfile, Event } from '@/types';
import { EVENT_QUERY_LOOKBACK_MS, isEventOver } from '@/lib/utils';
import type { InternalQuery } from '@/firebase/firestore/use-collection';

// Cache for club profiles
const clubProfileCache = new Map<string, NightclubProfile>();

export function useClubs() {
  const firestore = useFirestore();
  const [clubs, setClubs] = useState<NightclubProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const clubsCollectionRef = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'nightclubProfiles'));
  }, [firestore]);

  useEffect(() => {
    if (!clubsCollectionRef || !firestore) {
        setIsLoading(false);
        return;
    }

    setIsLoading(true);
    const unsubscribe = onSnapshot(
      clubsCollectionRef,
      async (snapshot: QuerySnapshot<DocumentData>) => {
        const fetchedClubs = snapshot.docs.map(doc => {
            const data = { id: doc.id, ...doc.data() } as NightclubProfile;
            return data;
        });

        // Retornamos todos os clubes. O filtro por isActive deve ser feito nos componentes públicos.
        const allClubs = [...fetchedClubs];

        // Simple client-side sort: Recent updates first, then verified, then alphabetical
        allClubs.sort((a, b) => {
            const aTime = a.lastEventUpdate ? new Date(a.lastEventUpdate.toString()).getTime() : 0;
            const bTime = b.lastEventUpdate ? new Date(b.lastEventUpdate.toString()).getTime() : 0;
            if (bTime !== aTime) return bTime - aTime;

            if (b.verified && !a.verified) return 1;
            if (!b.verified && a.verified) return -1;
            
            return (a.name || '').localeCompare(b.name || '');
        });

        // Batch update cache
        allClubs.forEach(club => clubProfileCache.set(club.id, club));
        
        setClubs(allClubs);
        setError(null);
        setIsLoading(false);

        // Fetch event counts async without blocking the initial render
        try {
            const agendaCollection = collectionGroup(firestore, 'agenda');
            // Inclui festas que já começaram e ainda não terminaram
            const futureEventsQuery = query(agendaCollection, where('date', '>=', Timestamp.fromMillis(Date.now() - EVENT_QUERY_LOOKBACK_MS)));
            const futureEventsSnapshot = await getDocs(futureEventsQuery);

            const eventCounts = new Map<string, number>();
            futureEventsSnapshot.forEach(eventDoc => {
                if (isEventOver(eventDoc.data() as { date: unknown; endDate?: unknown })) return;
                const clubId = eventDoc.ref.parent.parent?.id;
                if (clubId) {
                    eventCounts.set(clubId, (eventCounts.get(clubId) || 0) + 1);
                }
            });

            setClubs(prevClubs => prevClubs.map(club => ({
                ...club,
                eventCount: eventCounts.get(club.id) || 0,
            })));

        } catch (e) {
            console.warn("Could not fetch event counts (this can happen due to security rules):", e);
        }
      },
      (err: FirestoreError) => {
        const path = (clubsCollectionRef as unknown as InternalQuery)._query.path.canonicalString();
        const contextualError = new FirestorePermissionError({
            operation: 'list',
            path: path,
        });
        
        setError(contextualError);
        setIsLoading(false);
        errorEmitter.emit('permission-error', contextualError);
      }
    );

    return () => unsubscribe();
  }, [clubsCollectionRef, firestore]);

  return { clubs, isLoading, error };
}
