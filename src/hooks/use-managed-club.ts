'use client';

import { useCallback, useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { useFirestore, useUser } from '@/firebase';
import { isHostessAccount } from '@/lib/staff';
import type { NightclubProfile } from '@/types';

const ACTIVE_KEY = 'club-admin:active';
// Uma busca por conta, dividida entre cabeçalho, menu, rodapé e página
const cache = new Map<string, Promise<NightclubProfile[]>>();
const CHANGED_EVENT = 'club-admin:active-changed';

/**
 * Casas que a conta logada administra: as que têm a conta em "adminUids" (o super admin escolhe
 * o dono) e a casa antiga com o ID da própria conta (sem "adminUids" ou com a conta nela).
 * "clubId" é a casa ativa do painel (guardada no aparelho; troca pelo seletor). Sem casa nenhuma,
 * "clubId" é a própria conta: é onde o cadastro "Cadastre sua casa" cria a casa nova.
 */
export function useManagedClub() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const [clubs, setClubs] = useState<NightclubProfile[] | null>(null);
    const [activeId, setActiveId] = useState<string | null>(null);
    const [version, setVersion] = useState(0);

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
            const [byList, own] = await Promise.all([
                getDocs(query(collection(firestore, 'nightclubProfiles'), where('adminUids', 'array-contains', user.uid))).catch(() => null),
                getDoc(doc(firestore, 'nightclubProfiles', user.uid)).catch(() => null),
            ]);
            const map = new Map<string, NightclubProfile>();
            byList?.forEach(d => map.set(d.id, { ...(d.data() as NightclubProfile), id: d.id }));
            if (own?.exists()) {
                const data = own.data() as NightclubProfile & { adminUids?: string[] };
                // Casa antiga: continua da conta enquanto não tiver dono escolhido pelo super admin
                if (!data.adminUids || data.adminUids.includes(user.uid)) map.set(own.id, { ...data, id: own.id });
            }
            return [...map.values()].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        })());
        cache.get(user.uid)!.then(list => { if (!cancelled) setClubs(list); }).catch(() => { if (!cancelled) setClubs([]); });
        return () => { cancelled = true; };
    }, [user, isUserLoading, firestore, version]);

    const active = clubs?.find(c => c.id === activeId) || clubs?.[0] || null;

    const setActiveClub = useCallback((id: string) => {
        try { localStorage.setItem(ACTIVE_KEY, id); } catch { /* */ }
        window.dispatchEvent(new Event(CHANGED_EVENT));
        // As páginas do painel leem a casa ao abrir: recarrega para trocar tudo de uma vez
        window.location.reload();
    }, []);

    return {
        /** Conta logada (só depois de saber a casa ativa, para as páginas não lerem a casa errada) */
        user: clubs === null ? null : user,
        /** Casa ativa do painel (ou a própria conta, quando ainda não tem casa) */
        clubId: clubs === null ? null : active?.id || user?.uid || null,
        club: active,
        clubs: clubs || [],
        hasClub: !!active,
        isLoading: isUserLoading || (!!user && clubs === null),
        setActiveClub,
        refresh: () => { if (user) cache.delete(user.uid); setVersion(v => v + 1); },
    };
}
