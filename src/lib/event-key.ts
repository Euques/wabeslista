import { collection, doc, getDoc, getDocs, getFirestore, query, Timestamp, where } from 'firebase/firestore';
import { getApps, initializeApp } from 'firebase/app';
import { firebaseConfig } from '@/firebase/config';
import { eventKey, generateSlug, parseEventKey } from '@/lib/utils';

const db = () => {
    if (!getApps().length) initializeApp(firebaseConfig);
    return getFirestore();
};

/**
 * Acha a festa pelo endereço "nome-dia-mês". Procura as festas desse dia (no ano mais perto de hoje)
 * e escolhe a de mesmo nome; se o nome mudou depois de divulgar e só tem uma festa no dia, é ela.
 */
export async function findEventIdByKey(clubId: string, key: string): Promise<string | null> {
    const parsed = parseEventKey(key);
    if (!parsed) return null;
    const year = new Date().getFullYear();
    const now = Date.now();
    // Dia no horário de Brasília (UTC-3): das 03:00 UTC às 03:00 UTC do dia seguinte
    const days = [year, year + 1, year - 1]
        .map(y => Date.UTC(y, parsed.month - 1, parsed.day, 3))
        .filter(start => new Date(start - 3 * 3600 * 1000).getUTCDate() === parsed.day)
        .sort((a, b) => Math.abs(a - now) - Math.abs(b - now));
    const agenda = collection(db(), 'nightclubProfiles', clubId, 'agenda');
    for (const start of days) {
        const snap = await getDocs(query(agenda,
            where('date', '>=', Timestamp.fromMillis(start)),
            where('date', '<', Timestamp.fromMillis(start + 24 * 3600 * 1000))));
        if (snap.empty) continue;
        const docs = snap.docs.sort((a, b) => a.id.localeCompare(b.id));
        const same = docs.find(d => eventKey(String(d.data().title || ''), d.data().date) === key)
            || docs.find(d => generateSlug(String(d.data().title || '')).startsWith(parsed.name));
        if (same) return same.id;
        if (docs.length === 1) return docs[0].id;
    }
    return null;
}

/** Casa pelo slug ou pelo domínio próprio (o middleware passa o domínio no lugar do slug). */
export async function findClub(slugOrDomain: string): Promise<{ id: string; slug: string } | null> {
    const clubs = collection(db(), 'nightclubProfiles');
    const [bySlug, byDomain] = await Promise.all([
        getDocs(query(clubs, where('slug', '==', slugOrDomain))),
        getDocs(query(clubs, where('customDomain', '==', slugOrDomain))),
    ]);
    const d = bySlug.docs[0] || byDomain.docs[0];
    return d ? { id: d.id, slug: String(d.data().slug || '') } : null;
}

/** Endereço novo de uma festa (para os links antigos levarem até ele). null = festa não existe. */
export async function eventPathById(slugOrDomain: string, eventId: string, isPlatformHost: boolean): Promise<string | null> {
    const club = await findClub(slugOrDomain);
    if (!club) return null;
    const snap = await getDoc(doc(db(), 'nightclubProfiles', club.id, 'agenda', eventId));
    if (!snap.exists()) return null;
    const key = eventKey(String(snap.data().title || ''), snap.data().date);
    if (!key) return null;
    return `${isPlatformHost ? `/${club.slug}` : ''}/${key}`;
}
