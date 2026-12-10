'use client';

import { collection, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, where, writeBatch, type Firestore } from 'firebase/firestore';
import { generateSlug } from '@/lib/utils';

/** Endereço livre a partir do nome (obar, obar-2, obar-3...). */
async function uniqueSlug(firestore: Firestore, base: string) {
    const root = base || 'casa';
    let slug = root;
    for (let i = 2; i < 50; i++) {
        const taken = await getDocs(query(collection(firestore, 'nightclubProfiles'), where('slug', '==', slug), limit(1)));
        if (taken.empty) return slug;
        slug = `${root}-${i}`;
    }
    return `${root}-${Date.now()}`;
}

/**
 * Super admin cria uma casa. Sem dono (ownerUid vazio), só o super admin administra
 * até escolher o dono. Volta o ID e o endereço da casa.
 */
export async function createClub(firestore: Firestore, name: string, owner?: { uid: string; email?: string }) {
    const slug = await uniqueSlug(firestore, generateSlug(name));
    const ref = doc(collection(firestore, 'nightclubProfiles'));
    await setDoc(ref, {
        id: ref.id,
        name,
        slug,
        email: owner?.email && owner.email.includes('@') ? owner.email : null,
        adminUids: owner ? [owner.uid] : [],
        bio: '', address: '', location: '', tags: [], whatsapp: '', customDomain: '',
        socials: {},
        profilePictureUrl: `https://avatar.vercel.sh/${slug}.png`,
        coverPhotoUrl: `https://picsum.photos/seed/${slug}/1200/400`,
        createdAt: serverTimestamp(),
        verified: false,
        isSuperAdmin: false,
        isActive: true,
    });
    return { id: ref.id, slug };
}

/** Super admin troca quem administra a casa (lista vazia: fica sem dono). */
export async function setClubOwners(firestore: Firestore, clubId: string, admins: string[]) {
    await updateDoc(doc(firestore, 'nightclubProfiles', clubId), { adminUids: admins });
    // Acessos da portaria guardam a cópia dos administradores (é o que libera a lista para o dono)
    const snap = await getDocs(query(collection(firestore, 'staffAccess'), where('clubId', '==', clubId))).catch(() => null);
    if (!snap || snap.empty) return;
    const batch = writeBatch(firestore);
    snap.forEach(d => batch.update(d.ref, { adminUids: admins }));
    await batch.commit().catch(() => {});
}
