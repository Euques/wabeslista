'use client';
import { useEffect, useState } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, getDocs } from 'firebase/firestore';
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

            const djsSnapshot = await getDocs(query(collection(firestore, 'djProfiles')));
            
            for (const djDoc of djsSnapshot.docs) {
                const dj = { id: djDoc.id, ...djDoc.data() } as DjProfile;
                const agendaColRef = collection(firestore, `djProfiles/${dj.id}/agenda`);
                const agendaSnapshot = await getDocs(agendaColRef);

                agendaSnapshot.docs.forEach(eventDoc => {
                    const event = { id: eventDoc.id, ...eventDoc.data() } as Event;
                    const eventDate = getSafeDate(event.date);

                    // Check if event is in the future AND has a flyerUrl
                    if (eventDate && event.flyerUrl) {
                        const eventEndTime = new Date(eventDate.getTime() + 6 * 60 * 60 * 1000);
                        if (eventEndTime >= now) {
                            events.push({ 
                                ...event,
                                djName: dj.name,
                                djSlug: dj.slug,
                                djProfilePictureUrl: dj.profilePictureUrl,
                                djIsVerified: dj.verified || false
                            });
                        }
                    }
                });
            }

            // Sort events by date, earliest first
            events.sort((a, b) => {
                const dateA = getSafeDate(a.date)?.getTime() || 0;
                const dateB = getSafeDate(b.date)?.getTime() || 0;
                return dateA - dateB;
            });
            
            setAllEvents(events);
            setIsLoading(false);
        };

        fetchAllEvents();
    }, [firestore]);

    return <>{children({ events: allEvents, isLoading })}</>;
}
