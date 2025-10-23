'use client';
import { useState, useEffect } from 'react';
import { useFirestore, useMemoFirebase } from '@/firebase';
import {
  collection,
  query,
  onSnapshot,
  FirestoreError,
  DocumentData,
  QuerySnapshot
} from 'firebase/firestore';
import type { DjProfile } from '@/types';

// Cache para perfis de DJ
const djProfileCache = new Map<string, DjProfile>();

export function useDjs() {
  const firestore = useFirestore();
  const [djs, setDjs] = useState<DjProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<FirestoreError | null>(null);

  const djsCollectionRef = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'djProfiles'));
  }, [firestore]);

  useEffect(() => {
    if (!djsCollectionRef) return;

    setIsLoading(true);
    const unsubscribe = onSnapshot(
      djsCollectionRef,
      (snapshot: QuerySnapshot<DocumentData>) => {
        const fetchedDjs = snapshot.docs.map(doc => {
            const data = { id: doc.id, ...doc.data() } as DjProfile;
            djProfileCache.set(doc.id, data);
            return data;
        });

        // Ordenação no lado do cliente
        fetchedDjs.sort((a, b) => {
            const aTime = a.lastEventUpdate ? new Date(a.lastEventUpdate.toString()).getTime() : 0;
            const bTime = b.lastEventUpdate ? new Date(b.lastEventUpdate.toString()).getTime() : 0;
            if (bTime !== aTime) return bTime - aTime;

            if (b.verified && !a.verified) return 1;
            if (!b.verified && a.verified) return -1;
            
            return (a.name || '').localeCompare(b.name || '');
        });

        setDjs(fetchedDjs);
        setIsLoading(false);
      },
      (err: FirestoreError) => {
        console.error("useDjs - Erro ao buscar perfis de DJ:", err);
        setError(err);
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [djsCollectionRef]);

  return { djs, isLoading, error };
}
