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
import type { Event, NightclubProfile } from '@/types';
import { useClubs } from './use-clubs';


export function useEvents() {
  const firestore = useFirestore();
  const { clubs: allClubs, isLoading: areClubsLoading } = useClubs();
  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const agendaCollectionGroup = useMemoFirebase(() => {
    if (!firestore) return null;
    return collectionGroup(firestore, 'agenda');
  }, [firestore]);

  useEffect(() => {
    if (areClubsLoading || !agendaCollectionGroup || !firestore) {
      return;
    }

    setIsLoading(true);
    
    // Create a map of clubs for efficient lookup
    const clubsMap = new Map<string, NightclubProfile>();
    allClubs.forEach(club => clubsMap.set(club.id, club));

    const now = Timestamp.now();
    const q = query(agendaCollectionGroup, where('date', '>=', now), orderBy('date', 'asc'));

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const fetchedEvents = querySnapshot.docs
          .map((eventDoc) => {
            const eventData = eventDoc.data() as Omit<Event, 'id'>;
            const clubProfileId = eventDoc.ref.parent.parent?.id;

            if (!clubProfileId) {
              return null;
            }

            const clubProfile = clubsMap.get(clubProfileId);
            if (!clubProfile) {
                // This can happen if clubs are loaded but the specific club for an event isn't available yet.
                // Or if an event exists for a deleted club. We'll just skip it.
                return null;
            }

            return {
              id: eventDoc.id,
              ...eventData,
              clubProfileId: clubProfile.id,
              clubName: clubProfile.name,
              clubSlug: clubProfile.slug,
              clubProfilePictureUrl: clubProfile.profilePictureUrl,
              clubIsVerified: clubProfile.verified || false,
              clubEventCount: clubProfile.eventCount || 0, // Use pre-calculated count from useClubs
            };
          })
          .filter((e): e is Event => e !== null);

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

  }, [agendaCollectionGroup, firestore, allClubs, areClubsLoading]);

  return { events, isLoading: isLoading || areClubsLoading, error };
}
