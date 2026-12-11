'use client';

import { useCallback, useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { useFirestore, useUser } from '@/firebase';
import { isHostessAccount } from '@/lib/staff';
import type { NightclubProfile } from '@/types';

const ACTIVE_KEY = 'producer:active';
const CHANGED_EVENT = 'producer:active-changed';
// Uma busca por conta, dividida entre menu e páginas
const cache = new Map<string, Promise<NightclubProfile[]>>();

/** Esquece as casas guardadas (depois de aceitar um convite ou sair de uma casa). */
export function clearProducerCache(uid?: string) {
    if (uid) cache.delete(uid); else cache.clear();
}

/**
 * Casas em que a conta logada é produtora: a conta guarda quais (producerOf) e cada uma é
 * conferida em nightclubProfiles/{id}/producers/{uid} (o dono pode ter tirado).
 * "clubId" é a casa ativa da área do produtor (guardada no aparelho; troca pelo seletor).
 */
export function useProducerClub() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const [clubs, setClubs] = useState<NightclubProfile[] | null>(null);
    const [activeId, setActiveId] = useState<string | null>(null);

    useEffect(() => {
        try { setActiveId(localStorage.getItem(ACTIVE_KEY)); } catch { /* sem localStorage */ }
        const onChange = () => { try { setActiveId(localStorage.getItem(ACTIVE_KEY)); } catch { /* */ } };
        window.addEventListener(CHANGED_EVENT, onChange);
        return () => window.removeEventListener(CHANGED_EVENT, onChange);
    }, []);

    useEffect(() => {
        if (isUserLoading) return;
        if (!user || !firestore || isHostessAccount(user.email)) { setClubs([]); return; }
        let cancelled = false;
        if (!cache.has(user.uid)) cache.set(user.uid, (async () => {
            const account = await getDoc(doc(firestore, 'accounts', user.uid)).catch(() => null);
            const ids = [...new Set((account?.data()?.producerOf as string[] | undefined) || [])];
            const found = await Promise.all(ids.map(async id => {
                const [isProducer, club] = await Promise.all([
                    getDoc(doc(firestore, 'nightclubProfiles', id, 'producers', user.uid)).then(d => d.exists()).catch(() => false),
                    getDoc(doc(firestore, 'nightclubProfiles', id)).catch(() => null),
                ]);
                return isProducer && club?.exists() ? { ...(club.data() as NightclubProfile), id } : null;
            }));
            return found.filter((c): c is NightclubProfile => !!c).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        })());
        cache.get(user.uid)!.then(list => { if (!cancelled) setClubs(list); }).catch(() => { if (!cancelled) setClubs([]); });
        return () => { cancelled = true; };
    }, [user, isUserLoading, firestore]);

    const active = clubs?.find(c => c.id === activeId) || clubs?.[0] || null;

    const setActiveClub = useCallback((id: string) => {
        try { localStorage.setItem(ACTIVE_KEY, id); } catch { /* */ }
        window.dispatchEvent(new Event(CHANGED_EVENT));
    }, []);

    return {
        user: clubs === null ? null : user,
        clubId: active?.id ?? null,
        club: active,
        clubs: clubs || [],
        isProducer: !!active,
        isLoading: isUserLoading || (!!user && clubs === null),
        setActiveClub,
    };
}
