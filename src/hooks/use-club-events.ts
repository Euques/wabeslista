'use client';
import { useState, useEffect, useMemo } from 'react';
import { useFirestore, useMemoFirebase, errorEmitter, FirestorePermissionError } from '@/firebase';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  where,
  Timestamp,
  type FirestoreError,
} from 'firebase/firestore';
import type { Event } from '@/types';
import { EVENT_QUERY_LOOKBACK_MS, isEventOver } from '@/lib/utils';

/**
 * Próximas festas da casa em tempo real: só as que ainda não terminaram (as que estão rolando entram).
 * O corte é refeito a cada minuto, então uma festa que termina com a página aberta sai da lista e da contagem.
 */
export function useClubEvents(clubId: string | null | undefined) {
  const firestore = useFirestore();
  const [allEvents, setAllEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const clubAgendaQuery = useMemoFirebase(() => {
    if (!firestore || !clubId) return null;
    // A partir de ontem: festas que viram a noite ainda entram; o histórico antigo não é baixado
    return query(
      collection(firestore, 'nightclubProfiles', clubId, 'agenda'),
      where('date', '>=', Timestamp.fromMillis(Date.now() - EVENT_QUERY_LOOKBACK_MS)),
      orderBy('date', 'asc')
    );
  }, [firestore, clubId]);

  useEffect(() => {
    if (!clubAgendaQuery) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const unsubscribe = onSnapshot(
      clubAgendaQuery,
      (snapshot) => {
        setAllEvents(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Event)));
        setIsLoading(false);
        setError(null);
      },
      (err: FirestoreError) => {
        const contextualError = new FirestorePermissionError({
          operation: 'list',
          path: `nightclubProfiles/${clubId}/agenda`,
        });
        setError(contextualError);
        setIsLoading(false);
        errorEmitter.emit('permission-error', contextualError);
      }
    );

    return () => unsubscribe();
  }, [clubAgendaQuery, clubId]);

  // Eventos antigos sem término: início + 5h (regra do isEventOver)
  const events = useMemo(() => allEvents.filter((event) => !isEventOver(event, now)), [allEvents, now]);

  return { events, isLoading, error };
}
