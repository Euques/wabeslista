
import { collection, doc, getDoc, query, where, limit, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import type { Event, NightclubProfile } from '@/types';
import { Header } from '@/components/header';
import { Button } from '@/components/ui/button';
import { MapPin, Calendar, ShieldCheck, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { ManagedImage } from '@/components/managed-image';
import { getSafeDate, getEventUrl, EVENT_QUERY_LOOKBACK_MS, getEventEnd, isEventOver } from '@/lib/utils';
import { EventDateLine } from '@/components/club/event-date-line';
import type { Metadata } from 'next';
import { eventMetadata } from '@/lib/og';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { EventActions } from '@/components/club/event-actions';
import { EventPromotions } from '@/components/club/promotions';
import { ExpandableFlyer } from '@/components/club/expandable-flyer';
import { headers } from 'next/headers';

const getFirestoreInstance = () => {
    if (!getApps().length) initializeApp(firebaseConfig);
    return getFirestore();
}

const serializeFirestoreTimestamps = (data: any): any => {
    if (!data) return data;
    if (Array.isArray(data)) return data.map(serializeFirestoreTimestamps);
    if (typeof data === 'object' && data !== null) {
        if (data instanceof Timestamp) return data.toDate().toISOString();
        const newData: { [key: string]: any } = {};
        for (const key in data) {
            if (Object.prototype.hasOwnProperty.call(data, key)) {
                newData[key] = serializeFirestoreTimestamps(data[key]);
            }
        }
        return newData;
    }
    return data;
};

async function getEvent(clubId: string, eventId: string): Promise<Event | null> {
    const firestore = getFirestoreInstance();
    try {
        const eventRef = doc(firestore, `nightclubProfiles/${clubId}/agenda`, eventId);
        const snap = await getDoc(eventRef);
        if (!snap.exists()) return null;
        const data = { id: snap.id, ...snap.data() };
        return serializeFirestoreTimestamps(data) as Event;
    } catch (e) {
        return null;
    }
}

async function getClubProfile(identifier: string): Promise<NightclubProfile | null> {
  const firestore = getFirestoreInstance();
  const q = query(collection(firestore, 'nightclubProfiles'), where('slug', '==', identifier), limit(1));
  const domainQ = query(collection(firestore, 'nightclubProfiles'), where('customDomain', '==', identifier), limit(1));
  
  const [slugSnap, domainSnap] = await Promise.all([getDocs(q), getDocs(domainQ)]);
  const snap = !slugSnap.empty ? slugSnap : domainSnap;

  if (snap.empty) return null;
  const data = { id: snap.docs[0].id, ...snap.docs[0].data() };
  return serializeFirestoreTimestamps(data) as NightclubProfile;
}

async function getOtherEvents(clubId: string, currentEventId: string): Promise<Event[]> {
    const firestore = getFirestoreInstance();
    // Festas que já começaram e ainda não terminaram também entram
    const since = Timestamp.fromMillis(Date.now() - EVENT_QUERY_LOOKBACK_MS);
    const q = query(
        collection(firestore, `nightclubProfiles/${clubId}/agenda`),
        where('date', '>=', since),
        orderBy('date', 'asc'),
        limit(16)
    );
    const snap = await getDocs(q);
    return serializeFirestoreTimestamps(
        snap.docs
            .map(doc => ({ id: doc.id, ...doc.data() } as Event))
            .filter(event => event.id !== currentEventId && !isEventOver(event))
            .slice(0, 4)
    ) as Event[];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string, eventId: string }> }): Promise<Metadata> {
    const p = await params;
    return eventMetadata(p.slug, p.eventId);
}

export default async function EventPage({ params }: { params: Promise<{ slug: string, eventId: string }> }) {
    const { slug, eventId } = await params;
    const club = await getClubProfile(slug);
    const head = await headers();
    const hostname = head.get('host')?.split(':')[0] || '';
    
    if (!club) return <div className="p-8 text-center text-white">Clube não encontrado</div>;

    if (club.isActive === false) {
        return (
            <div className="flex flex-col min-h-screen bg-black text-white">
                <Header title="INDISPONÍVEL" />
                <main className="flex-1 flex flex-col justify-center items-center text-center p-6 space-y-6">
                    <div className="p-6 bg-card rounded-full"><AlertCircle className="w-16 h-16 text-red-500" /></div>
                    <h1 className="text-3xl font-black uppercase tracking-tighter">Página Indisponível</h1>
                    <Link href="/"><Button variant="outline">Voltar para a Home</Button></Link>
                </main>
            </div>
        );
    }

    const event = await getEvent(club.id, eventId);
    if (!event) return <div className="p-8 text-center text-white">Evento não encontrado</div>;

    const otherEvents = await getOtherEvents(club.id, event.id);
    const eventDate = getSafeDate(event.date);
    // Página do evento: sempre mostra um endereço (o do evento ou, se não tiver, o do perfil)
    const eventAddress = (event.address || '').trim() || (club.address || '').trim();

    return (
        <div className="flex flex-col min-h-screen bg-black text-white font-sans">
            <Header title={club.name.toUpperCase()} />
            <main className="flex-1 container mx-auto p-4 lg:p-8 space-y-8 lg:space-y-12">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16">
                    <div className="lg:col-span-5">
                        {event.flyerUrl ? (
                            <ExpandableFlyer src={event.flyerUrl} alt={event.title} fade="black" className="rounded-[2rem]" priority />
                        ) : (
                            <div className="relative aspect-[3/4] w-full rounded-[2rem] overflow-hidden bg-card">
                                <div className="flex items-center justify-center h-full"><Calendar className="w-16 h-16 text-zinc-600" /></div>
                            </div>
                        )}
                    </div>

                    <div className="lg:col-span-7 space-y-8 pt-4">
                        <h1 className="text-4xl lg:text-7xl font-black tracking-tighter uppercase leading-[0.9]">{event.title}</h1>
                        {/* Informações do evento: bloco único, só leitura (sem fundo de card, para não parecer botão) */}
                        <div className="divide-y divide-zinc-800 border-y border-zinc-800">
                            <div className="flex items-center gap-3 py-3">
                                <Calendar className="w-4 h-4 shrink-0 text-zinc-400" />
                                {eventDate
                                    ? <EventDateLine date={event.date} endDate={event.endDate} className="text-base" />
                                    : <p className="text-sm font-bold uppercase">Data a definir</p>}
                            </div>

                            {(event.venue || eventAddress) && (
                                <div className="flex items-start gap-3 py-3">
                                    <MapPin className="w-4 h-4 shrink-0 text-zinc-400 mt-0.5" />
                                    <div className="min-w-0">
                                        <p className="text-sm font-bold uppercase">{event.venue || eventAddress}</p>
                                        {event.venue && eventAddress && <p className="mt-0.5 text-xs font-medium text-zinc-400 uppercase tracking-tight leading-tight">{eventAddress}</p>}
                                    </div>
                                </div>
                            )}
                        </div>
                        {event.description && <div className="p-8 bg-zinc-900/20 rounded-[2rem]"><p className="text-zinc-300 text-sm leading-relaxed font-medium whitespace-pre-wrap">{event.description}</p></div>}
                        {/* Promoções do cardápio que valem na noite da festa (em tempo real) */}
                        <EventPromotions clubId={club.id} date={event.date} initial={club} />
                        <EventActions eventTitle={event.title} venue={event.venue} address={eventAddress} eventUrl={event.url} clubId={club.id} clubSlug={club.slug} eventId={event.id} eventDate={getSafeDate(event.date)?.toISOString()} eventEndDate={getEventEnd(event)?.toISOString()} birthdaysEnabled={event.birthdaysEnabled !== false} birthdayRules={event.birthdayRules} />
                    </div>
                </div>

                {otherEvents.length > 0 && (
                    <div className="pt-16 pb-12 space-y-10">
                        <h2 className="text-2xl lg:text-4xl font-black uppercase tracking-tighter">Outros eventos</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            {otherEvents.map((e) => {
                                const eUrl = getEventUrl({ slug: club.slug, customDomain: club.customDomain }, e.id, e.title, hostname);
                                return (
                                    <Link key={e.id} href={eUrl}>
                                        <div className="group space-y-4">
                                            <div className="relative aspect-square rounded-[1.5rem] overflow-hidden bg-card">
                                                <ManagedImage src={e.flyerUrl || club.profilePictureUrl || ''} alt={e.title} fill className="object-cover object-top transition-transform duration-700 group-hover:scale-110" />
                                            </div>
                                            <h3 className="font-black uppercase tracking-tight text-sm truncate">{e.title}</h3>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
