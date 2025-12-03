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

        // Simple client-side sort
        fetchedClubs.sort((a, b) => {
            const aTime = a.lastEventUpdate ? new Date(a.lastEventUpdate.toString()).getTime() : 0;
            const bTime = b.lastEventUpdate ? new Date(b.lastEventUpdate.toString()).getTime() : 0;
            if (bTime !== aTime) return bTime - aTime;

            if (b.verified && !a.verified) return 1;
            if (!b.verified && a.verified) return -1;
            
            return (a.name || '').localeCompare(b.name || '');
        });

        // Batch update cache
        fetchedClubs.forEach(club => clubProfileCache.set(club.id, club));
        
        setClubs(fetchedClubs);
        setError(null);
        setIsLoading(false);

        // Fetch event counts async without blocking the initial render
        try {
            const agendaCollection = collectionGroup(firestore, 'agenda');
            const futureEventsQuery = query(agendaCollection, where('date', '>=', Timestamp.now()));
            const futureEventsSnapshot = await getDocs(futureEventsQuery);

            const eventCounts = new Map<string, number>();
            futureEventsSnapshot.forEach(eventDoc => {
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
            console.error("Failed to fetch event counts:", e);
            // Non-critical error, don't set global error state
        }
      },
      (err: FirestoreError) => {
        setError(err);
        setIsLoading(false);
         if (err.code === 'permission-denied') {
            const path = (clubsCollectionRef as unknown as InternalQuery)._query.path.canonicalString();
            const contextualError = new FirestorePermissionError({
                operation: 'list',
                path: path,
            });
            errorEmitter.emit('permission-error', contextualError);
        }
      }
    );

    return () => unsubscribe();
  }, [clubsCollectionRef, firestore]);

  return { clubs, isLoading, error };
}
