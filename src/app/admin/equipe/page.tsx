'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc } from 'firebase/firestore';
import { Copy, KeyRound, Loader2, ShieldCheck, Trash2, UserCog, X } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { useToast } from '@/hooks/use-toast';
import { confirmAction } from '@/components/confirm-dialog';
import { useManagedClub } from '@/hooks/use-managed-club';
import { ProducersManager } from '@/components/club/producers-manager';

type Manager = { id: string; uid: string; email?: string; name?: string };
type Invite = { id: string };

/**
 * Equipe da casa: o dono escolhe os gerentes, que administram a casa no dia a dia
 * (agenda, listas, cardápio, portaria, promoters...). O gerente entra por um convite de uso único
 * e usa a própria conta. Só o dono convida e tira; o gerente vê a equipe.
 */
export default function TeamPage() {
    const { user, isLoading, clubId, club, role } = useManagedClub();
    const firestore = useFirestore();
    const router = useRouter();
    const { toast } = useToast();
    const isOwner = role === 'owner';

    useEffect(() => {
        if (isLoading) return;
        if (!user) router.push('/login');
        else if (!club) router.push('/admin/profile');
    }, [isLoading, user, club, router]);

    const [managers, setManagers] = useState<Manager[] | null>(null);
    const [invites, setInvites] = useState<Invite[]>([]);
    useEffect(() => {
        if (!firestore || !clubId || !club) return;
        const unsubs = [
            onSnapshot(query(collection(firestore, 'nightclubProfiles', clubId, 'managers'), orderBy('createdAt', 'asc')),
                snap => setManagers(snap.docs.map(d => ({ ...(d.data() as Manager), id: d.id }))),
                () => setManagers([])),
        ];
        if (isOwner) {
            unsubs.push(onSnapshot(collection(firestore, 'nightclubProfiles', clubId, 'managerInvites'),
                snap => setInvites(snap.docs.map(d => ({ id: d.id }))),
                () => setInvites([])));
        }
        return () => unsubs.forEach(u => u());
    }, [firestore, clubId, club, isOwner]);

    const [busy, setBusy] = useState(false);
    const inviteLink = (code: string) => `${window.location.origin}/gerente/convite?c=${encodeURIComponent(clubId!)}&k=${code}`;
    const copy = async (code: string) => {
        try {
            await navigator.clipboard.writeText(inviteLink(code));
            toast({ title: 'Convite copiado!', description: 'Mande só para a pessoa: quem abrir primeiro vira gerente.' });
        } catch { /* sem permissão */ }
    };

    const createInvite = async () => {
        if (!firestore || !clubId || !user) return;
        setBusy(true);
        try {
            const bytes = crypto.getRandomValues(new Uint8Array(16));
            const code = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
            await setDoc(doc(firestore, 'nightclubProfiles', clubId, 'managerInvites', code), { createdAt: serverTimestamp(), createdBy: user.uid });
            await copy(code);
        } catch (err) {
            const code = (err as { code?: string })?.code;
            toast({ variant: 'destructive', title: 'Não foi possível criar o convite', description: code === 'permission-denied' ? 'Confira se as regras do banco foram publicadas.' : 'Tente de novo.' });
        } finally {
            setBusy(false);
        }
    };

    const cancelInvite = async (code: string) => {
        if (!firestore || !clubId) return;
        await deleteDoc(doc(firestore, 'nightclubProfiles', clubId, 'managerInvites', code)).catch(() => toast({ variant: 'destructive', title: 'Não foi possível cancelar' }));
    };

    const removeManager = async (m: Manager) => {
        if (!firestore || !clubId) return;
        const who = m.name || m.email || 'este gerente';
        const ok = await confirmAction({
            title: `Tirar ${who} da gerência?`,
            description: 'A conta deixa de administrar a casa. Nada do que ela fez é apagado.',
            confirmText: 'Tirar',
            destructive: true,
        });
        if (!ok) return;
        await deleteDoc(doc(firestore, 'nightclubProfiles', clubId, 'managers', m.uid || m.id)).catch(() => toast({ variant: 'destructive', title: 'Não foi possível tirar' }));
    };

    if (isLoading || !club) {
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
            <main className="container mx-auto w-full max-w-2xl flex-1 space-y-6 p-4 lg:p-6">
                <div className="flex items-center gap-3">
                    <UserCog className="h-6 w-6" strokeWidth={1.75} />
                    <h1 className="text-2xl font-black uppercase tracking-tight">Equipe</h1>
                </div>
                <p className="text-sm text-zinc-400">
                    Gerentes administram o {club.name} no dia a dia: agenda, listas, cardápio, promoters, notificações e portaria.
                    Só o dono escolhe e tira gerentes. Produtores cuidam só dos eventos deles. A hostess da portaria você cria em Lista de convidados.
                </p>

                <section className="space-y-3 rounded-2xl bg-card p-4">
                    <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Gerentes</h2>
                    {!managers ? (
                        <div className="flex justify-center py-4"><Loader2 className="h-6 w-6 animate-spin text-zinc-500" /></div>
                    ) : managers.length === 0 ? (
                        <p className="text-sm text-zinc-500">Nenhum gerente ainda.</p>
                    ) : (
                        <ul className="divide-y divide-white/10">
                            {managers.map(m => (
                                <li key={m.id} className="flex items-center gap-3 py-3">
                                    <ShieldCheck className="h-5 w-5 shrink-0 text-zinc-400" strokeWidth={1.75} />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-semibold">{m.name || m.email}{m.uid === user?.uid ? ' (você)' : ''}</p>
                                        {m.name && <p className="truncate text-xs text-zinc-400">{m.email}</p>}
                                    </div>
                                    {isOwner && (
                                        <button type="button" onClick={() => removeManager(m)} aria-label="Tirar da gerência" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:bg-white/5 hover:text-white">
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}

                    {isOwner ? (
                        <>
                            {invites.map(i => (
                                <div key={i.id} className="flex items-center gap-2 rounded-xl border border-dashed border-white/20 px-3 py-2 text-xs text-zinc-300">
                                    <KeyRound className="h-3.5 w-3.5 shrink-0" />
                                    <button type="button" onClick={() => copy(i.id)} className="min-w-0 flex-1 truncate text-left hover:text-white">Convite aberto (copiar link)</button>
                                    <Copy className="h-3.5 w-3.5 shrink-0" />
                                    <button type="button" onClick={() => cancelInvite(i.id)} aria-label="Cancelar convite" className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/10">
                                        <X className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            ))}
                            <button type="button" disabled={busy} onClick={createInvite} className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-bold uppercase tracking-[0.06em] text-black disabled:opacity-50">
                                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />} Convidar gerente
                            </button>
                            <p className="text-xs text-zinc-500">O link vale uma vez. A pessoa entra ou cria a conta dela e vira gerente.</p>
                        </>
                    ) : (
                        <p className="text-xs text-zinc-500">Você é gerente. Só o dono convida e tira gerentes.</p>
                    )}
                </section>

                <ProducersManager clubId={clubId!} clubName={club.name} adminUids={(club as { adminUids?: string[] }).adminUids} />
            </main>
            <Footer />
        </div>
    );
}
