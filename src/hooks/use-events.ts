'use client';
import { useState, useEffect } from 'react';
import { useFirestore, useMemoFirebase } from '@/firebase';
import { getDocument } from '@/firebase/firestore-reads';
import {
  collectionGroup,
  query,
  where,
  getDocs,
  Timestamp,
  doc,
  type FirestoreError,
  orderBy,
  collection,
} from 'firebase/firestore';
import type { Event, NightclubProfile } from '@/types';
import { useClubs } from './use-clubs';


// Cache para perfis de clubes para evitar re-fetching desnecessário
const clubProfileCache = new Map<string, NightclubProfile>();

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

    const fetchEvents = async () => {
      setIsLoading(true);
      setError(null);

      // Pré-popular o cache com os clubes já carregados
      allClubs.forEach(club => clubProfileCache.set(club.id, club));

      try {
        const now = Timestamp.now();
        // Query for all future events, ordering by their event date
        const q = query(agendaCollectionGroup, where('date', '>=', now), orderBy('date', 'asc'));
        
        const querySnapshot = await getDocs(q);

        const fetchedEvents: Event[] = await Promise.all(
          querySnapshot.docs.map(async (eventDoc) => {
            const eventData = eventDoc.data() as Omit<Event, 'id'>;
            const clubProfileId = eventDoc.ref.parent.parent?.id;

            if (!clubProfileId) {
              return null;
            }

            let clubProfile: NightclubProfile | undefined = clubProfileCache.get(clubProfileId);

            if (!clubProfile) {
              const clubDocSnap = await getDocument(doc(firestore, 'nightclubProfiles', clubProfileId));
              if (clubDocSnap) {
                  clubProfile = { id: clubDocSnap.id, ...clubDocSnap } as NightclubProfile;
                  clubProfileCache.set(clubProfileId, clubProfile);
              }
            }
            
            if (!clubProfile) return null;

            // Contar eventos futuros para este clube (se necessário)
            const agendaSnapshot = await getDocs(query(collection(firestore, `nightclubProfiles/${clubProfileId}/agenda`), where('date', '>=', now)));
            const futureEventCount = agendaSnapshot.size;

            return {
              id: eventDoc.id,
              ...eventData,
              date: eventData.date, // Mantém o formato original
              lastUpdatedAt: eventData.lastUpdatedAt, // Mantém o formato original
              clubProfileId: clubProfile.id,
              clubName: clubProfile.name,
              clubSlug: clubProfile.slug,
              clubProfilePictureUrl: clubProfile.profilePictureUrl,
              clubIsVerified: clubProfile.verified || false,
              clubEventCount: futureEventCount,
            };
          })
        );
        
        const validEvents = fetchedEvents.filter((e): e is Event => e !== null);
        
        setEvents(validEvents);

      } catch (e: any) {
        console.error("Falha ao buscar eventos com collectionGroup:", e);
        setError(e);
      } finally {
        setIsLoading(false);
      }
    };

    fetchEvents();
  }, [agendaCollectionGroup, firestore, allClubs, areClubsLoading]);

  return { events, isLoading: isLoading || areClubsLoading, error };
}
