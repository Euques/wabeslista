'use client';

import { collection, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, where, type Firestore } from 'firebase/firestore';
import { useDoc, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { isHostessAccount } from '@/lib/staff';

/**
 * Papéis das contas. Cada conta tem um só papel, guardado em "accounts/{uid}":
 * - owner:    dono de casa (cadastro pelo domínio da plataforma, "Cadastre sua casa");
 * - staff:    hostess da portaria (conta criada pelo dono, e-mail interno @hostess...);
 * - client:   cliente com conta (criada na página da casa): vê as próprias listas;
 * - promoter: promoter ligado a um clube pelo convite do dono: vê os próprios números.
 * Conta antiga sem documento é tratada como dono (era o único tipo de cadastro).
 * Quem muda o papel depois é o super admin (página "Contas"); o promoter entra pelo convite.
 * Cliente, hostess e promoter não conseguem criar perfil de clube (regras do banco).
 */
export type AccountRole = 'owner' | 'staff' | 'client' | 'promoter';

export interface Account {
    id: string;
    role: AccountRole;
    email?: string;
    name?: string;
    /** Apelido e foto do perfil (topo do menu) */
    nickname?: string;
    photo?: string;
    /** WhatsApp só com números, já com o 55: "5511912345678" */
    whatsapp?: string;
    /** Data de nascimento "AAAA-MM-DD" */
    birthDate?: string;
    /** Casas em que é gerente (escolhido pelo dono) */
    managerOf?: string[];
    /** Casas em que a conta é produtora (a confirmação fica em nightclubProfiles/{id}/producers/{uid}) */
    producerOf?: string[];
    /** Promoter em várias casas: { clubId: código do promoter } */
    promoterOf?: Record<string, string>;
    /** (antigo) Promoter de uma casa só: clube e código */
    clubId?: string;
    promoterId?: string;
    createdAt?: unknown;
}

/** Casas em que a conta é promoter (as novas, por casa, e a antiga de conta "promoter"). */
export function promoterLinks(account?: Account | null): { clubId: string; promoterId: string }[] {
    if (!account) return [];
    const map = new Map(Object.entries(account.promoterOf || {}));
    if (account.role === 'promoter' && account.clubId && account.promoterId && !map.has(account.clubId)) map.set(account.clubId, account.promoterId);
    return [...map.entries()].map(([clubId, promoterId]) => ({ clubId, promoterId }));
}

export const ROLE_LABELS: Record<AccountRole, string> = {
    owner: 'Dono de casa',
    staff: 'Hostess',
    client: 'Cliente',
    promoter: 'Promoter',
};

/**
 * Registra o papel da conta, se ainda não tiver (nunca troca um papel existente).
 * Conta que já existe sem e-mail guardado ganha o e-mail (aparece na página "Contas").
 */
export async function ensureAccountRole(
    firestore: Firestore,
    uid: string,
    role: 'owner' | 'client',
    info: { email?: string | null; name?: string } = {},
): Promise<Account | null> {
    try {
        const ref = doc(firestore, 'accounts', uid);
        const snap = await getDoc(ref);
        const email = info.email || undefined; // igual ao do login (as regras comparam)
        if (snap.exists()) {
            const data = snap.data() as Account;
            if (email && !data.email) await updateDoc(ref, { email }).catch(() => {});
            return { ...data, id: uid, email: data.email || email };
        }
        const name = info.name?.trim().slice(0, 60);
        await setDoc(ref, {
            role,
            createdAt: serverTimestamp(),
            ...(email ? { email } : {}),
            ...(name && name.length >= 2 ? { name } : {}),
        });
        return { id: uid, role, email, name };
    } catch {
        // Sem permissão (regras ainda não publicadas) ou sem rede: tenta de novo no próximo login
        return null;
    }
}

/** Papel da conta logada (sem documento = cliente, o padrão de todo mundo; e-mail interno = hostess).
 *  Quem administra casa sai de useManagedClub, não deste papel. */
export function useAccount() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const ref = useMemoFirebase(
        () => (firestore && user && !isHostessAccount(user.email) ? doc(firestore, 'accounts', user.uid) : null),
        [firestore, user],
    );
    const { data, isLoading } = useDoc<Omit<Account, 'id'>>(ref);
    const loading = isUserLoading || (!!ref && isLoading);
    const role: AccountRole | null = !user ? null
        : isHostessAccount(user.email) ? 'staff'
        : loading ? null
        : (data?.role as AccountRole) || 'client';
    // Ao sair da conta, o documento antigo ainda chega por um instante com o user já nulo: sem user, sem conta
    return { user, account: data && user ? ({ ...data, id: user.uid } as Account) : null, role, isLoading: loading };
}

/** A conta administra alguma casa (a casa antiga com o ID dela, dona por adminUids ou gerente)? */
export async function managesAnyClub(firestore: Firestore, uid: string, managerOf?: string[]): Promise<boolean> {
    if (managerOf?.length) return true;
    try {
        if ((await getDoc(doc(firestore, 'nightclubProfiles', uid))).exists()) return true;
        return !(await getDocs(query(collection(firestore, 'nightclubProfiles'), where('adminUids', 'array-contains', uid), limit(1)))).empty;
    } catch {
        return false;
    }
}

/** Para onde a conta vai depois de entrar. */
export function homeForRole(role: AccountRole | null | undefined): string {
    if (role === 'promoter') return '/promoter';
    if (role === 'client') return '/';
    if (role === 'staff') return '/portaria';
    return '/admin/painel-de-controle';
}
