
'use client';
import { useState, useEffect } from 'react';
import { useFirestore, useMemoFirebase, errorEmitter, FirestorePermissionError } from '@/firebase';
import {
  collectionGroup,
  query,
  where,
  Timestamp,
  type FirestoreError,
  onSnapshot,
  collection,
  getDocs,
  type Unsubscribe,
} from 'firebase/firestore';
import type { Event } from '@/types';
import { getSafeDate, isEventOver } from '@/lib/utils';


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
    if (!agendaCollectionGroup || !firestore) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    let isMounted = true;
    
    // Pegar perfis ativos primeiro para filtrar eventos
    const fetchActiveEvents = async (): Promise<Unsubscribe | undefined> => {
        try {
            const clubsSnap = await getDocs(collection(firestore, 'nightclubProfiles'));
            const activeClubIds = new Set(
                clubsSnap.docs
                    .filter(doc => doc.data().isActive !== false)
                    .map(doc => doc.id)
            );

            if (!isMounted) return undefined;

            const q = query(agendaCollectionGroup);

            const unsubscribe = onSnapshot(
                q,
                (querySnapshot) => {
                    const now = new Date();
                    const fetchedEvents = querySnapshot.docs
                    .map((eventDoc) => {
                        const eventData = eventDoc.data();
                        const clubId = eventDoc.ref.parent.parent?.id;
                        
                        // Filtrar se o clube não está ativo
                        if (clubId && !activeClubIds.has(clubId)) {
                            return null;
                        }

                        // Some no horário de término (eventos antigos sem término: início + 5h)
                        if (isEventOver(eventData as Event, now)) {
                            return null;
                        }
                        
                        return {
                        id: eventDoc.id,
                        ...eventData,
                        } as Event;
                    })
                    .filter((event): event is Event => event !== null);

                    fetchedEvents.sort((a, b) => {
                        const dateA = getSafeDate(a.date)?.getTime() || 0;
                        const dateB = getSafeDate(b.date)?.getTime() || 0;
                        return dateA - dateB;
                    });

                    if (isMounted) {
                        setEvents(fetchedEvents);
                        setError(null);
                        setIsLoading(false);
                    }
                },
                async (err: FirestoreError) => {
                    const contextualError = new FirestorePermissionError({
                        operation: 'list',
                        path: 'agenda (collectionGroup)',
                    });
                    
                    if (isMounted) {
                        setError(contextualError);
                        setIsLoading(false);
                    }
                    errorEmitter.emit('permission-error', contextualError);
                }
            );

            return unsubscribe;
        } catch (e: any) {
            if (isMounted) {
                setError(e);
                setIsLoading(false);
            }
            return undefined;
        }
    };

    const unsubscribePromise = fetchActiveEvents();

    return () => {
        isMounted = false;
        unsubscribePromise.then(unsub => unsub?.());
    };

  }, [agendaCollectionGroup, firestore]);

  return { events, isLoading, error };
}
