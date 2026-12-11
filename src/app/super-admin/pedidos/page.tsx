'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { collection, deleteDoc, doc, getDocs, orderBy, query, updateDoc } from 'firebase/firestore';
import { Check, Inbox, Loader2, MessageCircle, RotateCcw, Store, Trash2 } from 'lucide-react';
import { useFirestore, useUser } from '@/firebase';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { confirmAction } from '@/components/confirm-dialog';
import { useToast } from '@/hooks/use-toast';
import { isPlatformSuperAdmin } from '@/lib/super-admin';
import { getSafeDate, formatInBRT } from '@/lib/utils';
import type { ClubRequest } from '@/lib/club-requests';

/** WhatsApp do pedido em link (Brasil: põe o 55 quando falta). */
const waLink = (phone: string) => {
    const digits = phone.replace(/\D/g, '');
    return `https://wa.me/${digits.length <= 11 ? `55${digits}` : digits}`;
};

/** Pedidos de casa feitos em /para-casas: a equipe fala com a pessoa, monta a casa e marca como atendido. */
export default function ClubRequestsPage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const router = useRouter();
    const { toast } = useToast();
    const [allowed, setAllowed] = useState<boolean | null>(null);
    const [requests, setRequests] = useState<ClubRequest[] | null>(null);
    const [showDone, setShowDone] = useState(false);

    useEffect(() => {
        if (isUserLoading) return;
        if (!user || !firestore) { router.push('/login'); return; }
        isPlatformSuperAdmin(firestore, user).then(ok => { setAllowed(ok); if (!ok) router.push('/'); });
    }, [user, isUserLoading, firestore, router]);

    const load = async () => {
        if (!firestore) return;
        const snap = await getDocs(query(collection(firestore, 'clubRequests'), orderBy('createdAt', 'desc'))).catch(() => null);
        setRequests(snap ? snap.docs.map(d => ({ ...(d.data() as ClubRequest), id: d.id })) : []);
    };
    useEffect(() => { if (allowed) load(); }, [allowed]); // eslint-disable-line react-hooks/exhaustive-deps

    const setStatus = async (r: ClubRequest, status: ClubRequest['status']) => {
        if (!firestore) return;
        await updateDoc(doc(firestore, 'clubRequests', r.id), { status });
        setRequests(list => list?.map(x => (x.id === r.id ? { ...x, status } : x)) ?? null);
        toast({ title: status === 'done' ? 'Marcado como atendido' : 'Pedido reaberto' });
    };
    const remove = async (r: ClubRequest) => {
        if (!firestore) return;
        if (!(await confirmAction({ title: 'Apagar o pedido?', description: `O pedido de ${r.clubName} some da lista. Não dá para desfazer.`, confirmText: 'Apagar', destructive: true }))) return;
        await deleteDoc(doc(firestore, 'clubRequests', r.id));
        setRequests(list => list?.filter(x => x.id !== r.id) ?? null);
    };

    if (allowed === null || (allowed && !requests)) {
        return <div className="flex min-h-screen items-center justify-center bg-black"><Loader2 className="h-8 w-8 animate-spin text-zinc-500" /></div>;
    }
    const open = (requests ?? []).filter(r => r.status !== 'done');
    const done = (requests ?? []).filter(r => r.status === 'done');
    const shown = showDone ? done : open;

    return (
        <div className="flex min-h-screen flex-col bg-black text-white">
            <Header />
            <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-black uppercase tracking-tight">Pedidos de casa</h1>
                        <p className="text-sm text-zinc-400">Quem pediu para montar a casa em /para-casas. Monte a casa em Gerenciar clubes.</p>
                    </div>
                    <Link href="/super-admin/painel" className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-xs font-bold uppercase text-black"><Store className="h-4 w-4" /> Gerenciar clubes</Link>
                </div>
                <div className="flex gap-2">
                    <button type="button" onClick={() => setShowDone(false)} className={`h-9 rounded-full px-4 text-xs font-bold uppercase ${!showDone ? 'bg-white text-black' : 'bg-zinc-800 text-zinc-300'}`}>Abertos ({open.length})</button>
                    <button type="button" onClick={() => setShowDone(true)} className={`h-9 rounded-full px-4 text-xs font-bold uppercase ${showDone ? 'bg-white text-black' : 'bg-zinc-800 text-zinc-300'}`}>Atendidos ({done.length})</button>
                </div>
                {shown.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 rounded-2xl bg-card p-10 text-center text-sm text-zinc-400">
                        <Inbox className="h-8 w-8" /> {showDone ? 'Nenhum pedido atendido ainda.' : 'Nenhum pedido aberto.'}
                    </div>
                ) : (
                    <ul className="space-y-3">
                        {shown.map(r => {
                            const when = getSafeDate(r.createdAt as never);
                            return (
                                <li key={r.id} className="space-y-3 rounded-2xl bg-card p-5">
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-lg font-black uppercase leading-tight">{r.clubName}</p>
                                            <p className="text-sm text-zinc-400">{r.city}{when ? ` · ${formatInBRT(when, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ''}</p>
                                        </div>
                                        {r.uid && <span className="rounded-full bg-zinc-800 px-3 py-1 text-[10px] font-bold uppercase text-zinc-300">Tem conta</span>}
                                    </div>
                                    <div className="space-y-1 text-sm">
                                        <p><span className="text-zinc-500">Contato:</span> {r.contactName} · {r.whatsapp}</p>
                                        {r.email && <p><span className="text-zinc-500">E-mail:</span> {r.email}</p>}
                                        {r.instagram && <p><span className="text-zinc-500">Instagram:</span> <a className="underline" href={`https://instagram.com/${r.instagram}`} target="_blank" rel="noopener noreferrer">@{r.instagram}</a></p>}
                                        {r.message && <p className="whitespace-pre-line text-zinc-300">{r.message}</p>}
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <a href={waLink(r.whatsapp)} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-2 rounded-full bg-green-600 px-4 text-xs font-bold uppercase"><MessageCircle className="h-4 w-4" /> WhatsApp</a>
                                        {r.status === 'done'
                                            ? <button type="button" onClick={() => setStatus(r, 'new')} className="inline-flex h-9 items-center gap-2 rounded-full bg-zinc-800 px-4 text-xs font-bold uppercase"><RotateCcw className="h-4 w-4" /> Reabrir</button>
                                            : <button type="button" onClick={() => setStatus(r, 'done')} className="inline-flex h-9 items-center gap-2 rounded-full bg-white px-4 text-xs font-bold uppercase text-black"><Check className="h-4 w-4" /> Atendido</button>}
                                        <button type="button" onClick={() => remove(r)} aria-label="Apagar pedido" className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-zinc-800 text-zinc-300 hover:text-red-400"><Trash2 className="h-4 w-4" /></button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </main>
            <Footer />
        </div>
    );
}
