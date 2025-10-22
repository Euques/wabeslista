'use client';
import { useEffect, useState } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, getDocs, collectionGroup, where, orderBy } from 'firebase/firestore';
import type { DjProfile, Event } from '@/types';
import { getSafeDate } from '@/lib/utils';
import React from 'react';
import { FirestorePermissionError } from '@/firebase/errors';
import { errorEmitter } from '@/firebase/error-emitter';

interface EventListLoaderProps {
    children: (props: { events: Event[], isLoading: boolean }) => React.ReactNode;
}

export function EventListLoader({ children }: EventListLoaderProps) {
    const firestore = useFirestore();
    const [allEvents, setAllEvents] = useState<Event[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (!firestore) return;

        const fetchAllEvents = async () => {
            setIsLoading(true);
            const now = new Date();
            let events: Event[] = [];

            try {
                // 1. Fetch all DJ profiles to get their details
                const djsSnapshot = await getDocs(query(collection(firestore, 'djProfiles')));
                const djsMap = new Map<string, DjProfile>();
                djsSnapshot.docs.forEach(doc => {
                    djsMap.set(doc.id, { id: doc.id, ...doc.data() } as DjProfile);
                });

                // 2. Fetch all future events from the 'agenda' collection group
                const agendaQuery = query(
                    collectionGroup(firestore, 'agenda'),
                    where('date', '>=', now)
                );
                
                const agendaSnapshot = await getDocs(agendaQuery);

                // 3. Process events and enrich them with DJ data
                agendaSnapshot.docs.forEach(eventDoc => {
                    const event = { id: eventDoc.id, ...eventDoc.data() } as Event;
                    const dj = djsMap.get(event.djProfileId);
                    
                    if (dj) {
                         events.push({ 
                            ...event,
                            djName: dj.name,
                            djSlug: dj.slug,
                            djProfilePictureUrl: dj.profilePictureUrl,
                            djIsVerified: dj.verified || false
                        });
                    }
                });

                // 4. Sort events by date on the client side
                events.sort((a, b) => {
                    const dateA = getSafeDate(a.date)?.getTime() || 0;
                    const dateB = getSafeDate(b.date)?.getTime() || 0;
                    return dateA - dateB;
                });
                
                setAllEvents(events);

            } catch (error: any) {
                console.error("Failed to fetch events:", error);
                if (error.code === 'permission-denied') {
                    const contextualError = new FirestorePermissionError({
                        operation: 'list',
                        path: 'agenda (collection group)',
                    });
                    errorEmitter.emit('permission-error', contextualError);
                }
            } finally {
                setIsLoading(false);
            }
        };

        fetchAllEvents();
    }, [firestore]);

    return <>{children({ events: allEvents, isLoading })}</>;
}
