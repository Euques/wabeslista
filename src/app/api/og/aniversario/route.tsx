import { doc, getDoc, getFirestore } from 'firebase/firestore';
import { getApps, initializeApp } from 'firebase/app';
import { firebaseConfig } from '@/firebase/config';
import { ogDateCard, ogEvent, ogList } from '@/lib/og';
import { loadClubLogo, loadImageBuffer } from '@/lib/club-app-images';
import { jpegResponse, renderOgCard } from '@/lib/og-card';
import type { NightclubProfile } from '@/types';

/**
 * Prévia (1200×630) do link de uma lista de aniversário, no estilo da TV:
 * foto do aniversariante, "BDAY" e o nome, a festa com a data e a casa.
 * A foto fica no documento da lista como data URL, então não serve direto como og:image.
 */
export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const clubId = searchParams.get('c') ?? '';
    const eventId = searchParams.get('e') ?? '';
    const listId = searchParams.get('l') ?? '';
    if (!clubId || !eventId || !listId) return new Response('Not found', { status: 404 });

    if (!getApps().length) initializeApp(firebaseConfig);
    const [event, list, clubSnap] = await Promise.all([
        ogEvent(clubId, eventId),
        ogList(clubId, eventId, listId),
        getDoc(doc(getFirestore(), 'nightclubProfiles', clubId)).catch(() => null),
    ]);
    if (!event || !list || list.type !== 'birthday' || !list.birthday?.name) {
        return new Response('Not found', { status: 404 });
    }
    const club = clubSnap?.exists() ? (clubSnap.data() as NightclubProfile) : null;
    const [photo, flyer, logo, cover] = await Promise.all([
        loadImageBuffer(list.birthday.photo),
        loadImageBuffer(event.flyerUrl),
        club ? loadClubLogo(club) : Promise.resolve(null),
        loadImageBuffer(club?.coverPhotoUrl),
    ]);

    const jpg = await renderOgCard({
        image: photo || flyer,
        imageMode: photo ? 'circle' : 'inside',
        background: cover || flyer || photo, // capa da casa: o mesmo tom em todos os links
        kicker: 'Aniversário',
        headline: 'Bday',
        title: list.birthday.name,
        subtitle: event.title,
        date: ogDateCard(event.date),
        badges: [{ text: 'Coloque seu nome na lista', strong: true }],
        ...(club ? { club: { logo, name: club.name, location: club.location } } : {}),
    });
    return jpegResponse(jpg, 600);
}
