'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { arrayRemove, collection, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { Loader2, Plus, Search, Store, UsersRound, X } from 'lucide-react';
import { useFirestore, useUser } from '@/firebase';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { EditorPanel } from '@/components/editor-panel';
import { useToast } from '@/hooks/use-toast';
import { confirmAction } from '@/components/confirm-dialog';
import { cn, generateSlug } from '@/lib/utils';
import { promoterLinks, ROLE_LABELS, type Account, type AccountRole } from '@/lib/roles';
import { isPlatformSuperAdmin } from '@/lib/super-admin';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

interface ClubRow {
    id: string;
    name: string;
    slug: string;
    /** Administradores (sem a lista na casa antiga: a conta com o ID da casa) */
    admins: string[];
    explicit: boolean;
}

interface Row {
    uid: string;
    /** Papel base da conta (cliente, promoter, hostess; "dono" = cadastrou a própria casa) */
    role: AccountRole;
    email: string;
    name?: string;
    /** Foto do perfil (ou o logo da casa, para donos antigos sem foto) */
    photo?: string;
    /** Casas que a conta administra */
    houses: ClubRow[];
    /** Promoter/hostess: casa a que está ligada */
    linkedClub?: string;
    /** Casas em que é gerente */
    managerOf?: string[];
    /** Casas em que faz a portaria com a própria conta */
    hostessAt?: string[];
    /** Casas em que é promoter */
    promoterAt?: string[];
}

type Filter = 'all' | 'admins' | 'staff' | 'promoter' | 'client';
const FILTERS: { id: Filter; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'admins', label: 'Donos' },
    { id: 'staff', label: 'Hostess' },
    { id: 'promoter', label: 'Promoters' },
    { id: 'client', label: 'Clientes' },
];

const inputClass = 'h-11 w-full rounded-xl border border-white/10 bg-zinc-900 px-3 text-sm outline-none focus:border-white/40';

/**
 * Super admin: todas as contas e as casas de cada uma. Toda conta é cliente; em cima disso,
 * ela pode administrar casas (o super admin cria a casa e escolhe o dono, ou passa uma casa
 * existente para outra conta), ser hostess (o dono cria) ou promoter (convite do dono).
 */
export default function SuperAdminAccountsPage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const router = useRouter();
    const { toast } = useToast();

    const [allowed, setAllowed] = useState<boolean | null>(null);
    useEffect(() => {
        if (isUserLoading) return;
        if (!user || !firestore) { router.push('/login'); return; }
        isPlatformSuperAdmin(firestore, user).then(ok => {
            setAllowed(ok);
            if (!ok) router.push('/');
        });
    }, [user, isUserLoading, firestore, router]);

    const [rows, setRows] = useState<Row[] | null>(null);
    const [clubs, setClubs] = useState<ClubRow[]>([]);
    const load = async () => {
        if (!firestore) return;
        const [accounts, clubSnap, staff] = await Promise.all([
            getDocs(collection(firestore, 'accounts')),
            getDocs(collection(firestore, 'nightclubProfiles')),
            getDocs(collection(firestore, 'staffAccess')),
        ]);
        const clubList: ClubRow[] = clubSnap.docs.map(d => {
            const data = d.data() as { name?: string; slug?: string; adminUids?: string[] };
            return { id: d.id, name: data.name || 'Casa sem nome', slug: data.slug || '', admins: data.adminUids || [d.id], explicit: !!data.adminUids };
        }).sort((a, b) => a.name.localeCompare(b.name));
        const clubName = new Map(clubList.map(c => [c.id, c.name]));
        // Foto de quem ainda não pôs foto no perfil: o logo da casa que ele criou
        const logo = new Map(clubSnap.docs.map(d => [d.id, String(d.data().profilePictureUrl || '')]).filter(([, v]) => v) as [string, string][]);
        const housesOf = (uid: string) => clubList.filter(c => c.admins.includes(uid));

        const byUid = new Map<string, Row>();
        accounts.forEach(d => {
            const a = d.data() as Omit<Account, 'id'>;
            byUid.set(d.id, {
                uid: d.id, role: a.role, email: a.email || '', name: a.nickname || a.name, houses: housesOf(d.id),
                photo: a.photo || logo.get(d.id),
                linkedClub: a.clubId ? clubName.get(a.clubId) : undefined,
                managerOf: (a.managerOf || []).map(id => clubName.get(id)).filter((n): n is string => !!n),
                promoterAt: promoterLinks({ ...a, id: d.id }).map(l => clubName.get(l.clubId)).filter((n): n is string => !!n),
            });
        });
        // Donos sem documento de conta (contas antigas): vêm das casas
        clubList.forEach(c => c.admins.forEach(uid => {
            if (byUid.has(uid)) return;
            const email = String(clubSnap.docs.find(d => d.id === c.id)?.data().email || '');
            byUid.set(uid, { uid, role: 'owner', email: uid === c.id ? email : '', houses: housesOf(uid), photo: logo.get(uid) });
        }));
        // Hostess: acessos criados pelos donos
        staff.forEach(d => {
            const s = d.data() as { uid?: string; login?: string; email?: string; clubId?: string; clubName?: string };
            const uid = s.uid || d.id;
            const existing = byUid.get(uid);
            if (existing) {
                const n = s.clubName || (s.clubId && clubName.get(s.clubId));
                if (n && existing.role !== 'staff') existing.hostessAt = [...(existing.hostessAt || []), n];
                return;
            }
            byUid.set(uid, { uid, role: 'staff', email: s.login ? `login: ${s.login}` : s.email || '', houses: [], linkedClub: s.clubName || (s.clubId && clubName.get(s.clubId)) || undefined });
        });
        setClubs(clubList);
        setRows([...byUid.values()].sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email)));
    };
    useEffect(() => {
        if (allowed) load().catch(() => { setRows([]); toast({ variant: 'destructive', title: 'Não deu para carregar as contas', description: 'Confira se as regras do banco foram publicadas.' }); });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [allowed]);

    const [filter, setFilter] = useState<Filter>('all');
    const [search, setSearch] = useState('');
    const matches = (r: Row, f: Filter) =>
        f === 'all' || (f === 'admins' ? r.houses.length > 0 : f === 'staff' ? r.role === 'staff' || !!r.hostessAt?.length : f === 'promoter' ? !!r.promoterAt?.length : r.role === f || (f === 'client' && r.role === 'promoter')) && (f !== 'client' || r.houses.length === 0);
    const visible = useMemo(() => {
        const term = search.trim().toLowerCase();
        return (rows || []).filter(r => matches(r, filter)
            && (!term || r.email.toLowerCase().includes(term) || r.name?.toLowerCase().includes(term)
                || r.houses.some(h => h.name.toLowerCase().includes(term)) || r.linkedClub?.toLowerCase().includes(term)));
    }, [rows, filter, search]);
    const counts = useMemo(() => Object.fromEntries(FILTERS.map(f => [f.id, (rows || []).filter(r => matches(r, f.id)).length])), [rows]);

    // Painel "Casas" de uma conta: dar uma casa existente, criar uma nova, ou tirar
    const [panelRow, setPanelRow] = useState<Row | null>(null);
    const [pick, setPick] = useState('');
    const [newName, setNewName] = useState('');
    const [busy, setBusy] = useState(false);
    const who = (r: Row) => r.name || r.email || 'esta conta';

    const syncStaffAdmins = async (clubId: string, admins: string[]) => {
        if (!firestore) return;
        const snap = await getDocs(query(collection(firestore, 'staffAccess'), where('clubId', '==', clubId))).catch(() => null);
        if (!snap || snap.empty) return;
        const batch = writeBatch(firestore);
        snap.forEach(d => batch.update(d.ref, { adminUids: admins }));
        await batch.commit().catch(() => {});
    };

    const uniqueSlug = async (base: string) => {
        let slug = base || 'casa';
        for (let i = 2; i < 50; i++) {
            const taken = await getDocs(query(collection(firestore!, 'nightclubProfiles'), where('slug', '==', slug), limit(1)));
            if (taken.empty) return slug;
            slug = `${base}-${i}`;
        }
        return `${base}-${Date.now()}`;
    };

    const giveHouse = async () => {
        if (!firestore || !panelRow) return;
        const row = panelRow;
        const creating = pick === 'new';
        const club = clubs.find(c => c.id === pick);
        if (creating && newName.trim().length < 2) { toast({ variant: 'destructive', title: 'Digite o nome da casa' }); return; }
        if (!creating && !club) { toast({ variant: 'destructive', title: 'Escolha uma casa' }); return; }
        const currentOwners = club ? club.admins.filter(u => u !== row.uid).map(u => rows?.find(r => r.uid === u)).map(r => (r ? who(r) : 'a conta antiga')) : [];
        const ok = await confirmAction({
            title: creating ? `Criar "${newName.trim()}" para ${who(row)}?` : `${who(row)} vira dono de ${club!.name}?`,
            description: creating
                ? 'A casa nova nasce com esta conta como dona. Ela completa o perfil pelo painel.'
                : currentOwners.length
                    ? `Quem administra hoje (${currentOwners.join(', ')}) deixa de administrar. Agenda, listas e cardápio continuam na casa.`
                    : 'A conta passa a administrar a casa.',
            confirmText: creating ? 'Criar casa' : 'Passar a casa',
        });
        if (!ok) return;
        setBusy(true);
        try {
            if (creating) {
                const name = newName.trim();
                const slug = await uniqueSlug(generateSlug(name));
                const ref = doc(collection(firestore, 'nightclubProfiles'));
                await setDoc(ref, {
                    id: ref.id,
                    name,
                    slug,
                    email: row.email.includes('@') ? row.email : null,
                    adminUids: [row.uid],
                    bio: '', address: '', location: '', tags: [], whatsapp: '', customDomain: '',
                    socials: {},
                    profilePictureUrl: `https://avatar.vercel.sh/${slug}.png`,
                    coverPhotoUrl: `https://picsum.photos/seed/${slug}/1200/400`,
                    createdAt: serverTimestamp(),
                    verified: false,
                    isSuperAdmin: false,
                    isActive: true,
                });
            } else {
                await updateDoc(doc(firestore, 'nightclubProfiles', club!.id), { adminUids: [row.uid] });
                await syncStaffAdmins(club!.id, [row.uid]);
            }
            toast({ title: creating ? 'Casa criada!' : 'Casa passada!', description: `${who(row)} já administra pelo painel.` });
            setPanelRow(null);
            await load();
        } catch (err) {
            const code = (err as { code?: string })?.code;
            toast({ variant: 'destructive', title: 'Não foi possível salvar', description: code === 'permission-denied' ? 'Confira se as regras do banco foram publicadas.' : 'Tente de novo.' });
        } finally {
            setBusy(false);
        }
    };

    const removeHouse = async (row: Row, club: ClubRow) => {
        if (!firestore) return;
        const ok = await confirmAction({
            title: `Tirar ${club.name} de ${who(row)}?`,
            description: club.admins.length > 1
                ? 'A conta deixa de administrar a casa. Os outros administradores continuam.'
                : 'A casa fica sem dono (só você administra) até você passar para outra conta. Nada é apagado.',
            confirmText: 'Tirar',
            destructive: true,
        });
        if (!ok) return;
        setBusy(true);
        try {
            const admins = club.admins.filter(u => u !== row.uid);
            if (club.explicit) await updateDoc(doc(firestore, 'nightclubProfiles', club.id), { adminUids: arrayRemove(row.uid) });
            else await updateDoc(doc(firestore, 'nightclubProfiles', club.id), { adminUids: admins });
            await syncStaffAdmins(club.id, admins);
            toast({ title: 'Pronto', description: `${who(row)} não administra mais ${club.name}.` });
            setPanelRow(null);
            await load();
        } catch {
            toast({ variant: 'destructive', title: 'Não foi possível salvar' });
        } finally {
            setBusy(false);
        }
    };

    if (!allowed) {
        return (
            <div className="flex min-h-screen flex-col bg-background">
                <Header />
                <div className="flex flex-1 items-center justify-center"><Loader2 className="h-10 w-10 animate-spin text-zinc-500" /></div>
            </div>
        );
    }

    return (
        <div className="flex min-h-screen flex-col bg-background text-white">
            <Header />
            <main className="container mx-auto flex-1 space-y-5 p-4 lg:p-6">
                <div className="flex items-center gap-3">
                    <UsersRound className="h-6 w-6" strokeWidth={1.75} />
                    <h1 className="text-2xl font-black uppercase tracking-tight">Contas e casas</h1>
                </div>
                <p className="max-w-2xl text-sm text-zinc-400">
                    Toda conta é cliente. Aqui você cria uma casa e escolhe o dono, ou passa uma casa para outra conta.
                    A hostess é criada pelo dono na portaria e o promoter entra pelo convite do dono, na página Promoters.
                </p>

                <div className="relative max-w-lg">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por e-mail, nome ou casa" className={cn(inputClass, 'pl-9')} />
                </div>

                <div className="flex flex-wrap gap-2">
                    {FILTERS.map(f => (
                        <button
                            key={f.id}
                            type="button"
                            onClick={() => setFilter(f.id)}
                            className={cn('h-9 rounded-full px-4 text-[11px] font-bold uppercase tracking-[0.06em]', filter === f.id ? 'bg-white text-black' : 'bg-zinc-800 text-zinc-300')}
                        >
                            {f.label} {counts[f.id] ? `(${counts[f.id]})` : ''}
                        </button>
                    ))}
                </div>

                {!rows ? (
                    <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-zinc-500" /></div>
                ) : visible.length === 0 ? (
                    <p className="rounded-2xl bg-card p-6 text-center text-sm text-zinc-500">Nenhuma conta encontrada.</p>
                ) : (
                    <ul className="grid gap-3 md:grid-cols-2">
                        {visible.map(r => (
                            <li key={r.uid} className="flex items-start gap-4 rounded-2xl bg-card p-4">
                                <Avatar className="h-14 w-14 shrink-0">
                                    {r.photo && <AvatarImage src={r.photo} alt="" className="object-cover" />}
                                    <AvatarFallback className="bg-zinc-800 text-sm font-bold uppercase">
                                        {(r.name || r.email.replace(/^login: /, '') || '?').slice(0, 2)}
                                    </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0 flex-1 space-y-3">
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        {r.houses.length > 0 && <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-black">Dono</span>}
                                        {!!r.hostessAt?.length && <span className="rounded-full bg-zinc-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em]">Hostess</span>}
                                        {!!r.managerOf?.length && <span className="rounded-full bg-zinc-500 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em]">Gerente</span>}
                                        {!!r.promoterAt?.length && <span className="rounded-full bg-zinc-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em]">Promoter</span>}
                                        {r.role === 'staff' && (
                                            <span className="rounded-full bg-zinc-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em]">{ROLE_LABELS[r.role]}</span>
                                        )}
                                        {r.role !== 'staff' && <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-zinc-300">Cliente</span>}
                                        {r.uid === user?.uid && <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-zinc-500">Você</span>}
                                    </div>
                                    <p className="mt-1.5 truncate text-sm font-semibold">{r.name || r.email || (r.houses[0] ? `Dono de ${r.houses[0].name} (sem e-mail guardado)` : r.uid)}</p>
                                    <p className="line-clamp-2 text-xs text-zinc-400">
                                        {[r.name ? r.email : '', ...r.houses.map(h => h.name), ...(r.managerOf || []).map(n => `Gerente em ${n}`), ...(r.hostessAt || []).map(n => `Hostess em ${n}`), ...(r.promoterAt || []).map(n => `Promoter em ${n}`), r.role === 'staff' && r.linkedClub ? `Hostess em ${r.linkedClub}` : ''].filter(Boolean).join(' · ') || '—'}
                                    </p>
                                </div>
                                {r.role !== 'staff' && (
                                    <button
                                        type="button"
                                        onClick={() => { setPanelRow(r); setPick(''); setNewName(''); }}
                                        className="flex h-9 items-center gap-2 rounded-full bg-zinc-700 px-4 text-[11px] font-bold uppercase tracking-[0.06em] hover:bg-zinc-600"
                                    >
                                        <Store className="h-4 w-4" /> Casas
                                    </button>
                                )}
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
                <Link href="/super-admin/painel" className="inline-block text-sm text-zinc-400 underline">Voltar para Gerenciar clubes</Link>
            </main>
            <Footer />

            <EditorPanel
                open={!!panelRow}
                onOpenChange={open => { if (!open) setPanelRow(null); }}
                title={panelRow && (panelRow.name || panelRow.email) ? `Casas de ${who(panelRow)}` : 'Casas da conta'}
                footer={
                    <button type="button" disabled={busy || !pick} onClick={giveHouse} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-bold uppercase tracking-[0.06em] text-black disabled:opacity-40">
                        {busy && <Loader2 className="h-4 w-4 animate-spin" />} {pick === 'new' ? 'Criar casa' : 'Passar a casa'}
                    </button>
                }
            >
                {panelRow && (
                    <div className="space-y-5">
                        <section className="space-y-2">
                            <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Administra</h3>
                            {panelRow.houses.length === 0 ? (
                                <p className="text-sm text-zinc-500">Nenhuma casa.</p>
                            ) : panelRow.houses.map(h => (
                                <div key={h.id} className="flex items-center gap-3 rounded-xl bg-zinc-900 px-3 py-2.5">
                                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{h.name}</span>
                                    <button type="button" disabled={busy} onClick={() => removeHouse(panelRow, h)} aria-label={`Tirar ${h.name}`} className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white">
                                        <X className="h-4 w-4" />
                                    </button>
                                </div>
                            ))}
                        </section>
                        <section className="space-y-2">
                            <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Dar uma casa</h3>
                            <select value={pick} onChange={e => setPick(e.target.value)} className={inputClass}>
                                <option value="">Escolha…</option>
                                <option value="new">+ Criar uma casa nova</option>
                                {clubs.filter(c => !panelRow.houses.some(h => h.id === c.id)).map(c => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                            </select>
                            {pick === 'new' && (
                                <div className="flex items-center gap-2">
                                    <Plus className="h-4 w-4 shrink-0 text-zinc-500" />
                                    <input className={inputClass} value={newName} onChange={e => setNewName(e.target.value)} placeholder="Nome da casa" maxLength={60} autoFocus />
                                </div>
                            )}
                            {pick && pick !== 'new' && (
                                <p className="text-xs text-zinc-500">Quem administra essa casa hoje deixa de administrar; tudo o que está nela continua.</p>
                            )}
                        </section>
                    </div>
                )}
            </EditorPanel>
        </div>
    );
}
