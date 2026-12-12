'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { collection, deleteDoc, deleteField, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { Copy, KeyRound, Loader2, Megaphone, Trash2, UserCheck } from 'lucide-react';
import { useDoc, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { cn, formatEventDateBRT, getClubUrl, getSafeDate } from '@/lib/utils';
import { formatPrice } from '@/lib/menu';
import { PROMOTER_CODE_RE, promoterCodeFrom, promoterEarnings, promoterLink } from '@/lib/promoter';
import type { Event, NightclubProfile, Promoter } from '@/types';
import { confirmAction } from '@/components/confirm-dialog';
import { useManagedClub } from '@/hooks/use-managed-club';

type Totals = Record<string, { names: number; checkins: number }>;

const inputClass = 'h-11 w-full rounded-xl border border-white/10 bg-zinc-900 px-3 text-sm outline-none focus:border-white/40';

/**
 * Promoters do clube: cada um tem um link pessoal (?p=<código>). Os nomes que entram nas
 * listas por esse link contam para ele, e aqui o dono vê, por festa, quantos nomes e quantas
 * entradas cada promoter trouxe e quanto ele ganhou.
 */
export default function PromotersPage() {
    // Casa ativa do painel (a conta pode administrar mais de uma casa)
    const { user, isLoading: isUserLoading, clubId } = useManagedClub();
    const firestore = useFirestore();
    const router = useRouter();
    const { toast } = useToast();

    const profileRef = useMemoFirebase(() => (user && firestore ? doc(firestore, 'nightclubProfiles', clubId!) : null), [user, firestore]);
    const { data: club, isLoading } = useDoc<NightclubProfile>(profileRef);

    useEffect(() => {
        if (!isUserLoading && !user) router.push('/login');
        else if (!isUserLoading && user && !isLoading && !club) router.push('/admin/profile');
    }, [user, isUserLoading, club, isLoading, router]);

    // Promoters em tempo real
    const [promoters, setPromoters] = useState<Promoter[]>([]);
    useEffect(() => {
        if (!firestore || !user) return;
        const q = query(collection(firestore, 'nightclubProfiles', clubId!, 'promoters'), orderBy('createdAt', 'asc'));
        return onSnapshot(q, snap => setPromoters(snap.docs.map(d => ({ ...(d.data() as Promoter), id: d.id }))), () => setPromoters([]));
    }, [firestore, user]);

    // Promoters cadastrados antes do cartão público: cria com o nome (o promoter troca pelo apelido e foto)
    const promoterKey = promoters.map(p => `${p.id}:${p.name}`).join('|');
    useEffect(() => {
        if (!firestore || !clubId || !promoterKey) return;
        promoters.forEach(p => {
            const cardRef = doc(firestore, 'nightclubProfiles', clubId, 'promoterProfiles', p.id);
            getDoc(cardRef)
                .then(snap => { if (!snap.exists() && p.name?.trim().length >= 2) return setDoc(cardRef, { name: p.name.trim().slice(0, 40), updatedAt: serverTimestamp() }); })
                .catch(() => {});
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [firestore, clubId, promoterKey]);

    // Festas recentes e próximas, para o relatório
    const [events, setEvents] = useState<Event[]>([]);
    const [eventId, setEventId] = useState('');
    useEffect(() => {
        if (!firestore || !user) return;
        getDocs(query(collection(firestore, 'nightclubProfiles', clubId!, 'agenda'), orderBy('date', 'desc'), limit(30)))
            .then(snap => {
                const list = snap.docs.map(d => ({ ...(d.data() as Event), id: d.id }));
                setEvents(list);
                // Começa pela festa mais recente que já aconteceu (ou a próxima)
                const now = Date.now();
                const past = list.find(ev => (getSafeDate(ev.date)?.getTime() ?? 0) <= now);
                setEventId((past || list[list.length - 1])?.id || '');
            })
            .catch(() => setEvents([]));
    }, [firestore, user]);

    // Nomes e entradas por promoter na festa escolhida
    const [totals, setTotals] = useState<Totals | null>(null);
    useEffect(() => {
        if (!firestore || !user || !eventId) { setTotals(null); return; }
        let cancelled = false;
        setTotals(null);
        (async () => {
            const result: Totals = {};
            const lists = await getDocs(collection(firestore, 'nightclubProfiles', clubId!, 'agenda', eventId, 'guestLists'));
            await Promise.all(lists.docs.map(async list => {
                const guests = await getDocs(query(collection(list.ref, 'guests'), where('promoterId', '!=', null)));
                guests.forEach(g => {
                    const { promoterId, checkedIn } = g.data() as { promoterId?: string; checkedIn?: boolean };
                    if (!promoterId) return;
                    const t = (result[promoterId] ||= { names: 0, checkins: 0 });
                    t.names += 1;
                    if (checkedIn) t.checkins += 1;
                });
            }));
            if (!cancelled) setTotals(result);
        })().catch(() => !cancelled && setTotals({}));
        return () => { cancelled = true; };
    }, [firestore, user, eventId]);

    // Novo promoter
    const [name, setName] = useState('');
    const [code, setCode] = useState('');
    const [codeTouched, setCodeTouched] = useState(false);
    const [rewardType, setRewardType] = useState<'checkin' | 'name'>('checkin');
    const [amount, setAmount] = useState('');
    const [saving, setSaving] = useState(false);
    const finalCode = codeTouched ? code : promoterCodeFrom(name);

    const [clubUrl, setClubUrl] = useState('');
    useEffect(() => {
        if (!club?.slug) return;
        const base = getClubUrl(club, window.location.hostname);
        setClubUrl(base.startsWith('http') ? base : `${window.location.origin}${base}`);
    }, [club]);

    const grandTotal = useMemo(() => {
        if (!totals) return null;
        return promoters.reduce((sum, p) => sum + promoterEarnings(p, totals[p.id]?.names || 0, totals[p.id]?.checkins || 0), 0);
    }, [totals, promoters]);

    if (isUserLoading || isLoading || !club || !user || !firestore) {
        return (
            <div className="flex min-h-screen flex-col bg-background">
                <Header />
                <div className="flex flex-1 items-center justify-center"><Loader2 className="h-10 w-10 animate-spin text-zinc-500" /></div>
            </div>
        );
    }

    const addPromoter = async (e: React.FormEvent) => {
        e.preventDefault();
        const cleanName = name.trim();
        const value = Number(amount.replace(/\./g, '').replace(',', '.')) || 0;
        if (cleanName.length < 2) { toast({ variant: 'destructive', title: 'Informe o nome do promoter' }); return; }
        if (!PROMOTER_CODE_RE.test(finalCode)) { toast({ variant: 'destructive', title: 'Código inválido', description: 'Use de 2 a 30 letras minúsculas, números ou hífen.' }); return; }
        if (promoters.some(p => p.id === finalCode)) { toast({ variant: 'destructive', title: 'Esse código já existe', description: 'Escolha outro para o link.' }); return; }
        setSaving(true);
        try {
            await setDoc(doc(firestore, 'nightclubProfiles', clubId!, 'promoters', finalCode), {
                name: cleanName,
                active: true,
                reward: { type: rewardType, amount: value },
                createdAt: serverTimestamp(),
            });
            // Cartão público (aparece no ingresso dos convidados dele); o promoter troca pelo apelido e foto depois
            await setDoc(doc(firestore, 'nightclubProfiles', clubId!, 'promoterProfiles', finalCode), { name: cleanName.slice(0, 40), updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
            setName(''); setCode(''); setCodeTouched(false); setAmount('');
            toast({ title: 'Promoter cadastrado!', description: 'Copie o link pessoal dele logo abaixo.' });
        } catch {
            toast({ variant: 'destructive', title: 'Não foi possível salvar', description: 'Tente de novo.' });
        } finally {
            setSaving(false);
        }
    };

    const ref = (p: Promoter) => doc(firestore, 'nightclubProfiles', clubId!, 'promoters', p.id);
    const toggle = (p: Promoter, active: boolean) => updateDoc(ref(p), { active }).catch(() => toast({ variant: 'destructive', title: 'Não foi possível salvar' }));
    const remove = async (p: Promoter) => {
        if (!(await confirmAction({
            title: `Remover ${p.name}?`,
            description: 'O link dele para de contar. Os nomes que ele já trouxe continuam nas listas.',
            confirmText: 'Remover',
            destructive: true,
        }))) return;
        await deleteDoc(ref(p)).catch(() => toast({ variant: 'destructive', title: 'Não foi possível remover' }));
        await deleteDoc(doc(firestore, 'nightclubProfiles', clubId!, 'promoterProfiles', p.id)).catch(() => {});
    };
    const copy = async (link: string) => {
        try {
            await navigator.clipboard.writeText(link);
            toast({ title: 'Link copiado!', description: 'Mande para o promoter divulgar.' });
        } catch { /* sem permissão */ }
    };

    // Convite de acesso: link de uso único para o promoter criar a conta e ver os próprios números
    const inviteLink = (p: Promoter) => p.inviteCode
        ? `${window.location.origin}/promoter/convite?c=${encodeURIComponent(clubId!)}&p=${encodeURIComponent(p.id)}&k=${p.inviteCode}`
        : '';
    const createInvite = async (p: Promoter) => {
        const bytes = crypto.getRandomValues(new Uint8Array(18));
        const inviteCode = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
        try {
            await updateDoc(ref(p), { inviteCode });
            toast({ title: 'Convite criado!', description: 'Copie o link e mande só para o promoter. Ele vale uma vez.' });
        } catch {
            toast({ variant: 'destructive', title: 'Não foi possível criar o convite' });
        }
    };
    const unlink = async (p: Promoter) => {
        if (!(await confirmAction({
            title: `Desligar o acesso de ${p.name}?`,
            description: 'A conta dele deixa de ver os números. O link de divulgação continua funcionando.',
            confirmText: 'Desligar',
            destructive: true,
        }))) return;
        await updateDoc(ref(p), { linkedUid: deleteField(), linkedEmail: deleteField(), inviteCode: deleteField() })
            .catch(() => toast({ variant: 'destructive', title: 'Não foi possível desligar' }));
    };
    const copyInvite = async (link: string) => {
        try {
            await navigator.clipboard.writeText(link);
            toast({ title: 'Convite copiado!', description: 'Mande só para o promoter: quem abrir primeiro fica com o acesso.' });
        } catch { /* sem permissão */ }
    };

    const rewardLabel = (p: Promoter) => {
        const value = formatPrice(p.reward?.amount || 0);
        return p.reward?.type === 'name' ? `${value} por nome na lista` : `${value} por pessoa que entrou`;
    };

    return (
        <div className="flex min-h-screen flex-col bg-background text-white">
            <Header />
            <main className="container mx-auto flex-1 space-y-6 p-4 lg:p-6">
                <div className="flex items-center gap-3">
                    <Megaphone className="h-6 w-6" strokeWidth={1.75} />
                    <h1 className="text-2xl font-black uppercase tracking-tight">Promoters</h1>
                </div>
                <p className="max-w-2xl text-sm text-zinc-400">
                    Cada promoter ganha um link pessoal do {club.name}. Quem abre esse link e coloca o nome numa lista
                    fica marcado para ele, e aqui você vê, por festa, quantos nomes e quantas entradas ele trouxe e quanto ganhou.
                </p>

                <div className="grid gap-6 lg:grid-cols-2">
                    {/* Cadastro e lista de promoters */}
                    <section className="space-y-4 rounded-2xl bg-card p-4">
                        <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Novo promoter</h2>
                        <form onSubmit={addPromoter} className="space-y-3">
                            <input className={inputClass} placeholder="Nome do promoter" value={name} onChange={e => setName(e.target.value)} maxLength={60} />
                            <div className="flex items-center gap-2">
                                <span className="shrink-0 text-xs text-zinc-500">Link: …?p=</span>
                                <input
                                    className={inputClass}
                                    placeholder="codigo-do-link"
                                    value={finalCode}
                                    onChange={e => { setCodeTouched(true); setCode(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')); }}
                                    maxLength={30}
                                />
                            </div>
                            <div className="flex gap-2">
                                {(['checkin', 'name'] as const).map(t => (
                                    <button
                                        key={t}
                                        type="button"
                                        onClick={() => setRewardType(t)}
                                        className={cn('h-10 flex-1 rounded-full text-[11px] font-bold uppercase tracking-[0.06em]', rewardType === t ? 'bg-white text-black' : 'bg-zinc-800 text-zinc-300')}
                                    >
                                        {t === 'checkin' ? 'Por pessoa que entrou' : 'Por nome na lista'}
                                    </button>
                                ))}
                            </div>
                            <input className={inputClass} inputMode="decimal" placeholder="Valor em R$ (ex.: 5,00)" value={amount} onChange={e => setAmount(e.target.value.replace(/[^0-9.,]/g, ''))} />
                            <button type="submit" disabled={saving} className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-bold uppercase tracking-[0.06em] text-black active:scale-[0.98] disabled:opacity-50">
                                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Cadastrar promoter
                            </button>
                        </form>

                        <h2 className="pt-2 text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Promoters ({promoters.length})</h2>
                        {promoters.length === 0 ? (
                            <p className="text-sm text-zinc-500">Nenhum promoter ainda.</p>
                        ) : (
                            <ul className="divide-y divide-white/10">
                                {promoters.map(p => {
                                    const link = clubUrl ? promoterLink(clubUrl, p.id) : '';
                                    return (
                                        <li key={p.id} className={cn('space-y-2 py-3', !p.active && 'opacity-50')}>
                                            <div className="flex items-center justify-between gap-3">
                                                <div className="min-w-0">
                                                    <p className="truncate text-sm font-bold uppercase tracking-[0.04em]">{p.name}</p>
                                                    <p className="text-xs text-zinc-400">{rewardLabel(p)}</p>
                                                </div>
                                                <div className="flex shrink-0 items-center gap-2">
                                                    <Switch checked={p.active} onCheckedChange={v => toggle(p, v)} aria-label="Ativo" className="data-[state=checked]:bg-white data-[state=unchecked]:bg-zinc-700" />
                                                    <button type="button" onClick={() => remove(p)} aria-label="Remover" className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-500 hover:bg-white/5 hover:text-white">
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                </div>
                                            </div>
                                            {link && (
                                                <button type="button" onClick={() => copy(link)} className="flex w-full items-center gap-2 rounded-xl bg-zinc-900 px-3 py-2 text-left text-xs text-zinc-300 hover:bg-zinc-800">
                                                    <span className="min-w-0 flex-1 truncate">{link}</span>
                                                    <Copy className="h-3.5 w-3.5 shrink-0" />
                                                </button>
                                            )}
                                            {/* Acesso do promoter (conta própria para ver os números) */}
                                            {p.linkedUid ? (
                                                <div className="flex items-center gap-2 text-xs text-zinc-400">
                                                    <UserCheck className="h-3.5 w-3.5 shrink-0" />
                                                    <span className="min-w-0 flex-1 truncate">Acesso: {p.linkedEmail || 'conta ligada'}</span>
                                                    <button type="button" onClick={() => unlink(p)} className="shrink-0 underline hover:text-white">Desligar</button>
                                                </div>
                                            ) : p.inviteCode ? (
                                                <button type="button" onClick={() => copyInvite(inviteLink(p))} className="flex w-full items-center gap-2 rounded-xl border border-dashed border-white/20 px-3 py-2 text-left text-xs text-zinc-300 hover:bg-zinc-900">
                                                    <KeyRound className="h-3.5 w-3.5 shrink-0" />
                                                    <span className="min-w-0 flex-1 truncate">Convite de acesso (copiar)</span>
                                                    <Copy className="h-3.5 w-3.5 shrink-0" />
                                                </button>
                                            ) : (
                                                <button type="button" onClick={() => createInvite(p)} className="flex items-center gap-2 text-xs text-zinc-400 underline hover:text-white">
                                                    <KeyRound className="h-3.5 w-3.5" /> Dar acesso aos números (gerar convite)
                                                </button>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </section>

                    {/* Relatório por festa */}
                    <section className="space-y-4 rounded-2xl bg-card p-4">
                        <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Resultado por festa</h2>
                        <select value={eventId} onChange={e => setEventId(e.target.value)} className={inputClass}>
                            {events.map(ev => (
                                <option key={ev.id} value={ev.id}>{formatEventDateBRT(ev.date, false)} · {ev.title}</option>
                            ))}
                        </select>
                        {!totals ? (
                            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-zinc-500" /></div>
                        ) : promoters.length === 0 ? (
                            <p className="text-sm text-zinc-500">Cadastre um promoter para ver os resultados.</p>
                        ) : (
                            <>
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="text-left text-[10px] uppercase tracking-[0.08em] text-zinc-500">
                                            <th className="py-2 font-bold">Promoter</th>
                                            <th className="py-2 text-right font-bold">Nomes</th>
                                            <th className="py-2 text-right font-bold">Entraram</th>
                                            <th className="py-2 text-right font-bold">Ganho</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/10">
                                        {promoters.map(p => {
                                            const t = totals[p.id] || { names: 0, checkins: 0 };
                                            return (
                                                <tr key={p.id}>
                                                    <td className="py-2.5 font-semibold">{p.name}</td>
                                                    <td className="py-2.5 text-right tabular-nums">{t.names}</td>
                                                    <td className="py-2.5 text-right tabular-nums">{t.checkins}</td>
                                                    <td className="py-2.5 text-right font-bold tabular-nums">{formatPrice(promoterEarnings(p, t.names, t.checkins))}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                                <div className="flex items-center justify-between rounded-xl bg-zinc-900 px-4 py-3">
                                    <span className="text-xs font-bold uppercase tracking-[0.06em] text-zinc-400">Total a pagar nesta festa</span>
                                    <span className="text-lg font-black tabular-nums">{formatPrice(grandTotal || 0)}</span>
                                </div>
                            </>
                        )}
                    </section>
                </div>
            </main>
            <Footer />
        </div>
    );
}

