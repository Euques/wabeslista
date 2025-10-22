'use client';
import { useEffect, useState } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, getDocs, where } from 'firebase/firestore';
import type { DjProfile, Event } from '@/types';
import { getSafeDate } from '@/lib/utils';
import React from 'react';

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
                // 1. Fetch all DJ profiles
                const djsSnapshot = await getDocs(collection(firestore, 'djProfiles'));
                const djProfiles = djsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as DjProfile));
                 
                 const djEventCounts: { [key: string]: number } = {};
                 for (const dj of djProfiles) {
                    const agendaColRef = collection(firestore, `djProfiles/${dj.id}/agenda`);
                    const futureEventsQuery = query(agendaColRef, where('date', '>=', now));
                    const futureEventsSnapshot = await getDocs(futureEventsQuery);
                    djEventCounts[dj.id] = futureEventsSnapshot.size;
                 }


                // 2. Fetch future events for each DJ
                for (const dj of djProfiles) {
                    const agendaColRef = collection(firestore, `djProfiles/${dj.id}/agenda`);
                    const agendaQuery = query(agendaColRef, where('date', '>=', now));
                    const eventsSnapshot = await getDocs(agendaQuery);
                    
                    eventsSnapshot.forEach(eventDoc => {
                        const eventData = eventDoc.data() as Omit<Event, 'id'>;
                        events.push({
                            id: eventDoc.id,
                            ...eventData,
                            djName: dj.name,
                            djSlug: dj.slug,
                            djProfilePictureUrl: dj.profilePictureUrl,
                            djIsVerified: dj.verified || false,
                            djEventCount: djEventCounts[dj.id] || 0
                        });
                    });
                }
                
                // 3. Sort all collected events by date on the client side
                events.sort((a, b) => {
                    const dateA = getSafeDate(a.date)?.getTime() || 0;
                    const dateB = getSafeDate(b.date)?.getTime() || 0;
                    return dateA - dateB;
                });
                
                setAllEvents(events);

            } catch (error: any) {
                console.error("Failed to fetch events:", error);
                // Simple error handling, but we could emit a contextual error here if needed.
            } finally {
                setIsLoading(false);
            }
        };

        fetchAllEvents();
    }, [firestore]);

    return <>{children({ events: allEvents, isLoading })}</>;
}
