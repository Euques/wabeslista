import { collection, doc, getDoc, query, where, limit, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import type { Event, NightclubProfile } from '@/types';
import { Header } from '@/components/header';
import { Button } from '@/components/ui/button';
import { MapPin, Calendar, Clock, ChevronRight, ShieldCheck, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { ManagedImage } from '@/components/managed-image';
import { getSafeDate, extractEventId, getEventUrl, generateSlug } from '@/lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { Metadata } from 'next';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { EventActions } from '@/components/club/event-actions';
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

async function getEvent(clubId: string, eventParam: string): Promise<Event | null> {
    const firestore = getFirestoreInstance();
    const eventId = extractEventId(eventParam);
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

async function getClubProfile(slug: string): Promise<NightclubProfile | null> {
  const firestore = getFirestoreInstance();
  const q = query(collection(firestore, 'nightclubProfiles'), where('slug', '==', slug), limit(1));
  const domainQ = query(collection(firestore, 'nightclubProfiles'), where('customDomain', '==', slug), limit(1));
  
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
    const events = snap.docs
        .map(doc => ({ id: doc.id, ...doc.data() } as Event))
        .filter(event => event.id !== currentEventId)
        .slice(0, 4);
    
    return serializeFirestoreTimestamps(events) as Event[];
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

export default async function EventPage({ params }: { params: Promise<{ slug: string, eventId: string }> }) {
    const { slug, eventId: eventParam } = await params;
    const club = await getClubProfile(slug);
    const head = await headers();
    const hostname = head.get('host') || '';
    
    if (!club) return <div className="p-8 text-center">Clube não encontrado</div>;

    if (club.isActive === false) {
        return (
            <div className="flex flex-col min-h-screen bg-black text-white">
                <Header title="INDISPONÍVEL" />
                <main className="flex-1 flex flex-col justify-center items-center text-center p-6 space-y-6">
                    <div className="p-6 bg-zinc-900 rounded-full"><AlertCircle className="w-16 h-16 text-red-500" /></div>
                    <h1 className="text-3xl font-black uppercase tracking-tighter">Página Indisponível</h1>
                    <Link href="/"><Button variant="outline">Voltar para a Home</Button></Link>
                </main>
            </div>
        );
    }

    const event = await getEvent(club.id, eventParam);
    if (!event) return <div className="p-8 text-center">Evento não encontrado</div>;

    const otherEvents = await getOtherEvents(club.id, event.id);
    const eventDate = getSafeDate(event.date);

    return (
        <div className="flex flex-col min-h-screen bg-black text-white font-sans">
            <header className="sticky top-0 z-50 bg-black/80 backdrop-blur-md border-b border-white/5">
                <div className="container mx-auto px-4 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-8">
                        <Link href="/" className="text-2xl font-black tracking-tighter">CLUB</Link>
                    </div>
                    <Link href="/" className="flex items-center gap-3 bg-zinc-900/50 py-1 pl-4 pr-1 rounded-full border border-white/5 hover:bg-zinc-800 transition-colors">
                        <span className="text-[10px] font-black uppercase tracking-tighter truncate max-w-[100px]">{club.name}</span>
                        <Avatar className="h-8 w-8"><AvatarImage src={club.profilePictureUrl} /><AvatarFallback>{club.name.substring(0,2)}</AvatarFallback></Avatar>
                    </Link>
                </div>
            </header>

            <main className="flex-1 container mx-auto p-4 lg:p-8 space-y-8 lg:space-y-12">
                <Link href="/" className="block group">
                    <div className="relative w-full overflow-hidden rounded-3xl bg-zinc-900 border border-white/5 p-6 lg:p-10 transition-all duration-500 group-hover:border-white/20 group-hover:bg-zinc-800/80">
                        <div className="relative z-10 flex items-center gap-6">
                            <Avatar className="h-20 w-20 lg:h-28 lg:w-28 border-4 border-white/10 shadow-2xl transition-transform duration-500 group-hover:scale-105">
                                <AvatarImage src={club.profilePictureUrl} />
                                <AvatarFallback>{club.name.substring(0,2)}</AvatarFallback>
                            </Avatar>
                            <div className="space-y-1">
                                <h2 className="text-2xl lg:text-4xl font-black uppercase tracking-tighter flex items-center gap-2">
                                    {club.name}
                                    {club.verified && <ShieldCheck className="w-5 h-5 text-blue-500" />}
                                </h2>
                                <div className="flex items-center gap-2 text-zinc-400 text-xs font-bold uppercase tracking-widest"><MapPin className="w-3 h-3" />{club.location}</div>
                            </div>
                        </div>
                    </div>
                </Link>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16">
                    <div className="lg:col-span-5">
                        <div className="relative aspect-[3/4] w-full rounded-[2rem] overflow-hidden bg-zinc-900 border border-white/5">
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
                                const d = getSafeDate(e.date);
                                const eUrl = getEventUrl(club.slug, e.id, e.title, hostname);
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
        </div>
    );
}
