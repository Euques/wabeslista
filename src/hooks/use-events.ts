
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
  collection,
  getDocs,
} from 'firebase/firestore';
import type { Event, NightclubProfile } from '@/types';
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
    if (!agendaCollectionGroup || !firestore) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    
    // Pegar perfis ativos primeiro para filtrar eventos
    const fetchActiveEvents = async () => {
        try {
            const clubsSnap = await getDocs(collection(firestore, 'nightclubProfiles'));
            const activeClubIds = new Set(
                clubsSnap.docs
                    .filter(doc => doc.data().isActive !== false)
                    .map(doc => doc.id)
            );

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

                        // Filtro de data
                        const eventDate = getSafeDate(eventData.date);
                        if (!eventDate || eventDate < now) {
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

            return unsubscribe;
        } catch (e: any) {
            setError(e);
            setIsLoading(false);
        }
    };

    let unsubscribePromise = fetchActiveEvents();

    return () => {
        unsubscribePromise.then(unsub => unsubscribe && unsub?.());
    };

  }, [agendaCollectionGroup, firestore]);

  return { events, isLoading, error };
}
