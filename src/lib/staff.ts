'use client';

import { getApp, getApps, initializeApp } from 'firebase/app';
import { createUserWithEmailAndPassword, getAuth, inMemoryPersistence, setPersistence, signOut } from 'firebase/auth';
import { firebaseConfig } from '@/firebase/config';

/** Login da hostess: letras minúsculas, números, ponto, hífen e sublinhado (3 a 30). */
export const HOSTESS_LOGIN_RE = /^[a-z0-9._-]{3,30}$/;

export function normalizeHostessLogin(value: string) {
    return value.trim().toLowerCase();
}

/**
 * E-mail interno (nunca recebe mensagens) usado no Firebase Auth para o login da hostess.
 * Inclui o ID do clube, então o mesmo login pode existir em clubes diferentes.
 */
export const HOSTESS_EMAIL_DOMAIN = 'hostess.club.wabes.com.br';

export function hostessEmail(login: string, clubId: string) {
    return `${normalizeHostessLogin(login)}.${clubId.toLowerCase()}@${HOSTESS_EMAIL_DOMAIN}`;
}

/** Conta criada pelo admin para a portaria (login e senha). */
export function isHostessAccount(email?: string | null) {
    return !!email && email.toLowerCase().endsWith(`@${HOSTESS_EMAIL_DOMAIN}`);
}

/**
 * Cria a conta da hostess numa instância secundária do Firebase, para o admin
 * continuar logado na principal. Retorna o UID da nova conta.
 */
export async function createHostessAccount(login: string, password: string, clubId: string): Promise<string> {
    const name = 'hostess-admin';
    const app = getApps().some(a => a.name === name) ? getApp(name) : initializeApp(firebaseConfig, name);
    const auth = getAuth(app);
    // Não guarda essa sessão no aparelho do admin
    await setPersistence(auth, inMemoryPersistence);
    const cred = await createUserWithEmailAndPassword(auth, hostessEmail(login, clubId), password);
    const uid = cred.user.uid;
    await signOut(auth);
    return uid;
}
