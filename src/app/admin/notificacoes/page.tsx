'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { collection, deleteDoc, doc, getDocs, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { BellRing, Loader2, Send } from 'lucide-react';
import { useDoc, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { Header } from '@/components/header';
import { useToast } from '@/hooks/use-toast';
import { formatEventDateBRT, getClubUrl, getSafeDate, isEventOver } from '@/lib/utils';
import type { Event, NightclubProfile } from '@/types';

const inputClass = 'h-11 w-full rounded-xl border border-white/10 bg-zinc-900 px-3 text-sm outline-none focus:border-white/40';

type Subscriber = { id: string; token: string; platform?: string };

/**
 * Notificações do clube: o dono escreve a notificação, escolhe a festa (o flyer vai junto
 * e o toque abre a página dela) e manda para todo mundo que ativou as notificações no perfil.
 */
export default function NotificacoesPage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const router = useRouter();
    const { toast } = useToast();

    const profileRef = useMemoFirebase(() => (user && firestore ? doc(firestore, 'nightclubProfiles', user.uid) : null), [user, firestore]);
    const { data: club, isLoading } = useDoc<NightclubProfile>(profileRef);

    useEffect(() => {
        if (!isUserLoading && !user) router.push('/login');
        else if (!isUserLoading && user && !isLoading && !club) router.push('/admin/profile');
    }, [user, isUserLoading, club, isLoading, router]);

    // Aparelhos inscritos, em tempo real
    const [subscribers, setSubscribers] = useState<Subscriber[] | null>(null);
    useEffect(() => {
        if (!firestore || !user) return;
        return onSnapshot(
            collection(firestore, 'nightclubProfiles', user.uid, 'pushTokens'),
            snap => setSubscribers(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Subscriber, 'id'>) }))),
            () => setSubscribers([]),
        );
    }, [firestore, user]);

    // Próximas festas
    const [events, setEvents] = useState<Event[]>([]);
    useEffect(() => {
        if (!firestore || !user) return;
        getDocs(query(collection(firestore, 'nightclubProfiles', user.uid, 'agenda'), orderBy('date', 'desc'), limit(40)))
            .then(snap => setEvents(snap.docs.map(d => ({ ...(d.data() as Event), id: d.id })).filter(ev => !isEventOver(ev)).reverse()))
            .catch(() => setEvents([]));
    }, [firestore, user]);

    // Endereço completo do app do clube (domínio próprio ou "/<slug>")
    const [site, setSite] = useState('');
    useEffect(() => {
        if (!club?.slug) return;
        const base = getClubUrl(club, window.location.hostname);
        setSite((base.startsWith('http') ? base : `${window.location.origin}${base}`).replace(/\/$/, ''));
    }, [club]);

    const [eventId, setEventId] = useState('');
    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');
    const [sending, setSending] = useState(false);
    const event = events.find(ev => ev.id === eventId);

    // Escolher a festa preenche a notificação (dá para editar depois)
    const pickEvent = (id: string) => {
        setEventId(id);
        const ev = events.find(e => e.id === id);
        if (!ev) return;
        setTitle(ev.title.slice(0, 80));
        // Subtítulo só se não repetir o nome da festa
        const extra = ev.subtitle && !ev.subtitle.toLowerCase().includes(ev.title.toLowerCase()) ? ev.subtitle : '';
        setBody([formatEventDateBRT(ev.date), extra].filter(Boolean).join(' · ').slice(0, 240));
    };

    const message = useMemo(() => {
        if (!site) return null;
        return {
            title: title.trim() || club?.name || '',
            body: body.trim(),
            url: event ? `${site}/eventos/${event.id}` : site,
            image: event ? `${site}/app/compartilhar/${event.id}` : undefined,
            icon: `${site}/app/icone/192`,
            tag: event ? `festa-${event.id}` : undefined,
        };
    }, [site, title, body, event, club?.name]);

    if (isUserLoading || isLoading || !club || !user || !firestore) {
        return (
            <div className="flex min-h-screen flex-col bg-background">
                <Header />
                <div className="flex flex-1 items-center justify-center"><Loader2 className="h-10 w-10 animate-spin text-zinc-500" /></div>
            </div>
        );
    }

    const count = subscribers?.length ?? 0;

    const send = async () => {
        if (!message || !title.trim()) { toast({ variant: 'destructive', title: 'Escreva o título da notificação' }); return; }
        if (!count) { toast({ variant: 'destructive', title: 'Ninguém ativou as notificações ainda' }); return; }
        if (!window.confirm(`Mandar esta notificação para ${count} ${count === 1 ? 'aparelho' : 'aparelhos'}? Depois de enviada não dá para desfazer.`)) return;
        setSending(true);
        try {
            const res = await fetch('/api/push', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
                body: JSON.stringify({ ...message, tokens: subscribers!.map(s => s.token) }),
            });
            const result = await res.json().catch(() => ({}));
            if (!res.ok) {
                toast({
                    variant: 'destructive',
                    title: 'Notificação não enviada',
                    description: result.error === 'permission'
                        ? 'O servidor ainda não tem permissão para enviar notificações (configuração do Firebase).'
                        : 'Tente de novo em instantes.',
                });
                return;
            }
            // Aparelhos que desativaram ou desinstalaram: sai da lista
            const invalid = new Set<string>(result.invalid || []);
            await Promise.all(subscribers!.filter(s => invalid.has(s.token)).map(s =>
                deleteDoc(doc(firestore, 'nightclubProfiles', user.uid, 'pushTokens', s.id)).catch(() => {})));
            toast({ title: 'Notificação enviada!', description: `Chegou em ${result.sent} ${result.sent === 1 ? 'aparelho' : 'aparelhos'}.` });
        } catch {
            toast({ variant: 'destructive', title: 'Notificação não enviada', description: 'Confira a internet e tente de novo.' });
        } finally {
            setSending(false);
        }
    };

    const byPlatform = (p: string) => subscribers?.filter(s => (s.platform || 'desktop') === p).length ?? 0;

    return (
        <div className="flex min-h-screen flex-col bg-background text-white">
            <Header />
            <main className="container mx-auto flex-1 space-y-6 p-4 lg:p-6">
                <div className="flex items-center gap-3">
                    <BellRing className="h-6 w-6" strokeWidth={1.75} />
                    <h1 className="text-2xl font-black uppercase tracking-tight">Notificações</h1>
                </div>
                <p className="max-w-2xl text-sm text-zinc-400">
                    Mande uma notificação para quem ativou as notificações do {club.name} no seu perfil
                    (no menu, em &ldquo;Ativar notificações&rdquo;). Escolha a festa para o flyer ir junto e o toque abrir a página dela.
                </p>

                <div className="grid gap-6 lg:grid-cols-2">
                    <section className="space-y-4 rounded-2xl bg-card p-4">
                        <div className="flex items-baseline justify-between gap-3">
                            <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Nova notificação</h2>
                            <p className="text-xs text-zinc-400">
                                {subscribers === null ? 'Carregando…' : (
                                    <>
                                        <span className="font-bold text-white">{count}</span> {count === 1 ? 'aparelho inscrito' : 'aparelhos inscritos'}
                                        {count > 0 && ` · ${byPlatform('android')} Android · ${byPlatform('ios')} iPhone · ${byPlatform('desktop')} computador`}
                                    </>
                                )}
                            </p>
                        </div>
                        <select className={inputClass} value={eventId} onChange={e => pickEvent(e.target.value)}>
                            <option value="">Sem festa (notificação geral, abre o perfil)</option>
                            {events.map(ev => (
                                <option key={ev.id} value={ev.id}>{formatEventDateBRT(ev.date, false)} · {ev.title}</option>
                            ))}
                        </select>
                        <input className={inputClass} placeholder="Título (ex.: Lista VIP aberta!)" value={title} onChange={e => setTitle(e.target.value)} maxLength={80} />
                        <textarea
                            className={`${inputClass} h-24 resize-none py-2`}
                            placeholder="Mensagem (ex.: Coloque seu nome até 23h e entre sem pagar)"
                            value={body}
                            onChange={e => setBody(e.target.value)}
                            maxLength={240}
                        />
                        <button
                            type="button"
                            onClick={send}
                            disabled={sending || !count}
                            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-[12px] font-bold uppercase tracking-[0.06em] text-black active:scale-[0.98] disabled:opacity-50"
                        >
                            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                            {count ? `Enviar para ${count} ${count === 1 ? 'aparelho' : 'aparelhos'}` : 'Ninguém inscrito ainda'}
                        </button>
                    </section>

                    {/* Prévia (Android e computador; no iPhone o flyer não aparece) */}
                    <section className="space-y-3 rounded-2xl bg-card p-4">
                        <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Prévia</h2>
                        <div className="overflow-hidden rounded-2xl bg-zinc-800">
                            <div className="flex gap-3 p-3">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                {message?.icon && <img src={message.icon} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />}
                                <div className="min-w-0">
                                    <p className="text-[11px] text-zinc-400">{club.name} · agora</p>
                                    <p className="truncate text-sm font-bold">{message?.title || 'Título da notificação'}</p>
                                    {message?.body && <p className="line-clamp-3 text-sm text-zinc-300">{message.body}</p>}
                                </div>
                            </div>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {message?.image && <img src={message.image} alt="" className="aspect-[1200/630] w-full object-cover" />}
                        </div>
                        <p className="text-xs text-zinc-500">
                            No Android e no computador o flyer aparece na notificação. No iPhone chega só o texto (o iPhone não mostra imagem
                            em notificação de site), e a pessoa precisa ter instalado o app do {club.name}.
                        </p>
                        {event && getSafeDate(event.date) && (
                            <p className="text-xs text-zinc-500">Ao tocar, abre a página da festa.</p>
                        )}
                    </section>
                </div>
            </main>
        </div>
    );
}
