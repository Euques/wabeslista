import { collection, doc, getDoc, query, where, limit, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import type { Event, NightclubProfile } from '@/types';
import { Header } from '@/components/header';
import { Button } from '@/components/ui/button';
import { MapPin, Calendar, Clock, ExternalLink, ShieldCheck, Share2, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { ManagedImage } from '@/components/managed-image';
import { getSafeDate } from '@/lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { Metadata } from 'next';
import { Avatar, AvatarAvatarFallback, AvatarImage, AvatarFallback } from '@/components/ui/avatar';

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

async function getOtherEvents(clubId: string, currentEventId: string): Promise<Event[]> {
    const firestore = getFirestoreInstance();
    const now = Timestamp.now();
    const q = query(
        collection(firestore, `nightclubProfiles/${clubId}/agenda`),
        where('date', '>=', now),
        orderBy('date', 'asc'),
        limit(5)
    );
    const snap = await getDocs(q);
    return snap.docs
        .map(doc => ({ id: doc.id, ...doc.data() } as Event))
        .filter(event => event.id !== currentEventId)
        .slice(0, 4);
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
    
    if (!club) return <div className="p-8 text-center">Clube não encontrado</div>;
    const event = await getEvent(club.id, eventId);
    if (!event) return <div className="p-8 text-center">Evento não encontrado</div>;

    const otherEvents = await getOtherEvents(club.id, eventId);
    const eventDate = getSafeDate(event.date);

    return (
        <div className="flex flex-col min-h-screen bg-black text-white font-sans">
            {/* Custom Sub-Header / Nav */}
            <header className="sticky top-0 z-50 bg-black/80 backdrop-blur-md border-b border-white/5">
                <div className="container mx-auto px-4 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-8">
                        <Link href="/" className="text-2xl font-black tracking-tighter">CLUB</Link>
                        <nav className="hidden md:flex items-center gap-6 text-[10px] font-black uppercase tracking-widest text-zinc-500">
                            <Link href={`/clubes/${slug}`} className="hover:text-white transition-colors">Perfil</Link>
                            <Link href={`/clubes/${slug}`} className="text-white">Eventos</Link>
                        </nav>
                    </div>
                    <Link href={`/clubes/${slug}`} className="flex items-center gap-3 bg-zinc-900/50 py-1 pl-4 pr-1 rounded-full border border-white/5 hover:bg-zinc-800 transition-colors">
                        <span className="text-[10px] font-black uppercase tracking-tighter truncate max-w-[100px]">{club.name}</span>
                        <Avatar className="h-8 w-8 border border-white/10">
                            <AvatarImage src={club.profilePictureUrl} />
                            <AvatarFallback>{club.name.substring(0,2)}</AvatarFallback>
                        </Avatar>
                    </Link>
                </div>
            </header>

            <main className="flex-1 container mx-auto p-4 lg:p-8 space-y-8 lg:space-y-12">
                {/* House Identity Banner - Clickable */}
                <Link href={`/clubes/${slug}`} className="block group">
                    <div className="relative w-full overflow-hidden rounded-3xl bg-zinc-900 border border-white/5 p-6 lg:p-10 transition-all duration-500 group-hover:border-white/20 group-hover:bg-zinc-800/80">
                        {/* Gradient overlay simulating the majority color effect */}
                        <div className="absolute inset-0 bg-gradient-to-r from-zinc-800 via-zinc-900/40 to-transparent pointer-events-none" />
                        <div className="relative z-10 flex items-center gap-6">
                            <Avatar className="h-20 w-20 lg:h-28 lg:w-28 border-4 border-white/10 shadow-2xl transition-transform duration-500 group-hover:scale-105">
                                <AvatarImage src={club.profilePictureUrl} />
                                <AvatarFallback>{club.name.substring(0,2)}</AvatarFallback>
                            </Avatar>
                            <div className="space-y-1">
                                <h2 className="text-2xl lg:text-4xl font-black uppercase tracking-tighter flex items-center gap-2">
                                    {club.name}
                                    {club.verified && <ShieldCheck className="w-5 h-5 lg:w-7 lg:h-7 text-blue-500 fill-blue-500/10" />}
                                </h2>
                                <div className="flex items-center gap-2 text-zinc-400 text-xs lg:text-sm font-bold uppercase tracking-widest">
                                    <MapPin className="w-3 h-3 lg:w-4 lg:h-4" />
                                    {club.location}
                                </div>
                            </div>
                        </div>
                        <div className="absolute right-8 top-1/2 -translate-y-1/2 hidden lg:block opacity-0 group-hover:opacity-100 transition-all transform translate-x-4 group-hover:translate-x-0">
                            <div className="h-12 w-12 rounded-full bg-white flex items-center justify-center shadow-2xl">
                                <ChevronRight className="w-6 h-6 text-black" />
                            </div>
                        </div>
                    </div>
                </Link>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16">
                    {/* Left: Flyer */}
                    <div className="lg:col-span-5 flex flex-col gap-6">
                        <div className="relative aspect-[3/4] w-full rounded-[2rem] overflow-hidden bg-zinc-900 border border-white/5 shadow-2xl">
                            {event.flyerUrl ? (
                                <ManagedImage src={event.flyerUrl} alt={event.title} fill className="object-cover" priority />
                            ) : (
                                <div className="flex items-center justify-center h-full"><Calendar className="w-16 h-16 text-zinc-800" /></div>
                            )}
                        </div>
                    </div>

                    {/* Right: Details */}
                    <div className="lg:col-span-7 space-y-8 flex flex-col justify-start pt-4">
                        <div className="space-y-4">
                            <h1 className="text-4xl lg:text-7xl font-black tracking-tighter uppercase leading-[0.9]">{event.title}</h1>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {/* Date Block */}
                            <div className="flex items-center gap-4 p-5 bg-zinc-900/40 rounded-[1.5rem] border border-white/5">
                                <div className="p-3 bg-zinc-800 rounded-2xl"><Calendar className="w-6 h-6 text-zinc-400" /></div>
                                <div>
                                    <p className="text-[9px] font-black uppercase text-zinc-500 tracking-widest mb-0.5">Data</p>
                                    <p className="text-sm lg:text-base font-black uppercase text-white">
                                        {eventDate ? format(eventDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR }) : 'A definir'}
                                    </p>
                                </div>
                            </div>

                            {/* Time Block */}
                            <div className="flex items-center gap-4 p-5 bg-zinc-900/40 rounded-[1.5rem] border border-white/5">
                                <div className="p-3 bg-zinc-800 rounded-2xl"><Clock className="w-6 h-6 text-zinc-400" /></div>
                                <div>
                                    <p className="text-[9px] font-black uppercase text-zinc-500 tracking-widest mb-0.5">Início</p>
                                    <p className="text-sm lg:text-base font-black uppercase text-white">
                                        {eventDate ? format(eventDate, "HH:mm'h'", { locale: ptBR }) : '--:--'}
                                    </p>
                                </div>
                            </div>

                            {/* Location Block */}
                            <div className="sm:col-span-2 flex items-center gap-4 p-5 bg-zinc-900/40 rounded-[1.5rem] border border-white/5">
                                <div className="p-3 bg-zinc-800 rounded-2xl"><MapPin className="w-6 h-6 text-zinc-400" /></div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-[9px] font-black uppercase text-zinc-500 tracking-widest mb-0.5">Local</p>
                                    <p className="text-sm lg:text-base font-black uppercase text-white truncate">{event.venue}</p>
                                    <p className="text-[10px] font-bold text-zinc-500 truncate uppercase">{event.address || event.city}</p>
                                </div>
                            </div>
                        </div>

                        {event.description && (
                            <div className="p-8 bg-zinc-900/20 rounded-[2rem] border border-white/5">
                                <p className="text-[10px] font-black uppercase text-zinc-500 tracking-widest mb-4">Mais Informações</p>
                                <p className="text-zinc-300 text-sm leading-relaxed font-medium whitespace-pre-wrap">{event.description}</p>
                            </div>
                        )}

                        <div className="space-y-4 pt-4">
                            <div className="flex flex-col sm:flex-row gap-3">
                                <a 
                                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.address || event.venue)}`} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="flex-1"
                                >
                                    <Button className="w-full h-16 text-xs lg:text-sm font-black uppercase tracking-[0.2em] bg-transparent border-white/10 border-2 text-white hover:bg-white hover:text-black rounded-full transition-all duration-300">
                                        <MapPin className="mr-3 h-5 w-5" /> Como Chegar
                                    </Button>
                                </a>
                                <Button 
                                    variant="outline"
                                    onClick={() => {
                                        if (navigator.share) {
                                            navigator.share({
                                                title: event.title,
                                                url: window.location.href
                                            }).catch(console.error);
                                        }
                                    }}
                                    className="w-full sm:w-auto px-8 h-16 rounded-full border-white/10 text-[10px] font-black uppercase tracking-widest"
                                >
                                    <Share2 className="mr-2 h-4 w-4" /> Compartilhar
                                </Button>
                            </div>
                            
                            {event.url && (
                                <a href={event.url} target="_blank" rel="noopener noreferrer">
                                    <Button className="w-full h-16 text-xs lg:text-sm font-black uppercase tracking-[0.2em] bg-white text-black hover:bg-zinc-200 rounded-full">
                                        Garantir Ingressos / Lista
                                        <ExternalLink className="ml-3 h-5 w-5" />
                                    </Button>
                                </a>
                            )}
                        </div>
                    </div>
                </div>

                {/* Others Events Section */}
                {otherEvents.length > 0 && (
                    <div className="pt-16 lg:pt-24 pb-12 space-y-10">
                        <div className="flex items-end justify-between border-b border-white/5 pb-6">
                            <div className="space-y-1">
                                <p className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.3em]">Agenda</p>
                                <h2 className="text-2xl lg:text-4xl font-black uppercase tracking-tighter">Veja outros eventos</h2>
                            </div>
                            <Link href={`/clubes/${slug}`}>
                                <Button variant="ghost" className="text-[10px] font-black uppercase tracking-widest text-white border border-white/10 rounded-full px-6 hover:bg-white hover:text-black">
                                    Ver Todos <ChevronRight className="ml-1 h-4 w-4" />
                                </Button>
                            </Link>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            {otherEvents.map((e) => {
                                const d = getSafeDate(e.date);
                                return (
                                    <Link key={e.id} href={`/clubes/${slug}/eventos/${e.id}`}>
                                        <div className="group space-y-4">
                                            <div className="relative aspect-square rounded-[1.5rem] overflow-hidden bg-zinc-900 border border-white/5">
                                                <ManagedImage src={e.flyerUrl || club.profilePictureUrl || ''} alt={e.title} fill className="object-cover transition-transform duration-700 group-hover:scale-110" />
                                                <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-md border border-white/10 px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest">
                                                    {d ? format(d, "dd 'DE' MMM", { locale: ptBR }) : ''}
                                                </div>
                                            </div>
                                            <div className="px-1">
                                                <h3 className="font-black uppercase tracking-tight text-sm group-hover:text-zinc-400 transition-colors truncate mb-1">{e.title}</h3>
                                                <div className="flex items-center gap-1.5 text-zinc-500">
                                                    <MapPin className="w-3 h-3" />
                                                    <p className="text-[9px] font-bold uppercase truncate">{e.venue}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                )}
            </main>

            <footer className="py-16 border-t border-white/5 text-center space-y-8 bg-zinc-900/10">
                <Link href="/" className="text-4xl font-black tracking-tighter text-white/10 hover:text-white/20 transition-colors inline-block">CLUB</Link>
                <div className="space-y-2">
                    <p className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.4em]">
                        © {new Date().getFullYear()} - {club.name.toUpperCase()}
                    </p>
                    <p className="text-[8px] font-bold text-zinc-700 uppercase tracking-[0.2em]">Todos os direitos reservados</p>
                </div>
            </footer>
        </div>
    );
}
