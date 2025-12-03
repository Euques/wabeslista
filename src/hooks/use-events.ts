'use client';
import { useState, useEffect } from 'react';
import { useFirestore, useMemoFirebase } from '@/firebase';
import {
  collectionGroup,
  query,
  where,
  Timestamp,
  type FirestoreError,
  onSnapshot,
} from 'firebase/firestore';
import type { Event } from '@/types';
import { getSafeDate } from '@/lib/utils';


export function useEvents() {
  const firestore = useFirestore();
  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const agendaCollectionGroup = useMemoFirebase(() => {
    if (!firestore) return null;
    return collectionGroup(firestore, 'agenda');
  }, [firestore]);

  useEffect(() => {
    if (!agendaCollectionGroup) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    
    const now = Timestamp.now();
    // REMOVED orderBy from the query to avoid needing a composite index.
    // Sorting will be done on the client-side.
    const q = query(agendaCollectionGroup, where('date', '>=', now));

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const fetchedEvents = querySnapshot.docs
          .map((eventDoc) => {
            const eventData = eventDoc.data();
            
            return {
              id: eventDoc.id,
              ...eventData,
            } as Event;
          })
          .filter(Boolean);

        // Sort events on the client-side
        fetchedEvents.sort((a, b) => {
            const dateA = getSafeDate(a.date)?.getTime() || 0;
            const dateB = getSafeDate(b.date)?.getTime() || 0;
            return dateA - dateB;
        });

        setEvents(fetchedEvents);
        setError(null);
        setIsLoading(false);
      },
      (err: FirestoreError) => {
        console.error("Falha ao buscar eventos com onSnapshot:", err);
        setError(err);
        setIsLoading(false);
      }
    );

    return () => unsubscribe(); // Cleanup the listener on unmount

  }, [agendaCollectionGroup]);

  return { events, isLoading, error };
}
