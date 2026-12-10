'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { collection, doc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';
import { Loader2, Search, UsersRound } from 'lucide-react';
import { useFirestore, useUser } from '@/firebase';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { useToast } from '@/hooks/use-toast';
import { confirmAction } from '@/components/confirm-dialog';
import { cn } from '@/lib/utils';
import { ROLE_LABELS, type Account, type AccountRole } from '@/lib/roles';
import { isPlatformSuperAdmin } from '@/lib/super-admin';

interface Row {
    uid: string;
    role: AccountRole;
    email: string;
    name?: string;
    /** Casa ligada (dono: a dele; promoter e hostess: a que os cadastrou) */
    clubName?: string;
    /** Dono antigo sem papel gravado (vem da lista de casas) */
    legacy?: boolean;
}

const FILTERS: { id: AccountRole | 'all'; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'owner', label: 'Donos' },
    { id: 'staff', label: 'Hostess' },
    { id: 'promoter', label: 'Promoters' },
    { id: 'client', label: 'Clientes' },
];

const BADGE: Record<AccountRole, string> = {
    owner: 'bg-white text-black',
    staff: 'bg-zinc-600 text-white',
    promoter: 'bg-zinc-700 text-white',
    client: 'bg-zinc-800 text-zinc-300',
};

/**
 * Super admin: todas as contas da plataforma e o papel de cada uma.
 * Aqui se troca entre dono de casa e cliente. Hostess o dono cria na portaria;
 * promoter entra pelo convite do dono (página Promoters) e aqui pode voltar a ser cliente.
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
    const load = async () => {
        if (!firestore) return;
        const [accounts, clubs, staff] = await Promise.all([
            getDocs(collection(firestore, 'accounts')),
            getDocs(collection(firestore, 'nightclubProfiles')),
            getDocs(collection(firestore, 'staffAccess')),
        ]);
        const clubName = new Map(clubs.docs.map(d => [d.id, String(d.data().name || 'Casa sem nome')]));
        const byUid = new Map<string, Row>();
        accounts.forEach(d => {
            const a = d.data() as Omit<Account, 'id'>;
            byUid.set(d.id, {
                uid: d.id,
                role: a.role,
                email: a.email || '',
                name: a.name,
                clubName: a.role === 'owner' ? clubName.get(d.id) : a.clubId ? clubName.get(a.clubId) : undefined,
            });
        });
        // Donos antigos (sem papel gravado): vêm da lista de casas
        clubs.forEach(d => {
            if (byUid.has(d.id)) return;
            byUid.set(d.id, { uid: d.id, role: 'owner', email: String(d.data().email || ''), clubName: clubName.get(d.id), legacy: true });
        });
        // Hostess: acessos criados pelos donos
        staff.forEach(d => {
            const s = d.data() as { uid?: string; login?: string; email?: string; clubId?: string; clubName?: string };
            const uid = s.uid || d.id;
            if (byUid.has(uid)) return;
            byUid.set(uid, { uid, role: 'staff', email: s.login ? `login: ${s.login}` : s.email || '', clubName: s.clubName || (s.clubId && clubName.get(s.clubId)) || undefined });
        });
        setRows([...byUid.values()].sort((a, b) => a.email.localeCompare(b.email)));
    };
    useEffect(() => {
        if (allowed) load().catch(() => { setRows([]); toast({ variant: 'destructive', title: 'Não deu para carregar as contas', description: 'Confira se as regras do banco foram publicadas.' }); });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [allowed]);

    const [filter, setFilter] = useState<AccountRole | 'all'>('all');
    const [search, setSearch] = useState('');
    const visible = useMemo(() => {
        const term = search.trim().toLowerCase();
        return (rows || []).filter(r =>
            (filter === 'all' || r.role === filter)
            && (!term || r.email.toLowerCase().includes(term) || r.name?.toLowerCase().includes(term) || r.clubName?.toLowerCase().includes(term)),
        );
    }, [rows, filter, search]);
    const counts = useMemo(() => {
        const c: Record<string, number> = { all: rows?.length || 0 };
        rows?.forEach(r => { c[r.role] = (c[r.role] || 0) + 1; });
        return c;
    }, [rows]);

    const [saving, setSaving] = useState('');
    const changeRole = async (row: Row, role: 'owner' | 'client') => {
        if (!firestore || row.role === role) return;
        const who = row.name || row.email || 'esta conta';
        const ok = await confirmAction({
            title: `${who} vira ${ROLE_LABELS[role].toLowerCase()}?`,
            description: role === 'owner'
                ? 'A conta passa a poder cadastrar e administrar uma casa.'
                : row.role === 'owner'
                    ? 'A conta deixa de poder cadastrar uma casa. Se ela já tem uma casa, a casa continua no ar (para tirar, use Gerenciar clubes).'
                    : 'A conta deixa de ver os números de promoter e fica como cliente.',
            confirmText: 'Mudar',
        });
        if (!ok) return;
        setSaving(row.uid);
        try {
            await setDoc(doc(firestore, 'accounts', row.uid), {
                role,
                ...(row.legacy ? { createdAt: serverTimestamp(), ...(row.email ? { email: row.email } : {}) } : {}),
            }, { merge: true });
            setRows(prev => prev?.map(r => (r.uid === row.uid ? { ...r, role, legacy: false } : r)) || null);
            toast({ title: 'Papel atualizado', description: `${who} agora é ${ROLE_LABELS[role].toLowerCase()}.` });
        } catch {
            toast({ variant: 'destructive', title: 'Não foi possível mudar', description: 'Confira se as regras do banco foram publicadas.' });
        } finally {
            setSaving('');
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
                    <h1 className="text-2xl font-black uppercase tracking-tight">Contas</h1>
                </div>
                <p className="max-w-2xl text-sm text-zinc-400">
                    Todas as contas da plataforma. Aqui você define quem é dono de casa e quem é cliente.
                    A hostess é criada pelo dono na portaria e o promoter entra pelo convite do dono, na página Promoters.
                </p>

                <div className="relative max-w-lg">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <input
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Buscar por e-mail, nome ou casa"
                        className="h-11 w-full rounded-xl border border-white/10 bg-zinc-900 pl-9 pr-3 text-sm outline-none focus:border-white/40"
                    />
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
                    <ul className="divide-y divide-white/10 rounded-2xl bg-card">
                        {visible.map(r => {
                            const isMe = r.uid === user?.uid;
                            const editable = !isMe && r.role !== 'staff';
                            return (
                                <li key={r.uid} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className={cn('rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em]', BADGE[r.role])}>
                                                {ROLE_LABELS[r.role]}
                                            </span>
                                            {isMe && <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-zinc-500">Você</span>}
                                        </div>
                                        <p className="mt-1.5 truncate text-sm font-semibold">{r.name || r.email || r.uid}</p>
                                        <p className="truncate text-xs text-zinc-400">
                                            {[r.name ? r.email : '', r.clubName].filter(Boolean).join(' · ') || '—'}
                                        </p>
                                    </div>
                                    {editable && (
                                        <div className="flex shrink-0 items-center gap-2">
                                            {saving === r.uid && <Loader2 className="h-4 w-4 animate-spin text-zinc-500" />}
                                            {(['owner', 'client'] as const).map(role => (
                                                <button
                                                    key={role}
                                                    type="button"
                                                    disabled={!!saving}
                                                    onClick={() => changeRole(r, role)}
                                                    className={cn(
                                                        'h-9 rounded-full px-4 text-[11px] font-bold uppercase tracking-[0.06em] disabled:opacity-50',
                                                        r.role === role ? 'bg-zinc-400 text-black' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700',
                                                    )}
                                                >
                                                    {role === 'owner' ? 'Dono' : 'Cliente'}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
                <Link href="/super-admin/painel" className="inline-block text-sm text-zinc-400 underline">Voltar para Gerenciar clubes</Link>
            </main>
            <Footer />
        </div>
    );
}
