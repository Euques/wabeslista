'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { collection, doc, getDoc, getDocs, limit, orderBy, query, where, setDoc, serverTimestamp } from 'firebase/firestore';
import { Check, Copy, Loader2, Megaphone } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { useToast } from '@/hooks/use-toast';
import { promoterLinks, useAccount } from '@/lib/roles';
import { formatPrice } from '@/lib/menu';
import { promoterEarnings, promoterLink } from '@/lib/promoter';
import { cn, formatEventDateBRT, getClubUrl, getSafeDate } from '@/lib/utils';
import type { Event, NightclubProfile, Promoter } from '@/types';

type GuestRow = { id: string; name: string; checkedIn: boolean; list: string };

/**
 * Área do promoter (conta ligada pelo convite do dono): o link pessoal, e por festa
 * os nomes que ele trouxe, quem entrou e quanto ganhou. Só vê os nomes dele.
 */
export default function PromoterHomePage() {
    const { user, account, isLoading } = useAccount();
    const firestore = useFirestore();
    const router = useRouter();
    const { toast } = useToast();

    useEffect(() => {
        if (isLoading) return;
        if (!user) router.push('/login');
    }, [user, isLoading, router]);

    // Casas em que a conta é promoter: escolhe qual ver (a última fica guardada)
    const links = useMemo(() => promoterLinks(account), [account]);
    const [activeClub, setActiveClub] = useState('');
    useEffect(() => {
        if (!links.length) return;
        let saved = '';
        try { saved = localStorage.getItem('promoter:active') || ''; } catch { /* */ }
        setActiveClub(prev => (links.some(l => l.clubId === prev) ? prev : links.some(l => l.clubId === saved) ? saved : links[0].clubId));
    }, [links]);
    const pick = (id: string) => {
        setActiveClub(id);
        setPromoter(undefined);
        setGuests(null);
        try { localStorage.setItem('promoter:active', id); } catch { /* */ }
    };
    const clubId = links.find(l => l.clubId === activeClub)?.clubId;
    const promoterId = links.find(l => l.clubId === activeClub)?.promoterId;
    const isPromoter = links.length > 0;

    // Nomes das casas (para o seletor)
    const [clubNames, setClubNames] = useState<Record<string, string>>({});
    useEffect(() => {
        if (!firestore || links.length < 2) return;
        Promise.all(links.map(l => getDoc(doc(firestore, 'nightclubProfiles', l.clubId)).then(s => [l.clubId, String(s.data()?.name || 'Casa')] as const).catch(() => [l.clubId, 'Casa'] as const)))
            .then(entries => setClubNames(Object.fromEntries(entries)));
    }, [firestore, links]);

    const [club, setClub] = useState<NightclubProfile | null>(null);
    const [promoter, setPromoter] = useState<Promoter | null | undefined>(undefined);
    const [events, setEvents] = useState<Event[]>([]);
    const [eventId, setEventId] = useState('');

    useEffect(() => {
        if (!firestore || !clubId || !promoterId) return;
        (async () => {
            const [c, p] = await Promise.all([
                getDoc(doc(firestore, 'nightclubProfiles', clubId)),
                getDoc(doc(firestore, 'nightclubProfiles', clubId, 'promoters', promoterId)).catch(() => null),
            ]);
            setClub(c.exists() ? ({ ...(c.data() as NightclubProfile), id: c.id }) : null);
            setPromoter(p?.exists() ? ({ ...(p.data() as Promoter), id: p.id }) : null);
            const agenda = await getDocs(query(collection(firestore, 'nightclubProfiles', clubId, 'agenda'), orderBy('date', 'desc'), limit(30)));
            const list = agenda.docs.map(d => ({ ...(d.data() as Event), id: d.id }));
            setEvents(list);
            // Começa pela próxima festa (ou a mais recente)
            const now = Date.now() - 12 * 60 * 60 * 1000;
            const upcoming = [...list].reverse().find(ev => (getSafeDate(ev.date)?.getTime() ?? 0) >= now);
            setEventId((upcoming || list[0])?.id || '');
        })().catch(() => setPromoter(null));
    }, [firestore, clubId, promoterId]);

    // Cartão público do promoter: apelido (ou primeiro nome) e foto da conta dele, para o
    // "Adicionado por" nos ingressos dos convidados que ele traz
    useEffect(() => {
        if (!firestore || !clubId || !promoterId || !promoter || !account) return;
        const first = (account.name || user?.displayName || promoter.name || '').trim().split(/\s+/)[0] || '';
        const name = (account.nickname?.trim() || (first ? first.charAt(0).toUpperCase() + first.slice(1).toLowerCase() : promoter.name)).slice(0, 40);
        if (name.length < 2) return;
        setDoc(doc(firestore, 'nightclubProfiles', clubId, 'promoterProfiles', promoterId), {
            name,
            ...(account.photo ? { photo: account.photo } : {}),
            updatedAt: serverTimestamp(),
        }).catch(() => {});
    }, [firestore, clubId, promoterId, promoter, account, user?.displayName]);

    // Nomes que este promoter trouxe na festa escolhida
    const [guests, setGuests] = useState<GuestRow[] | null>(null);
    useEffect(() => {
        if (!firestore || !clubId || !promoterId || !eventId || !promoter) { setGuests(null); return; }
        let cancelled = false;
        setGuests(null);
        (async () => {
            const lists = await getDocs(collection(firestore, 'nightclubProfiles', clubId, 'agenda', eventId, 'guestLists'));
            const rows: GuestRow[] = [];
            await Promise.all(lists.docs.map(async l => {
                const snap = await getDocs(query(collection(l.ref, 'guests'), where('promoterId', '==', promoterId)));
                snap.forEach(g => rows.push({
                    id: g.id,
                    name: String(g.data().name || ''),
                    checkedIn: g.data().checkedIn === true,
                    list: String(l.data().title || 'Lista'),
                }));
            }));
            rows.sort((a, b) => a.name.localeCompare(b.name));
            if (!cancelled) setGuests(rows);
        })().catch(() => !cancelled && setGuests([]));
        return () => { cancelled = true; };
    }, [firestore, clubId, promoterId, eventId, promoter]);

    const [link, setLink] = useState('');
    useEffect(() => {
        if (!club?.slug || !promoterId) return;
        const base = getClubUrl(club, window.location.hostname);
        setLink(promoterLink(base.startsWith('http') ? base : `${window.location.origin}${base}`, promoterId));
    }, [club, promoterId]);

    const totals = useMemo(() => {
        const names = guests?.length || 0;
        const checkins = guests?.filter(g => g.checkedIn).length || 0;
        return { names, checkins, earned: promoter ? promoterEarnings(promoter, names, checkins) : 0 };
    }, [guests, promoter]);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(link);
            toast({ title: 'Link copiado!', description: 'Divulgue: quem colocar o nome por ele conta para você.' });
        } catch { /* sem permissão */ }
    };

    const shell = (children: React.ReactNode) => (
        <div className="flex min-h-screen flex-col bg-black text-white">
            <Header />
            <main className="container mx-auto w-full max-w-2xl flex-1 space-y-5 p-4 lg:p-6">{children}</main>
            <Footer />
        </div>
    );

    if (isLoading || !user || (isPromoter && promoter === undefined)) {
        return shell(<div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-zinc-500" /></div>);
    }
    if (!isPromoter || !promoter) {
        return shell(
            <div className="space-y-3 py-10 text-center">
                <Megaphone className="mx-auto h-8 w-8 text-zinc-500" strokeWidth={1.75} />
                <h1 className="text-xl font-black uppercase tracking-tight">Área do promoter</h1>
                <p className="text-sm text-zinc-400">
                    {isPromoter
                        ? 'O clube desligou o seu acesso de promoter. Fale com eles para receber um convite novo.'
                        : 'Esta conta não é de promoter. Para ter acesso, abra o link de convite que o clube mandou.'}
                </p>
            </div>,
        );
    }

    const rewardText = promoter.reward?.amount
        ? `${formatPrice(promoter.reward.amount)} ${promoter.reward.type === 'name' ? 'por nome na lista' : 'por pessoa que entrou'}`
        : '';

    return shell(
        <>
            {links.length > 1 && (
                <div className="flex flex-wrap gap-2">
                    {links.map(l => (
                        <button
                            key={l.clubId}
                            type="button"
                            onClick={() => l.clubId !== clubId && pick(l.clubId)}
                            className={cn('h-9 rounded-full px-4 text-[11px] font-bold uppercase tracking-[0.06em]', l.clubId === clubId ? 'bg-white text-black' : 'bg-zinc-800 text-zinc-300')}
                        >
                            {clubNames[l.clubId] || '…'}
                        </button>
                    ))}
                </div>
            )}
            <div className="flex items-center gap-3">
                <Megaphone className="h-6 w-6" strokeWidth={1.75} />
                <div>
                    <h1 className="text-2xl font-black uppercase tracking-tight">{promoter.name}</h1>
                    <p className="text-xs text-zinc-400">Promoter do {club?.name}{rewardText ? ` · ${rewardText}` : ''}</p>
                </div>
            </div>

            {!promoter.active && (
                <p className="rounded-xl bg-zinc-800 p-3 text-sm text-zinc-300">Seu link está pausado pelo clube: nomes novos não contam para você agora.</p>
            )}

            {link && (
                <section className="space-y-2 rounded-2xl bg-card p-4">
                    <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Seu link</h2>
                    <button type="button" onClick={copy} className="flex w-full items-center gap-2 rounded-xl bg-zinc-900 px-3 py-3 text-left text-sm text-zinc-200 hover:bg-zinc-800">
                        <span className="min-w-0 flex-1 truncate">{link}</span>
                        <Copy className="h-4 w-4 shrink-0" />
                    </button>
                </section>
            )}

            <section className="space-y-4 rounded-2xl bg-card p-4">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Por festa</h2>
                {events.length === 0 ? (
                    <p className="text-sm text-zinc-500">O clube ainda não tem festas na agenda.</p>
                ) : (
                    <select value={eventId} onChange={e => setEventId(e.target.value)} className="h-11 w-full rounded-xl border border-white/10 bg-zinc-900 px-3 text-sm outline-none focus:border-white/40">
                        {events.map(ev => <option key={ev.id} value={ev.id}>{formatEventDateBRT(ev.date, false)} · {ev.title}</option>)}
                    </select>
                )}
                {eventId && (!guests ? (
                    <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-zinc-500" /></div>
                ) : (
                    <>
                        <div className="grid grid-cols-3 gap-2 text-center">
                            {[['Nomes', String(totals.names)], ['Entraram', String(totals.checkins)], ['Ganho', formatPrice(totals.earned)]].map(([label, value]) => (
                                <div key={label} className="rounded-xl bg-zinc-900 p-3">
                                    <p className="text-lg font-black tabular-nums">{value}</p>
                                    <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-zinc-500">{label}</p>
                                </div>
                            ))}
                        </div>
                        {guests.length === 0 ? (
                            <p className="text-sm text-zinc-500">Nenhum nome pelo seu link nesta festa ainda.</p>
                        ) : (
                            <ul className="divide-y divide-white/10">
                                {guests.map(g => (
                                    <li key={g.id} className="flex items-center gap-3 py-2.5">
                                        <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full', g.checkedIn ? 'bg-zinc-300 text-black' : 'bg-zinc-800')}>
                                            {g.checkedIn && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                                        </span>
                                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{g.name}</span>
                                        <span className="shrink-0 text-xs text-zinc-500">{g.list}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </>
                ))}
            </section>
        </>,
    );
}
