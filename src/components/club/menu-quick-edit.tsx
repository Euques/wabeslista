'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { doc, getDoc, runTransaction } from 'firebase/firestore';
import { Loader2, Pencil } from 'lucide-react';
import { useFirestore, useUser } from '@/firebase';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { isPlatformSuperAdmin } from '@/lib/super-admin';
import type { MenuItem, NightclubProfile } from '@/types';

/**
 * Edição rápida no cardápio público: o dono, o gerente e o super admin mudam nome, preço,
 * descrição e estoque direto no card do produto, sem ir ao painel.
 */

const MenuEditContext = createContext<{ clubId: string } | null>(null);
export const MenuEditProvider = MenuEditContext.Provider;
/** O cardápio está aberto por quem pode editar? */
export const useMenuCanEdit = () => !!useContext(MenuEditContext);

/** Quem pode editar a casa (as mesmas contas que as regras do banco deixam). */
export function useCanEditClub(club: Pick<NightclubProfile, 'id' | 'adminUids'> | null): boolean {
    const { user } = useUser();
    const firestore = useFirestore();
    const [can, setCan] = useState(false);
    useEffect(() => {
        setCan(false);
        if (!user || !firestore || !club?.id || user.isAnonymous) return;
        const admins = club.adminUids;
        if (admins ? admins.includes(user.uid) : user.uid === club.id) { setCan(true); return; }
        let alive = true;
        (async () => {
            const manager = await getDoc(doc(firestore, 'nightclubProfiles', club.id, 'managers', user.uid)).then(s => s.exists()).catch(() => false);
            const ok = manager || (await isPlatformSuperAdmin(firestore, user));
            if (alive) setCan(ok);
        })();
        return () => { alive = false; };
    }, [user, firestore, club?.id, club?.adminUids]);
    return can;
}

const inputClass = 'h-12 w-full rounded-xl border border-white/10 bg-zinc-900 px-4 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-white/40';
const priceToText = (p?: number | null) => (p == null ? '' : p.toFixed(2).replace('.', ','));

/** Botão "Editar" no card do produto (só aparece para quem pode editar). */
export function QuickEditButton({ item }: { item: MenuItem }) {
    const ctx = useContext(MenuEditContext);
    const firestore = useFirestore();
    const { toast } = useToast();
    const [open, setOpen] = useState(false);
    const [name, setName] = useState('');
    const [price, setPrice] = useState('');
    const [description, setDescription] = useState('');
    const [available, setAvailable] = useState(true);
    const [busy, setBusy] = useState(false);
    if (!ctx) return null;

    const start = () => {
        setName(item.name);
        setPrice(priceToText(item.price));
        setDescription(item.description || '');
        setAvailable(item.available !== false);
        setOpen(true);
    };

    const save = async () => {
        if (!firestore) return;
        const cleanName = name.trim();
        const priceText = price.trim();
        const value = priceText ? Number(priceText.replace(/\./g, '').replace(',', '.')) : null;
        if (cleanName.length < 2) { toast({ variant: 'destructive', title: 'Digite o nome do produto' }); return; }
        if (value != null && !(value >= 0 && value < 100000)) { toast({ variant: 'destructive', title: 'Preço inválido', description: 'Use só números, como 34,90.' }); return; }
        setBusy(true);
        try {
            // Lê o cardápio na hora de salvar: não apaga o que outra pessoa mudou enquanto isso
            await runTransaction(firestore, async tx => {
                const ref = doc(firestore, 'nightclubProfiles', ctx.clubId);
                const snap = await tx.get(ref);
                const menu = ((snap.data()?.menu || []) as MenuItem[]).slice();
                const i = menu.findIndex(m => m.id === item.id);
                if (i < 0) throw new Error('missing');
                const next: MenuItem = { ...menu[i], name: cleanName.slice(0, 80), price: value == null ? null : Math.round(value * 100) / 100, available };
                const desc = description.trim().slice(0, 600);
                if (desc) next.description = desc; else delete next.description;
                menu[i] = next;
                tx.update(ref, { menu });
            });
            toast({ title: 'Produto atualizado!' });
            setOpen(false);
        } catch (err) {
            const code = (err as { code?: string; message?: string })?.code || (err as Error)?.message;
            toast({
                variant: 'destructive', title: 'Não foi possível salvar',
                description: code === 'missing' ? 'Este produto foi removido do cardápio.' : code === 'permission-denied' ? 'Sua conta não pode editar esta casa.' : 'Tente de novo.',
            });
        } finally { setBusy(false); }
    };

    return (
        <>
            <button type="button" onClick={start}
                className="flex h-8 items-center gap-1.5 rounded-full border border-white/15 px-3 text-[11px] font-bold uppercase tracking-[0.08em] text-white hover:bg-white/10">
                <Pencil className="h-3.5 w-3.5" /> Editar
            </button>
            <Dialog open={open} onOpenChange={v => !busy && setOpen(v)}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Edição rápida</DialogTitle>
                        <DialogDescription>Muda na hora para todo mundo. Foto, categoria e opções ficam no painel, em Cardápio.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3">
                        <label className="block space-y-1">
                            <span className="text-[11px] uppercase tracking-[0.08em] text-zinc-400">Nome</span>
                            <input className={inputClass} value={name} onChange={e => setName(e.target.value)} maxLength={80} />
                        </label>
                        <label className="block space-y-1">
                            <span className="text-[11px] uppercase tracking-[0.08em] text-zinc-400">Preço (R$)</span>
                            <input className={inputClass} value={price} inputMode="decimal" placeholder="Sem preço" onChange={e => setPrice(e.target.value.replace(/[^\d,.]/g, ''))} />
                        </label>
                        <label className="block space-y-1">
                            <span className="text-[11px] uppercase tracking-[0.08em] text-zinc-400">Descrição</span>
                            <textarea className={`${inputClass} h-24 resize-none py-3`} value={description} onChange={e => setDescription(e.target.value)} maxLength={600} />
                        </label>
                        <div className="flex items-center justify-between gap-4 rounded-xl bg-zinc-900 px-4 py-3">
                            <div>
                                <p className="text-sm font-medium">Disponível</p>
                                <p className="text-xs text-zinc-400">{available ? 'Aparece no cardápio.' : 'Some do cardápio (ex.: acabou).'}</p>
                            </div>
                            <Switch checked={available} onCheckedChange={setAvailable} className="data-[state=checked]:bg-white data-[state=unchecked]:bg-zinc-700" />
                        </div>
                        <button type="button" onClick={save} disabled={busy}
                            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-black uppercase tracking-[0.06em] text-black disabled:opacity-60">
                            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Salvar
                        </button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
