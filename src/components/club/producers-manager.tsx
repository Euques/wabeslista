'use client';

import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, getDocs, onSnapshot, orderBy, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { Copy, Disc3, KeyRound, Loader2, Trash2, X } from 'lucide-react';
import { useFirestore, useUser } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { confirmAction } from '@/components/confirm-dialog';
import type { ClubProducer } from '@/types';

/**
 * Produtores da casa: criam e cuidam só dos eventos deles (listas, portaria e hostess próprias).
 * Dono ou gerente convida por um link de uso único e tira quando quiser.
 */
export function ProducersManager({ clubId, clubName, adminUids }: { clubId: string; clubName: string; adminUids?: string[] }) {
    const firestore = useFirestore();
    const { user } = useUser();
    const { toast } = useToast();

    const [producers, setProducers] = useState<ClubProducer[] | null>(null);
    const [invites, setInvites] = useState<{ id: string }[]>([]);
    useEffect(() => {
        if (!firestore || !clubId) return;
        const unsubs = [
            onSnapshot(query(collection(firestore, 'nightclubProfiles', clubId, 'producers'), orderBy('createdAt', 'asc')),
                snap => setProducers(snap.docs.map(d => ({ ...(d.data() as ClubProducer), id: d.id }))),
                () => setProducers([])),
            onSnapshot(collection(firestore, 'nightclubProfiles', clubId, 'producerInvites'),
                snap => setInvites(snap.docs.map(d => ({ id: d.id }))),
                () => setInvites([])),
        ];
        return () => unsubs.forEach(u => u());
    }, [firestore, clubId]);

    const [busy, setBusy] = useState(false);
    const copy = async (code: string) => {
        try {
            await navigator.clipboard.writeText(`${window.location.origin}/produtor/convite?c=${encodeURIComponent(clubId)}&k=${code}`);
            toast({ title: 'Convite copiado!', description: 'Mande só para o produtor: quem abrir primeiro vira produtor da casa.' });
        } catch { /* sem permissão */ }
    };

    const createInvite = async () => {
        if (!firestore || !user) return;
        setBusy(true);
        try {
            const code = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
            await setDoc(doc(firestore, 'nightclubProfiles', clubId, 'producerInvites', code), { createdAt: serverTimestamp(), createdBy: user.uid });
            await copy(code);
        } catch (err) {
            const code = (err as { code?: string })?.code;
            toast({ variant: 'destructive', title: 'Não foi possível criar o convite', description: code === 'permission-denied' ? 'Confira se as regras do banco foram publicadas.' : 'Tente de novo.' });
        } finally {
            setBusy(false);
        }
    };

    const cancelInvite = (code: string) => deleteDoc(doc(firestore, 'nightclubProfiles', clubId, 'producerInvites', code))
        .catch(() => toast({ variant: 'destructive', title: 'Não foi possível cancelar' }));

    const removeProducer = async (p: ClubProducer) => {
        const who = p.name || p.email || 'este produtor';
        const ok = await confirmAction({
            title: `Tirar ${who} dos produtores?`,
            description: 'Ele deixa de ver e editar os eventos dele e as hostess dele perdem o acesso à portaria. Os eventos continuam na agenda da casa.',
            confirmText: 'Tirar',
            destructive: true,
        });
        if (!ok) return;
        const uid = p.uid || p.id;
        try {
            await deleteDoc(doc(firestore, 'nightclubProfiles', clubId, 'producers', uid));
            // As hostess do produtor saem junto
            const col = collection(firestore, 'staffAccess');
            const q = adminUids && user && clubId !== user.uid && adminUids.includes(user.uid)
                ? query(col, where('clubId', '==', clubId), where('producerUid', '==', uid), where('adminUids', 'array-contains', user.uid))
                : query(col, where('clubId', '==', clubId), where('producerUid', '==', uid));
            const snap = await getDocs(q).catch(() => null);
            await Promise.all((snap?.docs || []).map(d => deleteDoc(d.ref).catch(() => {})));
            toast({ title: 'Produtor removido' });
        } catch {
            toast({ variant: 'destructive', title: 'Não foi possível tirar' });
        }
    };

    return (
        <section className="space-y-3 rounded-2xl bg-card p-4">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Produtores</h2>
            <p className="text-xs text-zinc-400">
                O produtor cria e edita os eventos dele no {clubName}, cuida das listas, faz a portaria e tem as hostess dele.
                Ele vê só os eventos dele. Você vê todos e pode passar um evento para outro produtor na edição do evento.
            </p>
            {!producers ? (
                <div className="flex justify-center py-4"><Loader2 className="h-6 w-6 animate-spin text-zinc-500" /></div>
            ) : producers.length === 0 ? (
                <p className="text-sm text-zinc-500">Nenhum produtor ainda.</p>
            ) : (
                <ul className="divide-y divide-white/10">
                    {producers.map(p => (
                        <li key={p.id} className="flex items-center gap-3 py-3">
                            <Disc3 className="h-5 w-5 shrink-0 text-zinc-400" strokeWidth={1.75} />
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold">{p.name || p.email}</p>
                                {p.name && p.email && <p className="truncate text-xs text-zinc-400">{p.email}</p>}
                            </div>
                            <button type="button" onClick={() => removeProducer(p)} aria-label="Tirar dos produtores" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:bg-white/5 hover:text-white">
                                <Trash2 className="h-4 w-4" />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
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
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />} Convidar produtor
            </button>
            <p className="text-xs text-zinc-500">O link vale uma vez. A pessoa entra ou cria a conta dela e vira produtora da casa.</p>
        </section>
    );
}
