'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { collection, getDocs, limit, orderBy, query, Timestamp, where } from 'firebase/firestore';
import { AlertCircle, CalendarPlus, Cake, Loader2 } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { useClubBySlug } from '@/hooks/use-club-by-slug';
import type { Event, GuestList } from '@/types';
import { Header } from '@/components/header';
import { BackToClubCard } from '@/components/club/back-to-club-card';
import { DashedDivider, MenuButton, SectionTitle } from '@/components/club/menu-button';
import { formatInBRT, getClubUrl, getSafeDate } from '@/lib/utils';
import { getBirthdayPath, getGuestListPath } from '@/lib/guest-list';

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
                const since = Timestamp.fromMillis(Date.now() - 6 * 60 * 60 * 1000);
                const eventsSnap = await getDocs(query(
                    collection(firestore, 'nightclubProfiles', club.id, 'agenda'),
                    where('date', '>=', since),
                    orderBy('date', 'asc'),
                    limit(30),
                ));
                const events = eventsSnap.docs
                    .map(d => ({ ...(d.data() as Event), id: d.id }))
                    .filter(ev => ev.birthdaysEnabled !== false);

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
                <p className="uppercase tracking-[0.16em]">Clube não encontrado</p>
            </div>
        );
    }

    const birthdayPath = getBirthdayPath(club.slug, hostname);

    return (
        <div className="flex min-h-screen flex-col bg-black font-sans text-white">
            <Header
                title={club.name.toUpperCase()}
                backUrl={getClubUrl({ slug: club.slug, customDomain: club.customDomain }, hostname)}
                clubSlug={club.slug}
                clubCustomDomain={club.customDomain}
            />

            <main className="flex flex-1 justify-center px-4 pb-10">
                <div className="w-full max-w-md space-y-6">
                    <BackToClubCard club={club} hostname={hostname} />

                    <div className="space-y-2 pt-2 text-center">
                        <p className="text-xs uppercase tracking-[0.22em] text-zinc-500">Quem vai comemorar</p>
                        <h1 className="text-2xl font-semibold uppercase tracking-[0.06em]">Aniversariantes</h1>
                    </div>

                    {groups === null ? (
                        <div className="flex justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-zinc-500" /></div>
                    ) : groups.length === 0 ? (
                        <section className="space-y-4 py-6 text-center">
                            <DashedDivider />
                            <Cake className="mx-auto h-10 w-10 text-zinc-600" strokeWidth={1.5} />
                            <p className="text-sm uppercase tracking-[0.14em] text-zinc-400">Ninguém comemorando ainda</p>
                            <p className="text-xs text-zinc-500">Seja o primeiro a criar a sua lista de aniversário.</p>
                        </section>
                    ) : (
                        groups.map(({ event, lists }) => {
                            const date = getSafeDate(event.date);
                            return (
                                <section key={event.id} className="space-y-4">
                                    <DashedDivider />
                                    <div className="space-y-1 pt-2 text-center">
                                        <SectionTitle>
                                            {date ? formatInBRT(date, { weekday: 'long', day: '2-digit', month: 'long' }) : ''}
                                        </SectionTitle>
                                        <p className="text-base uppercase tracking-[0.1em]">{event.title}</p>
                                    </div>

                                    <div className="grid grid-cols-3 gap-x-3 gap-y-5">
                                        {lists.map(list => (
                                            <a
                                                key={list.id}
                                                href={getGuestListPath(club.slug, event.id, list.id, hostname)}
                                                className="group flex flex-col items-center gap-2 text-center"
                                            >
                                                <span className="relative block h-20 w-20 overflow-hidden rounded-full bg-zinc-900 ring-2 ring-zinc-700 transition group-hover:ring-zinc-400 group-active:scale-95">
                                                    {list.birthday?.photo ? (
                                                        // eslint-disable-next-line @next/next/no-img-element
                                                        <img src={list.birthday.photo} alt={list.birthday.name} className="h-full w-full object-cover" />
                                                    ) : (
                                                        <Cake className="m-6 h-8 w-8 text-zinc-600" strokeWidth={1.5} />
                                                    )}
                                                </span>
                                                <span className="line-clamp-2 text-[11px] uppercase leading-tight tracking-[0.08em]">
                                                    {list.birthday?.name ?? list.title}
                                                </span>
                                                <span className="text-[10px] uppercase tracking-[0.12em] text-zinc-500">
                                                    {list.guestCount || 0} na lista
                                                </span>
                                            </a>
                                        ))}
                                    </div>

                                    <MenuButton
                                        label="Comemorar nessa data"
                                        icon={Cake}
                                        href={`${birthdayPath}?evento=${encodeURIComponent(event.id)}`}
                                        variant="outline"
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

                    <DashedDivider />
                    <p className="text-center text-[10px] uppercase tracking-[0.2em] text-zinc-600">© {new Date().getFullYear()} · Club by Wabes</p>
                </div>
            </main>
        </div>
    );
}
