'use client';

import { doc, getDoc, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore';

/**
 * Papéis das contas. Cada conta tem um só papel, guardado em "accounts/{uid}" e que só o
 * super admin pode mudar depois de criado (regras do banco):
 * - owner:    dono de casa (cadastro só pelo domínio da plataforma, "Cadastre sua casa");
 * - staff:    hostess da portaria (conta criada pelo dono, e-mail interno @hostess...);
 * - client:   cliente com conta (futuro: "Minhas listas", notificações pessoais);
 * - promoter: promoter com acesso aos próprios números (futuro).
 * Conta antiga sem documento é tratada como dono (era o único tipo de cadastro).
 * Cliente, hostess e promoter não conseguem criar perfil de clube.
 */
export type AccountRole = 'owner' | 'staff' | 'client' | 'promoter';

/** Registra o papel da conta, se ainda não tiver (nunca troca um papel existente). */
export async function ensureAccountRole(firestore: Firestore, uid: string, role: AccountRole): Promise<void> {
    try {
        const ref = doc(firestore, 'accounts', uid);
        if ((await getDoc(ref)).exists()) return;
        await setDoc(ref, { role, createdAt: serverTimestamp() });
    } catch {
        // Sem permissão (regras ainda não publicadas) ou sem rede: tenta de novo no próximo login
    }
}
