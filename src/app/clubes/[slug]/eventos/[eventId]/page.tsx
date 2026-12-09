import { collection, doc, getDoc, query, where, limit, getDocs } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { firebaseConfig } from '@/firebase/config';
import { generateSlug, isPlatformDomain } from '@/lib/utils';

const getFirestoreInstance = () => {
    if (!getApps().length) initializeApp(firebaseConfig);
    return getFirestore();
};

/**
 * Link curto do evento ("/obar/eventos/<id>", ou "/eventos/<id>" no domínio próprio):
 * leva ao endereço completo, com o nome do evento no final.
 */
export default async function EventShortLinkRedirect({ params }: { params: Promise<{ slug: string, eventId: string }> }) {
    const { slug, eventId } = await params;
    const firestore = getFirestoreInstance();

    // slug = slug do clube (domínio da plataforma) ou o domínio próprio (reescrito pelo middleware)
    const bySlug = query(collection(firestore, 'nightclubProfiles'), where('slug', '==', slug), limit(1));
    const byDomain = query(collection(firestore, 'nightclubProfiles'), where('customDomain', '==', slug), limit(1));
    const [slugSnap, domainSnap] = await Promise.all([getDocs(bySlug), getDocs(byDomain)]);
    const clubDoc = !slugSnap.empty ? slugSnap.docs[0] : domainSnap.docs[0];
    if (!clubDoc) redirect('/');

    const head = await headers();
    const host = (head.get('x-forwarded-host') ?? head.get('host') ?? '').split(':')[0];
    const base = isPlatformDomain(host) ? `/${clubDoc.data().slug}` : '';

    const eventSnap = await getDoc(doc(firestore, `nightclubProfiles/${clubDoc.id}/agenda`, eventId));
    if (eventSnap.exists()) {
        redirect(`${base}/eventos/${eventId}/${generateSlug(eventSnap.data().title)}`);
    }
    redirect(base || '/');
}
