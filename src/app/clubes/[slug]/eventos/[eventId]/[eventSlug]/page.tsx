import { collection, doc, getDoc, query, where, limit, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import type { Event, NightclubProfile } from '@/types';
import { Header } from '@/components/header';
import { ClubFooter } from '@/components/club/club-footer';
import { Button } from '@/components/ui/button';
import { Calendar, AlertCircle, ArrowRight, MapPin } from 'lucide-react';
import Link from 'next/link';
import { ExpandableFlyer } from '@/components/club/expandable-flyer';
import { getSafeDate, getEventUrl, getClubUrl, isPlatformDomain, EVENT_QUERY_LOOKBACK_MS, getEventEnd, isEventOver } from '@/lib/utils';
import { EventDateLine } from '@/components/club/event-date-line';
import type { Metadata } from 'next';
import { eventMetadata } from '@/lib/og';
import { EventActions } from '@/components/club/event-actions';
import { EventPromotions } from '@/components/club/promotions';
import { headers } from 'next/headers';
import { BackToClubCard } from '@/components/club/back-to-club-card';
import { SimpleEventCard } from '@/components/simple-event-card';
import { AboutSection } from '@/components/club/about-section';
import { EndedNotice, SignupInvite } from '@/components/club/ended-event';
import { EventList } from '@/components/club/event-section';
import { TicketSales } from '@/components/club/ticket-sales';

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
            .slice(0, 6)
    ) as Event[];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string, eventId: string }> }): Promise<Metadata> {
    const p = await params;
    return eventMetadata(p.slug, p.eventId);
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
                    <div className="p-6 bg-card rounded-full"><AlertCircle className="w-16 h-16 text-red-500" /></div>
                    <h1 className="text-2xl font-black uppercase tracking-tighter">Página Indisponível</h1>
                    <Link href="/"><Button variant="outline">Voltar para a Home</Button></Link>
                </main>
            </div>
        );
    }

    const event = await getEvent(club.id, eventId);
    if (!event) return <div className="p-8 text-center text-white">Evento não encontrado</div>;

    const otherEvents = await getOtherEvents(club.id, event.id);
    // Festa que já terminou: aviso, as próximas festas da casa e convite para criar conta
    const ended = isEventOver(event);
    // Página do evento: sempre mostra um endereço (o do evento ou, se não tiver, o do perfil)
    const eventAddress = (event.address || '').trim() || (club.address || '').trim();
    const clubUrl = getClubUrl({ slug: club.slug, customDomain: club.customDomain }, hostname);
    
    const isPlatform = isPlatformDomain(hostname);
    const allEventsUrl = isPlatform ? `/${club.slug}/eventos` : '/eventos';

    return (
        <div className="flex flex-col min-h-screen bg-black text-white font-sans">
            <Header 
                title={club.name.toUpperCase()} titleImage={club.headerLogoUrl} 
                backUrl={clubUrl} 
                clubSlug={club.slug}
                clubCustomDomain={club.customDomain}
            />
            {/* Espaçamento padrão entre seções: 40px (48px no desktop) acima e abaixo de cada divisória */}
            <main className="flex-1 container mx-auto p-4 lg:p-8 space-y-10 lg:space-y-12">
                
                <BackToClubCard club={club} hostname={hostname} />

                {ended ? (
                    <div className="mx-auto w-full max-w-md space-y-5">
                        {/* Flyer baixo (lembrança da festa) com o título por cima */}
                        <div className="relative aspect-[2/1] w-full overflow-hidden rounded-[2rem] bg-card">
                            {event.flyerUrl && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={event.flyerUrl} alt={event.title} className="absolute inset-0 h-full w-full object-cover object-top opacity-60 grayscale" />
                            )}
                            <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black via-black/70 to-transparent" />
                            <div className="absolute inset-x-0 bottom-0 p-5">
                                <EventDateLine date={event.date} endDate={event.endDate} className="text-xs text-zinc-300" />
                                <h1 className="mt-1 truncate text-2xl font-black uppercase leading-none tracking-tighter">{event.title}</h1>
                            </div>
                        </div>
                        <EndedNotice clubName={club.name} upcomingCount={otherEvents.length} />
                        {otherEvents.length > 0 && (
                            <section className="space-y-3 pt-2">
                                <h2 className="px-1 text-lg font-black uppercase leading-none tracking-[0.04em]">Próximos eventos</h2>
                                <EventList events={otherEvents.slice(0, 3)} hostname={hostname} clubSlug={club.slug} clubId={club.id} clubCustomDomain={club.customDomain} clubAddress={club.address || ''} />
                                <div className="flex justify-center pt-2">
                                    <Link href={allEventsUrl}>
                                        <Button variant="outline" className="rounded-full px-8 h-12 text-[10px] font-black uppercase tracking-[0.06em]">
                                            Ver todos os eventos <ArrowRight className="ml-2 h-4 w-4" />
                                        </Button>
                                    </Link>
                                </div>
                            </section>
                        )}
                        <SignupInvite clubSlug={club.slug} hostname={hostname} />
                    </div>
                ) : (<>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16">
                    <div className="lg:col-span-5">
                        {event.flyerUrl ? (
                            <ExpandableFlyer src={event.flyerUrl} alt={event.title} fade="black" className="rounded-[2.5rem]" priority />
                        ) : (
                            <div className="relative aspect-[3/4] w-full rounded-[2.5rem] overflow-hidden bg-card shadow-2xl">
                                <div className="flex items-center justify-center h-full"><Calendar className="w-16 h-16 text-zinc-600" /></div>
                            </div>
                        )}
                    </div>

                    <div className="lg:col-span-7 space-y-10 pt-4">
                        <h1 className="text-3xl lg:text-5xl font-black tracking-tighter uppercase leading-[0.9] mb-8">{event.title}</h1>
                        
                        {/* Informações do evento: bloco único, só leitura (sem fundo de card, para não parecer botão) */}
                        <div className="divide-y divide-zinc-800 border-y border-zinc-800">
                            <div className="flex items-center gap-3 py-3">
                                <Calendar className="w-4 h-4 shrink-0 text-zinc-400" />
                                <EventDateLine date={event.date} endDate={event.endDate} className="text-base" />
                            </div>

                            <div className="flex items-start gap-3 py-3">
                                <MapPin className="w-4 h-4 shrink-0 text-zinc-400 mt-0.5" />
                                <div className="min-w-0">
                                    <p className="text-sm font-bold uppercase">{event.venue || eventAddress}</p>
                                    {event.venue && eventAddress && <p className="mt-0.5 text-xs font-medium text-zinc-400 uppercase tracking-tight leading-tight">{eventAddress}</p>}
                                </div>
                            </div>
                        </div>

                        {/* Venda de ingressos (só aparece quando a casa vende por aqui) */}
                        {event.ticketSales && <TicketSales clubId={club.id} clubSlug={club.slug} eventId={event.id} hostname={hostname} />}

                        {event.description && (
                            <div className="space-y-4">
                                <h4 className="text-[10px] font-black uppercase text-zinc-400 tracking-[0.06em]">Sobre o evento</h4>
                                <div className="p-0">
                                    <p className="text-zinc-300 text-sm sm:text-md leading-relaxed font-medium whitespace-pre-wrap">
                                        {event.description}
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Promoções do cardápio que valem na noite da festa (em tempo real) */}
                        <EventPromotions clubId={club.id} date={event.date} initial={club} />

                        <EventActions eventTitle={event.title} venue={event.venue} address={eventAddress} eventUrl={event.url} clubId={club.id} clubSlug={club.slug} eventId={event.id} eventDate={getSafeDate(event.date)?.toISOString()} eventEndDate={getEventEnd(event)?.toISOString()} birthdaysEnabled={event.birthdaysEnabled !== false} birthdayRules={event.birthdayRules} />
                    </div>
                </div>

                <div className="pt-10 lg:pt-12 space-y-6 border-t">
                    <h2 className="text-xl lg:text-3xl font-black uppercase tracking-tighter">Outros eventos</h2>
                    {otherEvents.length > 0 ? (
                        <>
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                {otherEvents.map((e) => (
                                    <SimpleEventCard key={e.id} event={e} hostname={hostname} clubAddress={club.address || ''} showChevron />
                                ))}
                            </div>
                            <div className="flex justify-center">
                                <Link href={allEventsUrl}>
                                    <Button variant="outline" className="rounded-full px-8 h-12 text-[10px] font-black uppercase tracking-[0.06em]">
                                        Ver todos os eventos <ArrowRight className="ml-2 h-4 w-4" />
                                    </Button>
                                </Link>
                            </div>
                        </>
                    ) : (
                        <div className="text-center py-12 rounded-[2rem] bg-card">
                             <p className="text-zinc-400 text-[10px] font-black uppercase tracking-[0.06em]">Nenhum outro evento agendado no momento</p>
                             <div className="mt-6">
                                <Link href={allEventsUrl}>
                                    <Button variant="outline" className="rounded-full px-8 h-12 text-[10px] font-black uppercase tracking-[0.06em]">
                                        Ver agenda completa <ArrowRight className="ml-2 h-4 w-4" />
                                    </Button>
                                </Link>
                             </div>
                        </div>
                    )}
                </div>
                </>)}

                <div className="border-t pt-10 lg:pt-12">
                    <section><AboutSection clubProfile={club} /></section>
                </div>
            </main>
            {/* 24px + 16px do padding do main = 40px até a divisória do rodapé (48px no desktop) */}
            <ClubFooter club={club} className="mt-6 lg:mt-4" />
        </div>
    );
}
