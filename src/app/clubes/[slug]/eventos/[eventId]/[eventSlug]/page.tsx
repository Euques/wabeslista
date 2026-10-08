import { collection, doc, getDoc, query, where, limit, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import type { Event, NightclubProfile } from '@/types';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { Button } from '@/components/ui/button';
import { Calendar, Clock, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { ManagedImage } from '@/components/managed-image';
import { getSafeDate, getEventUrl, getClubUrl } from '@/lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { Metadata } from 'next';
import { EventActions } from '@/components/club/event-actions';
import { headers } from 'next/headers';
import { BackToClubCard } from '@/components/club/back-to-club-card';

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
    const now = Timestamp.now();
    const q = query(
        collection(firestore, `nightclubProfiles/${clubId}/agenda`),
        where('date', '>=', now),
        orderBy('date', 'asc'),
        limit(10)
    );
    const snap = await getDocs(q);
    return serializeFirestoreTimestamps(
        snap.docs
            .map(doc => ({ id: doc.id, ...doc.data() } as Event))
            .filter(event => event.id !== currentEventId)
            .slice(0, 4)
    ) as Event[];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string, eventId: string }> }): Promise<Metadata> {
    const { slug, eventId } = await params;
    const club = await getClubProfile(slug);
    if (!club) return { title: 'Evento não encontrado' };
    
    const event = await getEvent(club.id, eventId);
    if (!event) return { title: 'Evento não encontrado' };

    return {
        title: `${event.title} | ${club.name}`,
        description: event.description || `Confira este evento em ${club.name}.`,
        openGraph: {
            images: [event.flyerUrl || club.profilePictureUrl || ''],
        }
    }
}

export default async function EventPage({ params }: { params: Promise<{ slug: string, eventId: string, eventSlug: string }> }) {
    const { slug, eventId } = await params;
    const club = await getClubProfile(slug);
    const head = await headers();
    const hostname = head.get('x-forwarded-host')?.split(':')[0] || head.get('host')?.split(':')[0] || '';
    
    if (!club) return <div className="p-8 text-center text-white">Clube não encontrado</div>;

    if (club.isActive === false) {
        return (
            <div className="flex flex-col min-h-screen bg-black text-white">
                <Header title="INDISPONÍVEL" />
                <main className="flex-1 flex flex-col justify-center items-center text-center p-6 space-y-6">
                    <div className="p-6 bg-zinc-900 rounded-full"><AlertCircle className="w-16 h-16 text-red-500" /></div>
                    <h1 className="text-3xl font-black uppercase tracking-tighter">Página Indisponível</h1>
                    <Link href="/"><Button variant="outline">Voltar para a Home</Button></Link>
                </main>
                <Footer />
            </div>
        );
    }

    const event = await getEvent(club.id, eventId);
    if (!event) return <div className="p-8 text-center text-white">Evento não encontrado</div>;

    const otherEvents = await getOtherEvents(club.id, event.id);
    const eventDate = getSafeDate(event.date);
    const clubUrl = getClubUrl({ slug: club.slug, customDomain: club.customDomain }, hostname);

    return (
        <div className="flex flex-col min-h-screen bg-black text-white font-sans">
            <Header title={club.name.toUpperCase()} backUrl={clubUrl} />
            <main className="flex-1 container mx-auto p-4 lg:p-8 space-y-8 lg:space-y-12">
                
                {/* Back to Club Identity Card */}
                <BackToClubCard club={club} hostname={hostname} />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16">
                    <div className="lg:col-span-5">
                        <div className="relative aspect-[3/4] w-full rounded-[2rem] overflow-hidden bg-zinc-900 border border-white/5 shadow-2xl">
                            {event.flyerUrl ? <ManagedImage src={event.flyerUrl} alt={event.title} fill className="object-cover" priority /> : <div className="flex items-center justify-center h-full"><Calendar className="w-16 h-16 text-zinc-800" /></div>}
                        </div>
                    </div>

                    <div className="lg:col-span-7 space-y-8 pt-4">
                        <h1 className="text-4xl lg:text-7xl font-black tracking-tighter uppercase leading-[0.9]">{event.title}</h1>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="flex items-center gap-4 p-5 bg-zinc-900/40 rounded-[1.5rem] border border-white/5">
                                <div className="p-3 bg-zinc-800 rounded-2xl"><Calendar className="w-6 h-6 text-zinc-400" /></div>
                                <div>
                                    <p className="text-[9px] font-black uppercase text-zinc-500 tracking-widest mb-0.5">Data</p>
                                    <p className="text-sm font-black uppercase">{eventDate ? format(eventDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR }) : 'A definir'}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-4 p-5 bg-zinc-900/40 rounded-[1.5rem] border border-white/5">
                                <div className="p-3 bg-zinc-800 rounded-2xl"><Clock className="w-6 h-6 text-zinc-400" /></div>
                                <div>
                                    <p className="text-[9px] font-black uppercase text-zinc-500 tracking-widest mb-0.5">Início</p>
                                    <p className="text-sm font-black uppercase">{eventDate ? format(eventDate, "HH:mm'h'", { locale: ptBR }) : '--:--'}</p>
                                </div>
                            </div>
                        </div>
                        {event.description && <div className="p-8 bg-zinc-900/20 rounded-[2rem] border border-white/5"><p className="text-zinc-300 text-sm leading-relaxed font-medium whitespace-pre-wrap">{event.description}</p></div>}
                        <EventActions eventTitle={event.title} venue={event.venue} address={event.address} eventUrl={event.url} />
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
                                            <div className="relative aspect-square rounded-[1.5rem] overflow-hidden bg-zinc-900 border border-white/5">
                                                <ManagedImage src={e.flyerUrl || club.profilePictureUrl || ''} alt={e.title} fill className="object-cover transition-transform duration-700 group-hover:scale-110" />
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
            <Footer />
        </div>
    );
}
