'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { doc, getDoc, runTransaction } from 'firebase/firestore';
import { ref as storageRef, uploadString, getDownloadURL } from 'firebase/storage';
import { Loader2, Pencil } from 'lucide-react';
import { useFirestore, useStorage, useUser } from '@/firebase';
import { Button } from '@/components/ui/button';
import { EditorPanel } from '@/components/editor-panel';
import { draftOptions, itemToDraft, MenuItemFields, type Draft } from '@/components/menu-item-fields';
import { useToast } from '@/hooks/use-toast';
import { isPlatformSuperAdmin } from '@/lib/super-admin';
import { menuCategories, parsePrice } from '@/lib/menu';
import { deleteStoredImage } from '@/lib/storage-cleanup';
import type { MenuItem, NightclubProfile } from '@/types';

/**
 * Edição pelo cardápio público: o dono, o gerente e o super admin editam o produto inteiro direto
 * no card (no celular, painel que sobe de baixo; no computador, janela), sem ir ao painel.
 */

const MenuEditContext = createContext<{ clubId: string; items: MenuItem[] } | null>(null);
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

/** Botão "Editar" no card do produto (só aparece para quem pode editar). */
export function QuickEditButton({ item }: { item: MenuItem }) {
    const ctx = useContext(MenuEditContext);
    const firestore = useFirestore();
    const storage = useStorage();
    const { toast } = useToast();
    const [draft, setDraft] = useState<Draft | null>(null);
    const [busy, setBusy] = useState(false);
    const [processing, setProcessing] = useState(false);
    const categories = useMemo(() => menuCategories(ctx?.items || []), [ctx?.items]);
    if (!ctx) return null;

    const save = async () => {
        if (!firestore || !draft) return;
        const name = draft.name.trim();
        const category = draft.category.trim();
        if (name.length < 2) { toast({ variant: 'destructive', title: 'Informe o nome do item' }); return; }
        if (!category) { toast({ variant: 'destructive', title: 'Informe a categoria' }); return; }
        const price = parsePrice(draft.price);
        if (price === undefined) { toast({ variant: 'destructive', title: 'Preço inválido', description: 'Use o formato 24,90.' }); return; }
        setBusy(true);
        try {
            let photoUrl = draft.photo;
            // Foto nova: envia para o Storage
            if (photoUrl.startsWith('data:image')) {
                if (!storage) throw new Error('storage');
                const fileRef = storageRef(storage, `clubes/${ctx.clubId}/menu/${item.id}-${Date.now()}.webp`);
                await uploadString(fileRef, photoUrl, 'data_url');
                photoUrl = await getDownloadURL(fileRef);
            }
            let previousPhoto = '';
            // Lê o cardápio na hora de salvar: não apaga o que outra pessoa mudou enquanto isso
            await runTransaction(firestore, async tx => {
                const ref = doc(firestore, 'nightclubProfiles', ctx.clubId);
                const menu = (((await tx.get(ref)).data()?.menu || []) as MenuItem[]).slice();
                const i = menu.findIndex(m => m.id === item.id);
                if (i < 0) throw new Error('missing');
                const current = menu[i];
                previousPhoto = current.photoUrl || '';
                const existingCategory = menuCategories(menu).find(c => c.toLowerCase() === category.toLowerCase()) || category;
                const lastFeatured = menu.reduce((max, m, pos) => (m.featured ? Math.max(max, m.featuredOrder ?? pos) : max), -1);
                const next: MenuItem = {
                    id: current.id, name, category: existingCategory, price, available: draft.available,
                };
                const description = draft.description.trim();
                if (description) next.description = description;
                const { options, optionsOff } = draftOptions(draft);
                if (options.length) next.options = options;
                if (optionsOff.length) next.optionsOff = optionsOff;
                if (photoUrl) next.photoUrl = photoUrl;
                if (draft.featured) {
                    next.featured = true;
                    // Já era destaque: mantém a posição; recém-marcado vai para o fim dos destaques
                    next.featuredOrder = current.featured && current.featuredOrder != null ? current.featuredOrder : lastFeatured + 1;
                }
                menu[i] = next;
                tx.update(ref, { menu });
            });
            toast({ title: 'Produto atualizado!' });
            setDraft(null);
            // Foto trocada ou tirada: a antiga sai do servidor
            if (previousPhoto && previousPhoto !== photoUrl) deleteStoredImage(storage, previousPhoto, ctx.clubId);
        } catch (err) {
            const code = (err as { code?: string; message?: string })?.code || (err as Error)?.message;
            toast({
                variant: 'destructive', title: 'Não foi possível salvar',
                description: code === 'missing' ? 'Este produto foi removido do cardápio.'
                    : code === 'permission-denied' ? 'Sua conta não pode editar esta casa.'
                    : code === 'storage' || String(code).startsWith('storage/') ? 'Não deu para enviar a foto. Tente de novo.'
                    : 'Tente de novo.',
            });
        } finally { setBusy(false); }
    };

    return (
        <>
            <button type="button" onClick={() => setDraft(itemToDraft(item))}
                className="flex h-8 items-center gap-1.5 rounded-full border border-white/15 px-3 text-[11px] font-bold uppercase tracking-[0.08em] text-white hover:bg-white/10">
                <Pencil className="h-3.5 w-3.5" /> Editar
            </button>
            <EditorPanel
                open={!!draft}
                onOpenChange={open => !open && !busy && setDraft(null)}
                title="Editar item"
                footer={
                    <Button onClick={save} disabled={busy || processing} className="h-12 w-full rounded-full bg-white text-xs font-black uppercase tracking-[0.06em] text-black hover:bg-zinc-200">
                        {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Salvar alterações
                    </Button>
                }
            >
                {draft && <MenuItemFields draft={draft} setDraft={setDraft} categories={categories} onProcessingChange={setProcessing} />}
            </EditorPanel>
        </>
    );
}
