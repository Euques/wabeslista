'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { collection, getDocs, limit, orderBy, query, Timestamp, where } from 'firebase/firestore';
import { AlertCircle, CalendarPlus, Cake, ChevronRight, Loader2, Users } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { useClubBySlug } from '@/hooks/use-club-by-slug';
import type { Event, GuestList } from '@/types';
import { Header } from '@/components/header';
import { BackToClubCard } from '@/components/club/back-to-club-card';
import { DashedDivider, MenuButton, SectionTitle } from '@/components/club/menu-button';
import { EVENT_QUERY_LOOKBACK_MS, formatInBRT, getClubUrl, getSafeDate, isEventOver } from '@/lib/utils';
import { getBirthdayPath, getGuestListPath } from '@/lib/guest-list';
import { ClubFooter } from '@/components/club/club-footer';
import { SharePageButton } from '@/components/club/share-page-button';
import { EventDateLine } from '@/components/club/event-date-line';

type DateGroup = { event: Event; lists: GuestList[] };

/** Todos os aniversariantes das próximas festas, separados pela data de comemoração. */
export default function BirthdaysPage() {
    const { slug } = useParams();
    const firestore = useFirestore();
    const { club, isLoading: isClubLoading } = useClubBySlug(slug);
    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);

    const [groups, setGroups] = useState<DateGroup[] | null>(null);

    useEffect(() => {
        if (!firestore || !club?.id) return;
        let cancelled = false;
        (async () => {
            try {
                const since = Timestamp.fromMillis(Date.now() - EVENT_QUERY_LOOKBACK_MS);
                const eventsSnap = await getDocs(query(
                    collection(firestore, 'nightclubProfiles', club.id, 'agenda'),
                    where('date', '>=', since),
                    orderBy('date', 'asc'),
                    limit(30),
                ));
                const events = eventsSnap.docs
                    .map(d => ({ ...(d.data() as Event), id: d.id }))
                    // Só festas que ainda não terminaram, com aniversariantes habilitado
                    .filter(ev => ev.birthdaysEnabled !== false && !isEventOver(ev));

                const result = await Promise.all(events.map(async event => {
                    const listsSnap = await getDocs(query(
                        collection(firestore, 'nightclubProfiles', club.id, 'agenda', event.id, 'guestLists'),
                        where('type', '==', 'birthday'),
                    ));
                    const lists = listsSnap.docs
                        .map(d => ({ ...(d.data() as GuestList), id: d.id }))
                        .filter(l => l.isActive)
                        .sort((a, b) => (getSafeDate(a.createdAt)?.getTime() ?? 0) - (getSafeDate(b.createdAt)?.getTime() ?? 0));
                    return { event, lists };
                }));
                if (!cancelled) setGroups(result.filter(g => g.lists.length > 0));
            } catch (e) {
                console.error('Erro ao carregar aniversariantes:', e);
                if (!cancelled) setGroups([]);
            }
        })();
        return () => { cancelled = true; };
    }, [firestore, club?.id]);

    if (isClubLoading) {
        return <div className="flex min-h-screen items-center justify-center bg-black"><Loader2 className="h-10 w-10 animate-spin text-zinc-500" /></div>;
    }

    if (!club) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-black p-6 text-center text-white">
                <AlertCircle className="h-12 w-12 text-zinc-500" />
                <p className="uppercase tracking-[0.06em]">Clube não encontrado</p>
            </div>
        );
    }

    const birthdayPath = getBirthdayPath(club.slug, hostname);

    return (
        <div className="flex min-h-screen flex-col bg-black font-sans text-white">
            <Header
                title={club.name.toUpperCase()} titleImage={club.headerLogoUrl}
                backUrl={getClubUrl({ slug: club.slug, customDomain: club.customDomain }, hostname)}
                clubSlug={club.slug}
                clubCustomDomain={club.customDomain}
            />

            <main className="flex flex-1 justify-center px-4 pb-10">
                <div className="w-full max-w-md space-y-6">
                    <BackToClubCard club={club} hostname={hostname} />

                    <div className="space-y-2 pt-2 text-center">
                        <p className="text-xs uppercase tracking-[0.06em] text-zinc-500">Quem vai comemorar</p>
                        <h1 className="text-2xl font-semibold uppercase tracking-[0.06em]">Aniversariantes</h1>
                    </div>

                    {groups === null ? (
                        <div className="flex justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-zinc-500" /></div>
                    ) : groups.length === 0 ? (
                        <section className="space-y-4 py-6 text-center">
                            <DashedDivider />
                            <Cake className="mx-auto h-10 w-10 text-zinc-600" strokeWidth={1.5} />
                            <p className="text-sm uppercase tracking-[0.06em] text-zinc-400">Ninguém comemorando ainda</p>
                            <p className="text-xs text-zinc-500">Seja o primeiro a criar a sua lista de aniversário.</p>
                        </section>
                    ) : (
                        groups.map(({ event, lists }) => {
                            const date = getSafeDate(event.date);
                            return (
                                <section key={event.id} className="space-y-4">
                                    <DashedDivider />
                                    <div className="space-y-1 pt-2 text-center">
                                        {date && <EventDateLine date={date} className="text-xl leading-tight" />}
                                        <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-400">{event.title}</p>
                                    </div>

                                    {/* Um card por aniversariante, em lista */}
                                    <div className="space-y-2">
                                        {lists.map(list => {
                                            const name = list.birthday?.name ?? list.title;
                                            const count = list.guestCount || 0;
                                            return (
                                                <a
                                                    key={list.id}
                                                    href={getGuestListPath(club.slug, event.id, list.id, hostname)}
                                                    className="group flex items-center gap-3 rounded-full bg-card py-2 pl-2 pr-5 transition hover:bg-zinc-800 active:scale-[0.99]"
                                                >
                                                    <span className="relative block h-14 w-14 shrink-0 overflow-hidden rounded-full bg-zinc-800">
                                                        {list.birthday?.photo ? (
                                                            // eslint-disable-next-line @next/next/no-img-element
                                                            <img src={list.birthday.photo} alt={name} className="h-full w-full object-cover" />
                                                        ) : (
                                                            <Cake className="m-4 h-6 w-6 text-zinc-500" strokeWidth={1.5} />
                                                        )}
                                                    </span>
                                                    <span className="min-w-0 flex-1 text-left">
                                                        <span className="block truncate text-[15px] font-bold uppercase leading-tight">{name}</span>
                                                        <span className="mt-1 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-400">
                                                            <Users className="h-3.5 w-3.5" />
                                                            {count} {count === 1 ? 'nome' : 'nomes'} na lista
                                                        </span>
                                                    </span>
                                                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5" />
                                                </a>
                                            );
                                        })}
                                    </div>

                                    <MenuButton
                                        label="Comemorar nessa data"
                                        icon={Cake}
                                        href={`${birthdayPath}?evento=${encodeURIComponent(event.id)}`}
                                    />
                                </section>
                            );
                        })
                    )}

                    {groups !== null && (
                        <section className="space-y-3">
                            <DashedDivider />
                            <SectionTitle className="pt-3">{groups.length > 0 ? 'Prefere outro dia?' : 'É aniversariante?'}</SectionTitle>
                            <MenuButton
                                label={groups.length > 0 ? 'Escolher outra data' : 'Comemorar meu aniversário'}
                                icon={CalendarPlus}
                                href={birthdayPath}
                                variant="solid"
                            />
                        </section>
                    )}

                    <SharePageButton label="Compartilhar aniversariantes" title={`Aniversariantes · ${club.name}`} text="Veja quem vai comemorar e coloque seu nome na lista." />
                </div>
            </main>
            <ClubFooter club={club} />
        </div>
    );
}
