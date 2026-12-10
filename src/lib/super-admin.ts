'use client';

import { doc, getDoc, type Firestore } from 'firebase/firestore';
import type { User } from 'firebase/auth';

export const SUPER_ADMIN_EMAIL = 'euques@gmail.com';

/** Super admin da plataforma: o e-mail dono, a marca no login, ou a marca no perfil do clube (igual às regras). */
export async function isPlatformSuperAdmin(firestore: Firestore, user: User): Promise<boolean> {
    if (user.email === SUPER_ADMIN_EMAIL) return true;
    try {
        if ((await user.getIdTokenResult()).claims.isSuperAdmin) return true;
        return (await getDoc(doc(firestore, 'nightclubProfiles', user.uid))).data()?.isSuperAdmin === true;
    } catch {
        return false;
    }
}
