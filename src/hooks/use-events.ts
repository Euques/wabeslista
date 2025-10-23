'use client';
import { useState, useEffect, useMemo } from 'react';
import { useFirestore, useMemoFirebase, FirestorePermissionError, errorEmitter, getDocuments } from '@/firebase';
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
        
        // Use the new getDocuments function for contextual error handling
        const querySnapshotDocs = await getDocuments(q);

        const fetchedEvents: Event[] = await Promise.all(
          querySnapshotDocs.map(async (eventDoc) => {
            const eventData = eventDoc as Omit<Event, 'id'>;
            // The parent of a doc in a collection group is the collection, its parent is the document.
            // This is fragile. A better way might be to store djProfileId in the event doc itself.
            const djProfileId = (eventDoc as any)._key?.path?.segments?.[1];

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
        // The error is now thrown by getDocuments and caught here, but also emitted globally.
        // We can still set a local error state if needed for the UI.
        const firebaseError = e as FirestoreError;
        if (firebaseError.code === 'permission-denied') {
            const contextualError = new FirestorePermissionError({
                operation: 'list',
                path: 'djProfiles/{djId}/agenda', // Representing the collection group path
            });
            setError(contextualError);
            // No need to emit here, getDocuments already did it.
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
