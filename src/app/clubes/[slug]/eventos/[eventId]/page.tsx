import { collection, doc, getDoc, query, collectionGroup, where, limit, getDocs, Timestamp } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import type { Event, NightclubProfile } from '@/types';
import { Header } from '@/components/header';
import { Button } from '@/components/ui/button';
import { MapPin, Calendar, Clock, ExternalLink, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { ManagedImage } from '@/components/managed-image';
import { getSafeDate } from '@/lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { Metadata } from 'next';

const getFirestoreInstance = () => {
    if (!getApps().length) initializeApp(firebaseConfig);
    return getFirestore();
}

async function getEvent(clubId: string, eventId: string): Promise<Event | null> {
    const firestore = getFirestoreInstance();
    try {
        const eventRef = doc(firestore, `nightclubProfiles/${clubId}/agenda`, eventId);
        const snap = await getDoc(eventRef);
        if (!snap.exists()) return null;
        return { id: snap.id, ...snap.data() } as Event;
    } catch (e) {
        return null;
    }
}

async function getClubProfile(slug: string): Promise<NightclubProfile | null> {
  const firestore = getFirestoreInstance();
  const q = query(collection(firestore, 'nightclubProfiles'), where('slug', '==', slug), limit(1));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return { id: snap.docs[0].id, ...snap.docs[0].data() } as NightclubProfile;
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
    const { slug, eventId } = await params;
    const club = await getClubProfile(slug);
    
    if (!club) return <div>Clube não encontrado</div>;
    const event = await getEvent(club.id, eventId);
    if (!event) return <div>Evento não encontrado</div>;

    const eventDate = getSafeDate(event.date);

    return (
        <div className="flex flex-col min-h-screen bg-black text-white">
            <Header title={club.name.toUpperCase()} />
            <main className="flex-1 container mx-auto p-4 lg:p-8">
                <Link href={`/clubes/${slug}`}>
                    <Button variant="ghost" className="mb-6 text-zinc-400 hover:text-white">
                        <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para o Perfil
                    </Button>
                </Link>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
                    {/* Flyer */}
                    <div className="relative aspect-[3/4] w-full max-w-md mx-auto lg:mx-0 rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800">
                        {event.flyerUrl ? (
                            <ManagedImage src={event.flyerUrl} alt={event.title} fill className="object-contain" priority />
                        ) : (
                            <div className="flex items-center justify-center h-full"><Calendar className="w-12 h-12 text-zinc-800" /></div>
                        )}
                    </div>

                    {/* Details */}
                    <div className="space-y-8 flex flex-col justify-center">
                        <div className="space-y-4">
                            <h1 className="text-4xl sm:text-6xl font-black tracking-tighter uppercase leading-none">{event.title}</h1>
                            <div className="flex flex-wrap gap-4">
                                <div className="px-4 py-2 bg-zinc-900 rounded-full border border-zinc-800 text-sm font-bold uppercase tracking-tight text-red-500">
                                    Confirmado
                                </div>
                                <div className="px-4 py-2 bg-zinc-900 rounded-full border border-zinc-800 text-sm font-bold uppercase tracking-tight text-zinc-400">
                                    {event.city}
                                </div>
                            </div>
                        </div>

                        <div className="space-y-6">
                            <div className="flex items-start gap-4">
                                <div className="p-3 bg-zinc-900 rounded-xl border border-zinc-800"><Calendar className="w-6 h-6 text-white" /></div>
                                <div>
                                    <p className="text-zinc-500 text-xs font-black uppercase">Quando</p>
                                    <p className="text-lg font-bold text-white">
                                        {eventDate ? format(eventDate, "EEEE, dd 'de' MMMM", { locale: ptBR }) : 'Data a definir'}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-start gap-4">
                                <div className="p-3 bg-zinc-900 rounded-xl border border-zinc-800"><Clock className="w-6 h-6 text-white" /></div>
                                <div>
                                    <p className="text-zinc-500 text-xs font-black uppercase">Horário</p>
                                    <p className="text-lg font-bold text-white">
                                        {eventDate ? format(eventDate, "HH:mm'h'", { locale: ptBR }) : '--:--'}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-start gap-4">
                                <div className="p-3 bg-zinc-900 rounded-xl border border-zinc-800"><MapPin className="w-6 h-6 text-white" /></div>
                                <div>
                                    <p className="text-zinc-500 text-xs font-black uppercase">Onde</p>
                                    <p className="text-lg font-bold text-white uppercase">{event.venue}</p>
                                    <p className="text-sm text-zinc-400 font-medium">{event.address}</p>
                                </div>
                            </div>
                        </div>

                        {event.description && (
                            <div className="p-6 bg-zinc-900/50 rounded-2xl border border-zinc-800">
                                <p className="text-zinc-500 text-xs font-black uppercase mb-3">Informações</p>
                                <p className="text-zinc-300 leading-relaxed font-medium whitespace-pre-wrap">{event.description}</p>
                            </div>
                        )}

                        {event.url && (
                            <a href={event.url} target="_blank" rel="noopener noreferrer">
                                <Button className="w-full h-16 text-lg font-black uppercase tracking-tighter bg-white text-black hover:bg-zinc-200 rounded-2xl">
                                    Ir para ingressos / lista
                                    <ExternalLink className="ml-3 h-5 w-5" />
                                </Button>
                            </a>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}
