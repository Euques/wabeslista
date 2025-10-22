'use client';
import { useEffect, useState, useMemo } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, query, getDocs, orderBy } from 'firebase/firestore';
import type { DjProfile, Event } from '@/types';
import { getSafeDate } from '@/lib/utils';
import React from 'react';

interface DjListLoaderProps {
    children: (props: { djs: DjProfile[], isLoading: boolean }) => React.ReactNode;
}

export function DjListLoader({ children }: DjListLoaderProps) {
    const firestore = useFirestore();
    const [allDjs, setAllDjs] = useState<DjProfile[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const djsCollectionRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'djProfiles'));
    }, [firestore]);

    const { data: djs, isLoading: isDjsLoading } = useCollection<DjProfile>(djsCollectionRef);

     useEffect(() => {
        if (isDjsLoading || !djs || !firestore) return;

        const fetchEventsForAllDjs = async () => {
            setIsLoading(true);
            const now = new Date();
            const djsWithEventCounts = await Promise.all(
                djs.map(async (dj) => {
                    const agendaColRef = collection(firestore, `djProfiles/${dj.id}/agenda`);
                    const agendaQuery = query(agendaColRef, orderBy('date', 'asc'));
                    const snapshot = await getDocs(agendaQuery);
                    
                    const futureEvents = snapshot.docs
                        .map(doc => ({ ...doc.data() } as Event))
                        .filter(event => {
                            const eventDate = getSafeDate(event.date);
                            if (!eventDate) return false;
                            const eventEndTime = new Date(eventDate.getTime() + 6 * 60 * 60 * 1000); // Adiciona 6 horas
                            return eventEndTime >= now;
                        });

                    return { ...dj, events: futureEvents, verified: dj.verified ?? false };
                })
            );

            djsWithEventCounts.sort((a, b) => {
                const aEvents = a.events?.length || 0;
                const bEvents = b.events?.length || 0;
                if (bEvents !== aEvents) return bEvents - aEvents;
                if(b.verified && !a.verified) return 1;
                if(!b.verified && a.verified) return -1;
                return (b.name || '').localeCompare(a.name || '');
            });
            
            setAllDjs(djsWithEventCounts);
            setIsLoading(false);
        };

        fetchEventsForAllDjs();
    }, [djs, isDjsLoading, firestore]);

    return <>{children({ djs: allDjs, isLoading: isLoading || isDjsLoading })}</>;
}
