'use client';
import { useState, useEffect } from 'react';
import { useFirestore, useMemoFirebase, errorEmitter, FirestorePermissionError } from '@/firebase';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  type FirestoreError,
} from 'firebase/firestore';
import type { Event } from '@/types';
import { EVENT_VISIBLE_MS, getSafeDate } from '@/lib/utils';

export function useClubEvents(clubId: string | null | undefined) {
  const firestore = useFirestore();
  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const clubAgendaQuery = useMemoFirebase(() => {
    if (!firestore || !clubId) return null;
    return query(
      collection(firestore, 'nightclubProfiles', clubId, 'agenda'),
      orderBy('date', 'asc')
    );
  }, [firestore, clubId]);

  useEffect(() => {
    if (!clubAgendaQuery) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const now = new Date();

    const unsubscribe = onSnapshot(
      clubAgendaQuery,
      (snapshot) => {
        const fetchedEvents = snapshot.docs
          .map((doc) => ({
            id: doc.id,
            ...doc.data(),
          } as Event))
          .filter((event) => {
            const eventDate = getSafeDate(event.date);
            if (!eventDate) return false;
            // Mostra eventos que ainda não acabaram (continuam aparecendo por EVENT_VISIBLE_HOURS depois do início)
            const eventEndTime = new Date(eventDate.getTime() + EVENT_VISIBLE_MS);
            return eventEndTime >= now;
          });

        setEvents(fetchedEvents);
        setIsLoading(false);
        setError(null);
      },
      (err: FirestoreError) => {
        const contextualError = new FirestorePermissionError({
          operation: 'list',
          path: `nightclubProfiles/${clubId}/agenda`,
        });
        setError(contextualError);
        setIsLoading(false);
        errorEmitter.emit('permission-error', contextualError);
      }
    );

    return () => unsubscribe();
  }, [clubAgendaQuery, clubId]);

  return { events, isLoading, error };
}
