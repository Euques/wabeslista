'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, type Timestamp } from 'firebase/firestore';
import { Bell, BellOff, BellRing, Cake, CalendarDays, ClipboardList, Loader2, Megaphone, ShoppingBag, Ticket, UserPlus, Wine, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { Switch } from '@/components/ui/switch';
import { usePushToggle } from '@/components/club/club-app';
import { useAccount } from '@/lib/roles';
import { SUPER_ADMIN_EMAIL } from '@/lib/super-admin';
import { readTopics, setTopic, testPush } from '@/lib/push';
import { useFirebaseApp } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { ACCOUNT_KINDS, PUBLIC_KINDS, STAFF_KINDS, type KindInfo, type NotificationKind } from '@/lib/notification-kinds';
import { cn } from '@/lib/utils';

type Item = { id: string; kind: NotificationKind; title: string; body?: string; url?: string; at: number; personal: boolean };

const ICONS: Record<NotificationKind, LucideIcon> = {
    evento: CalendarDays, promocao: Wine, aviso: Megaphone, aniversario: Cake, lista: ClipboardList, venda: ShoppingBag, cadastro: UserPlus,
};

const toMillis = (v: unknown) => (v as Timestamp | undefined)?.toMillis?.() ?? 0;

/** "agora", "há 5 min", "há 3 h", "ontem", "12/12". */
function when(ms: number): string {
    if (!ms) return '';
    const diff = Date.now() - ms;
    if (diff < 60_000) return 'agora';
    if (diff < 3_600_000) return `há ${Math.floor(diff / 60_000)} min`;
    if (diff < 86_400_000) return `há ${Math.floor(diff / 3_600_000)} h`;
    if (diff < 2 * 86_400_000) return 'ontem';
    return new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

/** Mesmo endereço no app: abre por dentro (sem sair do app instalado). */
function sameSitePath(url?: string): string | null {
    if (!url) return null;
    try {
        const u = new URL(url, window.location.href);
        return u.origin === window.location.origin ? u.pathname + u.search : null;
    } catch {
        return null;
    }
}

/**
 * Notificações do clube: liga e desliga neste aparelho, escolhe os tipos e mostra as recebidas.
 * Para todos: festas, promoções e avisos. Com conta: a lista de aniversário. Dono e gerente: vendas, listas e cadastros.
 */
export function NotificationsClient({ club }: { club: { id: string; name: string; adminUids?: string[] } }) {
    const firestore = useFirestore();
    const app = useFirebaseApp();
    const { toast } = useToast();
    const [testing, setTesting] = useState(false);
    const sendTest = async () => {
        setTesting(true);
        try {
            const r = await testPush(app, firestore, club.id);
            toast(r.ok ? { title: 'Teste enviado', description: r.text } : { variant: 'destructive', title: 'Teste não entregue', description: r.text });
        } catch (e: any) {
            toast({ variant: 'destructive', title: 'Teste não entregue', description: `Erro: ${String(e?.code || e?.name || e?.message || 'desconhecido')}` });
        } finally {
            setTesting(false);
        }
    };
    const { user, account } = useAccount();
    const { state, busy, toggle } = usePushToggle(club.id, club.name);

    const isStaff = !!user && (
        (club.adminUids ? club.adminUids.includes(user.uid) : user.uid === club.id)
        || !!account?.managerOf?.includes(club.id)
        || user.email === SUPER_ADMIN_EMAIL
    );

    // Tipos ligados neste aparelho (sem escolha: ligado)
    const [topics, setTopics] = useState<Partial<Record<NotificationKind, boolean>>>({});
    useEffect(() => setTopics(readTopics(club.id)), [club.id]);
    const changeTopic = (kind: NotificationKind, on: boolean) => {
        setTopics(t => ({ ...t, [kind]: on }));
        setTopic(firestore, club.id, kind, on).catch(e => console.warn('Escolha não salva:', e));
    };

    // Recebidas: as do clube (para todos) e as da conta (só deste clube)
    const [clubItems, setClubItems] = useState<Item[] | null>(null);
    const [mine, setMine] = useState<Item[]>([]);
    useEffect(() => {
        const q = query(collection(firestore, 'nightclubProfiles', club.id, 'notifications'), orderBy('createdAt', 'desc'), limit(30));
        return onSnapshot(q, snap => setClubItems(snap.docs.map(d => {
            const x = d.data();
            return { id: d.id, kind: x.kind, title: x.title, body: x.body, url: x.url, at: toMillis(x.createdAt), personal: false };
        })), () => setClubItems([]));
    }, [firestore, club.id]);
    useEffect(() => {
        if (!user) { setMine([]); return; }
        const q = query(collection(firestore, 'accounts', user.uid, 'notifications'), orderBy('createdAt', 'desc'), limit(100));
        return onSnapshot(q, snap => setMine(snap.docs.filter(d => d.data().clubId === club.id).map(d => {
            const x = d.data();
            return { id: d.id, kind: x.kind, title: x.title, body: x.body, url: x.url, at: toMillis(x.createdAt), personal: true };
        })), () => setMine([]));
    }, [firestore, club.id, user]);

    const items = useMemo(() => [...(clubItems || []), ...mine].sort((a, b) => b.at - a.at), [clubItems, mine]);

    const removeMine = (id: string) => {
        if (user) deleteDoc(doc(firestore, 'accounts', user.uid, 'notifications', id)).catch(() => {});
    };

    const groups: { title: string; kinds: KindInfo[] }[] = [
        { title: 'Novidades da casa', kinds: PUBLIC_KINDS },
        ...(user ? [{ title: 'Minha conta', kinds: ACCOUNT_KINDS }] : []),
        ...(isStaff ? [{ title: 'Equipe da casa', kinds: STAFF_KINDS }] : []),
    ];

    const on = state === 'on';

    return (
        <div className="space-y-8">
            <h1 className="text-2xl font-black uppercase tracking-tight text-white">Notificações</h1>

            {/* Neste aparelho: ligar ou desligar */}
            <section className="flex items-center gap-4 rounded-3xl bg-card p-4">
                <span className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-full', on ? 'bg-white text-black' : 'bg-zinc-800 text-white')}>
                    {on ? <BellRing className="h-6 w-6" strokeWidth={1.75} /> : state === 'denied' ? <BellOff className="h-6 w-6" strokeWidth={1.75} /> : <Bell className="h-6 w-6" strokeWidth={1.75} />}
                </span>
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold uppercase tracking-[0.04em] text-white">
                        {on ? 'Ligadas neste aparelho' : state === 'denied' ? 'Bloqueadas no navegador' : 'Desligadas neste aparelho'}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        {state === 'needs-install' ? 'No iPhone e no iPad, instale o app na tela de início para receber.'
                            : state === 'unsupported' ? 'Este navegador não recebe notificações. As novidades continuam aqui embaixo.'
                            : state === 'denied' ? 'Libere as notificações deste site nas configurações do navegador.'
                            : on ? `Você recebe as novidades do ${club.name} no celular.`
                            : 'Ligue para receber as novidades no celular.'}
                    </p>
                </div>
                {state && state !== 'unsupported' && state !== 'denied' && (
                    <button
                        type="button"
                        onClick={toggle}
                        disabled={busy}
                        className={cn('flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[11px] font-bold uppercase tracking-[0.06em] transition active:scale-95 disabled:opacity-60',
                            on ? 'bg-zinc-800 text-white hover:bg-zinc-700' : 'bg-white text-black')}
                    >
                        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                        {on ? 'Desligar' : 'Ligar'}
                    </button>
                )}
            </section>

            {/* Teste: confere se este aparelho recebe (e mostra o motivo se não) */}
            {on && (
                <button type="button" onClick={sendTest} disabled={testing} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-zinc-800 text-xs font-bold uppercase tracking-[0.06em] text-white transition hover:bg-zinc-700 active:scale-[0.98] disabled:opacity-60">
                    {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />} Enviar teste para este aparelho
                </button>
            )}

            {/* O que receber (só com as notificações ligadas) */}
            {on && (
                <section className="space-y-4">
                    {groups.map(g => (
                        <div key={g.title} className="space-y-2">
                            <h2 className="px-1 text-xs font-bold uppercase tracking-[0.08em] text-zinc-400">{g.title}</h2>
                            <div className="divide-y divide-zinc-800 rounded-3xl bg-card">
                                {g.kinds.map(k => {
                                    const Icon = ICONS[k.kind];
                                    const checked = topics[k.kind] !== false;
                                    return (
                                        <label key={k.kind} className="flex cursor-pointer items-center gap-3 px-4 py-3.5">
                                            <Icon className="h-5 w-5 shrink-0 text-white" strokeWidth={1.75} />
                                            <span className="min-w-0 flex-1">
                                                <span className="block text-sm text-white">{k.label}</span>
                                                <span className="block truncate text-xs text-muted-foreground">{k.hint}</span>
                                            </span>
                                            <Switch checked={checked} onCheckedChange={v => changeTopic(k.kind, v)} aria-label={k.label} />
                                        </label>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </section>
            )}

            {/* Recebidas */}
            <section className="space-y-2">
                <h2 className="px-1 text-xs font-bold uppercase tracking-[0.08em] text-zinc-400">Recebidas</h2>
                {clubItems === null ? (
                    <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-zinc-500" /></div>
                ) : items.length === 0 ? (
                    <div className="rounded-3xl bg-card px-4 py-10 text-center">
                        <Ticket className="mx-auto mb-3 h-8 w-8 text-zinc-600" strokeWidth={1.5} />
                        <p className="text-sm text-muted-foreground">Nenhuma notificação ainda.</p>
                    </div>
                ) : (
                    <ul className="space-y-2">
                        {items.map(item => {
                            const Icon = ICONS[item.kind] || Bell;
                            const inner = (
                                <>
                                    <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', item.personal ? 'bg-white text-black' : 'bg-zinc-800 text-white')}>
                                        <Icon className="h-5 w-5" strokeWidth={1.75} />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-baseline justify-between gap-3">
                                            <span className="min-w-0 text-sm font-semibold text-white">{item.title}</span>
                                            <span className="shrink-0 text-[11px] text-zinc-500">{when(item.at)}</span>
                                        </span>
                                        {item.body && <span className="mt-0.5 block text-xs text-muted-foreground">{item.body}</span>}
                                    </span>
                                </>
                            );
                            const path = sameSitePath(item.url);
                            const cls = 'flex min-w-0 flex-1 items-start gap-3 p-3.5 text-left';
                            return (
                                <li key={`${item.personal ? 'm' : 'c'}-${item.id}`} className="flex items-start rounded-3xl bg-card transition-colors hover:bg-zinc-800/70">
                                    {path ? <Link href={path} className={cls}>{inner}</Link>
                                        : item.url ? <a href={item.url} className={cls}>{inner}</a>
                                        : <div className={cls}>{inner}</div>}
                                    {item.personal && (
                                        <button type="button" onClick={() => removeMine(item.id)} aria-label="Apagar notificação" className="m-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-700 hover:text-white">
                                            <X className="h-4 w-4" />
                                        </button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>
        </div>
    );
}
