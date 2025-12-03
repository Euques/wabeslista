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
    if (!clubsCollectionRef || !firestore) return;

    setIsLoading(true);
    const unsubscribe = onSnapshot(
      clubsCollectionRef,
      async (snapshot: QuerySnapshot<DocumentData>) => {
        const fetchedClubs = snapshot.docs.map(doc => {
            const data = { id: doc.id, ...doc.data() } as NightclubProfile;
            return data;
        });
        
        try {
          // Optimization: Fetch all future event counts in one go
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
          
          const clubsWithEventCount = fetchedClubs.map(club => ({
              ...club,
              eventCount: eventCounts.get(club.id) || 0,
          }));
          
          // Client-side sorting
          clubsWithEventCount.sort((a, b) => {
              const aTime = a.lastEventUpdate ? new Date(a.lastEventUpdate.toString()).getTime() : 0;
              const bTime = b.lastEventUpdate ? new Date(b.lastEventUpdate.toString()).getTime() : 0;
              if (bTime !== aTime) return bTime - aTime;

              if (b.verified && !a.verified) return 1;
              if (!b.verified && a.verified) return -1;
              
              return (a.name || '').localeCompare(b.name || '');
          });

          clubsWithEventCount.forEach(club => clubProfileCache.set(club.id, club));

          setClubs(clubsWithEventCount);
          setError(null);
        } catch (e) {
            const err = e as FirestoreError;
            // This is the critical change: emit a contextual error for collectionGroup queries
            if (err.code === 'permission-denied') {
                 const contextualError = new FirestorePermissionError({
                    operation: 'list',
                    // The path for a collection group query is the ID of the collection group itself.
                    path: 'agenda', 
                });
                setError(contextualError);
                errorEmitter.emit('permission-error', contextualError);
            } else {
              setError(err);
            }
        } finally {
            setIsLoading(false);
        }
      },
      (err: FirestoreError) => {
        setError(err);
        setIsLoading(false);
         if (err.code === 'permission-denied') {
            const contextualError = new FirestorePermissionError({
                operation: 'list',
                path: 'nightclubProfiles',
            });
            errorEmitter.emit('permission-error', contextualError);
        }
      }
    );

    return () => unsubscribe();
  }, [clubsCollectionRef, firestore]);

  return { clubs, isLoading, error };
}
