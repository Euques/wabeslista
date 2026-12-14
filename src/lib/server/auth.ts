import 'server-only';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getAdminApp } from '@/firebase/server';

const SUPER_ADMIN_EMAIL = 'euques@gmail.com';

/** Conta de quem chama (passe de login enviado pelo navegador). Dá erro se for inválido ou vencido. */
export const verifyIdToken = (idToken: string): Promise<DecodedIdToken> => getAuth(getAdminApp()).verifyIdToken(idToken);

/** Conta no cabeçalho "Authorization: Bearer ...", ou null. */
export async function requestUser(req: Request): Promise<DecodedIdToken | null> {
    const idToken = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    return idToken ? verifyIdToken(idToken).catch(() => null) : null;
}

/** Super admin da plataforma (igual às regras do banco). */
export async function isSuperAdmin(user: DecodedIdToken): Promise<boolean> {
    if (user.email === SUPER_ADMIN_EMAIL || user.isSuperAdmin === true) return true;
    const own = await getFirestore(getAdminApp()).collection('nightclubProfiles').doc(user.uid).get();
    return own.data()?.isSuperAdmin === true;
}

/** Dono da casa (ou super admin). Gerente não: mexer com o dinheiro da casa é só do dono. */
export async function ownsClub(user: DecodedIdToken, clubId: string): Promise<boolean> {
    const snap = await getFirestore(getAdminApp()).collection('nightclubProfiles').doc(clubId).get();
    if (!snap.exists) return false;
    const admins = snap.data()?.adminUids as string[] | undefined;
    if (admins ? admins.includes(user.uid) : user.uid === clubId) return true;
    return isSuperAdmin(user);
}
