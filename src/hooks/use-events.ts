'use client';
import { useState, useEffect, useMemo } from 'react';
import { useFirestore, useMemoFirebase, FirestorePermissionError, errorEmitter } from '@/firebase';
import {
  collection,
  collectionGroup,
  query,
  where,
  getDocs,
  Timestamp,
  doc,
  getDoc,
  type FirestoreError,
} from 'firebase/firestore';
import type { Event, DjProfile } from '@/types';
import { getSafeDate } from '@/lib/utils';

// Cache for DJ profiles to avoid re-fetching
const djProfileCache = new Map<string, DjProfile>();

export function useEvents() {
  const firestore = useFirestore();
  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const agendaCollectionGroup = useMemoFirebase(() => {
    if (!firestore) return null;
    // This is a collection group query. It queries all 'agenda' collections.
    return collectionGroup(firestore, 'agenda');
  }, [firestore]);

  useEffect(() => {
    if (!agendaCollectionGroup || !firestore) {
      return;
    }

    const fetchEvents = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const now = Timestamp.now();
        // Query all future events from all 'agenda' subcollections
        const q = query(agendaCollectionGroup, where('date', '>=', now));
        const querySnapshot = await getDocs(q);

        const fetchedEvents: Event[] = await Promise.all(
          querySnapshot.docs.map(async (eventDoc) => {
            const eventData = eventDoc.data() as Omit<Event, 'id'>;
            const djProfileId = eventDoc.ref.parent.parent?.id;

            if (!djProfileId) {
              return null;
            }

            let djProfile: DjProfile | undefined = djProfileCache.get(djProfileId);

            if (!djProfile) {
              const djDocRef = doc(firestore, 'djProfiles', djProfileId);
              const djDocSnap = await getDoc(djDocRef);
              if (djDocSnap.exists()) {
                djProfile = { id: djDocSnap.id, ...djDocSnap.data() } as DjProfile;
                djProfileCache.set(djProfileId, djProfile);
              }
            }
            
            if (!djProfile) return null;

            // Fetch event count for the DJ if not already cached in a reasonable timeframe
            // For simplicity in this hook, we will just pass basic DJ info.
            // A more complex implementation could also fetch event counts here.

            return {
              id: eventDoc.id,
              ...eventData,
              djProfileId: djProfile.id,
              djName: djProfile.name,
              djSlug: djProfile.slug,
              djProfilePictureUrl: djProfile.profilePictureUrl,
              djIsVerified: djProfile.verified || false,
            };
          })
        );
        
        // Filter out nulls and sort by date
        const validEvents = fetchedEvents.filter((e): e is Event => e !== null);
        validEvents.sort((a, b) => {
            const dateA = getSafeDate(a.date)?.getTime() || 0;
            const dateB = getSafeDate(b.date)?.getTime() || 0;
            return dateA - dateB;
        });

        setEvents(validEvents);

      } catch (e: any) {
        console.error("Failed to fetch events with collectionGroup query:", e);
        const firebaseError = e as FirestoreError;
        // Check if it's a permission error
        if (firebaseError.code === 'permission-denied') {
            const contextualError = new FirestorePermissionError({
                operation: 'list',
                path: 'djProfiles/{djId}/agenda', // Representing the collection group path
            });
            setError(contextualError);
            errorEmitter.emit('permission-error', contextualError);
        } else {
            setError(e);
        }
      } finally {
        setIsLoading(false);
      }
    };

    fetchEvents();
  }, [agendaCollectionGroup, firestore]);

  return { events, isLoading, error };
}
