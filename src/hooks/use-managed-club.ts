'use client';

import { useCallback, useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { useFirestore, useUser } from '@/firebase';
import { isHostessAccount } from '@/lib/staff';
import { isPlatformSuperAdmin } from '@/lib/super-admin';
import type { NightclubProfile } from '@/types';

const ACTIVE_KEY = 'club-admin:active';
/** Casa que o super admin abriu pelo painel dele (entra como se fosse o dono) */
const SUPPORT_KEY = 'club-admin:super';
// Uma busca por conta, dividida entre cabeçalho, menu, rodapé e página
const cache = new Map<string, Promise<ManagedClub[]>>();

/** Casa administrada e como: dono (escolhido pelo super admin ou quem a criou) ou gerente (escolhido pelo dono). */
export type ManagedClub = NightclubProfile & { myRole: 'owner' | 'manager'; viaSuperAdmin?: boolean };

/** Super admin: abre o painel de qualquer casa como se fosse o dono (vale neste aparelho até sair). */
export function openClubAsSuperAdmin(clubId: string) {
    try {
        localStorage.setItem(SUPPORT_KEY, clubId);
        localStorage.setItem(ACTIVE_KEY, clubId);
    } catch { /* */ }
    cache.clear();
    window.location.href = '/admin/painel-de-controle';
}

/** Super admin sai do painel da casa que tinha aberto. */
export function leaveSuperAdminClub() {
    try {
        localStorage.removeItem(SUPPORT_KEY);
        localStorage.removeItem(ACTIVE_KEY);
    } catch { /* */ }
    cache.clear();
    window.location.href = '/super-admin/painel';
}
const CHANGED_EVENT = 'club-admin:active-changed';

/**
 * Super admin "coringa": ao abrir a página de uma casa, o painel passa a ser o dela (como se fosse
 * o dono), sem recarregar. Não faz nada se já for a casa ativa.
 */
export function followClubAsSuperAdmin(clubId: string) {
    try {
        if (localStorage.getItem(SUPPORT_KEY) === clubId && localStorage.getItem(ACTIVE_KEY) === clubId) return;
        localStorage.setItem(SUPPORT_KEY, clubId);
        localStorage.setItem(ACTIVE_KEY, clubId);
    } catch { return; }
    cache.clear();
    window.dispatchEvent(new Event(CHANGED_EVENT));
}

/**
 * Casas que a conta logada administra: as que têm a conta em "adminUids" (o super admin escolhe
 * o dono) e a casa antiga com o ID da própria conta (sem "adminUids" ou com a conta nela).
 * "clubId" é a casa ativa do painel (guardada no aparelho; troca pelo seletor). Sem casa nenhuma,
 * "clubId" é a própria conta: é onde o cadastro "Cadastre sua casa" cria a casa nova.
 */
export function useManagedClub() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const [clubs, setClubs] = useState<ManagedClub[] | null>(null);
    const [activeId, setActiveId] = useState<string | null>(null);
    const [version, setVersion] = useState(0);

    useEffect(() => {
        try { setActiveId(localStorage.getItem(ACTIVE_KEY)); } catch { /* sem localStorage */ }
        // Casa trocada (ex.: super admin abriu outra casa): relê a casa ativa e a lista
        const onChange = () => { try { setActiveId(localStorage.getItem(ACTIVE_KEY)); } catch { /* */ } setVersion(v => v + 1); };
        window.addEventListener(CHANGED_EVENT, onChange);
        return () => window.removeEventListener(CHANGED_EVENT, onChange);
    }, []);

    useEffect(() => {
        if (isUserLoading) return;
        if (!user || !firestore || isHostessAccount(user.email)) { setClubs([]); return; }
        let cancelled = false;
        if (!cache.has(user.uid)) cache.set(user.uid, (async () => {
            const [byList, own, account] = await Promise.all([
                getDocs(query(collection(firestore, 'nightclubProfiles'), where('adminUids', 'array-contains', user.uid))).catch(() => null),
                getDoc(doc(firestore, 'nightclubProfiles', user.uid)).catch(() => null),
                getDoc(doc(firestore, 'accounts', user.uid)).catch(() => null),
            ]);
            const map = new Map<string, ManagedClub>();
            byList?.forEach(d => map.set(d.id, { ...(d.data() as NightclubProfile), id: d.id, myRole: 'owner' }));
            if (own?.exists()) {
                const data = own.data() as NightclubProfile & { adminUids?: string[] };
                // Casa antiga: continua da conta enquanto não tiver dono escolhido pelo super admin
                if (!data.adminUids || data.adminUids.includes(user.uid)) map.set(own.id, { ...data, id: own.id, myRole: 'owner' });
            }
            // Casas em que é gerente (a conta guarda quais; confere se o dono ainda não tirou)
            const managerOf = ((account?.data()?.managerOf as string[] | undefined) || []).filter(id => !map.has(id));
            await Promise.all(managerOf.map(async id => {
                const [isManager, club] = await Promise.all([
                    getDoc(doc(firestore, 'nightclubProfiles', id, 'managers', user.uid)).then(d => d.exists()).catch(() => false),
                    getDoc(doc(firestore, 'nightclubProfiles', id)).catch(() => null),
                ]);
                if (isManager && club?.exists()) map.set(id, { ...(club.data() as NightclubProfile), id, myRole: 'manager' });
            }));
            // Super admin com uma casa aberta pelo painel dele: entra como dono
            let supportId: string | null = null;
            try { supportId = localStorage.getItem(SUPPORT_KEY); } catch { /* */ }
            if (supportId && !map.has(supportId) && await isPlatformSuperAdmin(firestore, user)) {
                const club = await getDoc(doc(firestore, 'nightclubProfiles', supportId)).catch(() => null);
                if (club?.exists()) map.set(supportId, { ...(club.data() as NightclubProfile), id: supportId, myRole: 'owner', viaSuperAdmin: true });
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
        /** Como a conta administra a casa ativa: dono ou gerente */
        role: active?.myRole ?? null,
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
