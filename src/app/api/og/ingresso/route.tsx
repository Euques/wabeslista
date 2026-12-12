import { doc, getDoc, getFirestore } from 'firebase/firestore';
import { getApps, initializeApp } from 'firebase/app';
import { firebaseConfig } from '@/firebase/config';
import { ogDateCard, ogEvent, ogList } from '@/lib/og';
import { loadClubLogo, loadImageBuffer } from '@/lib/club-app-images';
import { jpegResponse, renderOgCard } from '@/lib/og-card';
import type { Guest, NightclubProfile } from '@/types';

/**
 * Prévia (1200×630) do link de um ingresso (QR code de um nome na lista), no estilo da TV:
 * foto da pessoa (ou de quem colocou o nome), "INGRESSO" e o nome, a festa com a data e a casa.
 */
export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const clubId = searchParams.get('c') ?? '';
    const eventId = searchParams.get('e') ?? '';
    const listId = searchParams.get('l') ?? '';
    const guestId = searchParams.get('g') ?? '';
    if (!clubId || !eventId || !listId || !guestId) return new Response('Not found', { status: 404 });

    if (!getApps().length) initializeApp(firebaseConfig);
    const db = getFirestore();
    const [event, list, clubSnap, guestSnap] = await Promise.all([
        ogEvent(clubId, eventId),
        ogList(clubId, eventId, listId),
        getDoc(doc(db, 'nightclubProfiles', clubId)).catch(() => null),
        getDoc(doc(db, 'nightclubProfiles', clubId, 'agenda', eventId, 'guestLists', listId, 'guests', guestId)).catch(() => null),
    ]);
    const guest = guestSnap?.exists() ? (guestSnap.data() as Guest) : null;
    if (!event || !list || !guest?.name) return new Response('Not found', { status: 404 });

    const club = clubSnap?.exists() ? (clubSnap.data() as NightclubProfile) : null;
    const birthdayPhoto = list.type === 'birthday' ? list.birthday?.photo : undefined;
    const [photo, flyer, logo, cover] = await Promise.all([
        loadImageBuffer(guest.photo || guest.addedByPhoto || birthdayPhoto),
        loadImageBuffer(event.flyerUrl),
        club ? loadClubLogo(club) : Promise.resolve(null),
        loadImageBuffer(club?.coverPhotoUrl),
    ]);

    const listName = list.type === 'birthday'
        ? `Bday ${list.birthday?.name || ''}`.trim()
        : list.title.toLowerCase().startsWith('lista') ? list.title : `Lista ${list.title}`;

    const jpg = await renderOgCard({
        image: photo || flyer,
        imageMode: photo ? 'circle' : 'inside',
        background: cover || flyer || photo,
        kicker: listName,
        headline: 'Ingresso',
        title: guest.name,
        subtitle: event.title,
        date: ogDateCard(event.date),
        badges: [
            { text: 'QR code para a portaria', strong: true },
            ...(guest.addedByName ? [{ text: `Adicionado por ${guest.addedByName}` }] : []),
        ],
        ...(club ? { club: { logo, name: club.name, location: club.location } } : {}),
    });
    return jpegResponse(jpg, 600);
}
