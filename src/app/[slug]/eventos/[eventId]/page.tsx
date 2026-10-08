
import { collection, doc, getDoc, query, where, limit, getDocs, Timestamp } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import { redirect } from 'next/navigation';
import { generateSlug } from '@/lib/utils';

const getFirestoreInstance = () => {
    if (!getApps().length) initializeApp(firebaseConfig);
    return getFirestore();
}

export default async function EventRedirectPage({ params }: { params: Promise<{ slug: string, eventId: string }> }) {
    const { slug, eventId } = await params;
    const firestore = getFirestoreInstance();
    
    // Busca o perfil para garantir que o slug/domínio é válido
    const q = query(collection(firestore, 'nightclubProfiles'), where('slug', '==', slug), limit(1));
    const domainQ = query(collection(firestore, 'nightclubProfiles'), where('customDomain', '==', slug), limit(1));
    const [slugSnap, domainSnap] = await Promise.all([getDocs(q), getDocs(domainQ)]);
    const clubDoc = !slugSnap.empty ? slugSnap.docs[0] : domainSnap.docs[0];

    if (!clubDoc) redirect('/');

    // Busca o título do evento para gerar o slug da URL final
    const eventRef = doc(firestore, `nightclubProfiles/${clubDoc.id}/agenda`, eventId);
    const eventSnap = await getDoc(eventRef);
    
    if (eventSnap.exists()) {
        const titleSlug = generateSlug(eventSnap.data().title);
        redirect(`/${slug}/eventos/${eventId}/${titleSlug}`);
    }

    redirect(`/${slug}`);
}
