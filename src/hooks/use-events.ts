'use client';
import { useState, useEffect } from 'react';
import { useFirestore, useMemoFirebase } from '@/firebase';
import {
  collectionGroup,
  query,
  where,
  Timestamp,
  type FirestoreError,
  orderBy,
  onSnapshot,
} from 'firebase/firestore';
import type { Event } from '@/types';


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
    const q = query(agendaCollectionGroup, where('date', '>=', now), orderBy('date', 'asc'));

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
