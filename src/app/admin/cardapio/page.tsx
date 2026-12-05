'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { doc } from 'firebase/firestore';
import { ref as storageRef, uploadString, getDownloadURL } from 'firebase/storage';
import { ArrowDown, ArrowUp, Camera, ExternalLink, Loader2, Pencil, Plus, Trash2, UtensilsCrossed } from 'lucide-react';
import { useDoc, useFirestore, useMemoFirebase, useStorage, useUser, updateDocument } from '@/firebase';
import type { MenuItem, NightclubProfile } from '@/types';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { compressPhotoToDataUrl } from '@/lib/guest-list';
import { formatPrice, menuCategories, parsePrice, priceToInput } from '@/lib/menu';
import { cn, getClubUrl } from '@/lib/utils';

type Draft = { id: string; name: string; category: string; price: string; description: string; photo: string; available: boolean };

const emptyDraft = (): Draft => ({ id: '', name: '', category: '', price: '', description: '', photo: '', available: true });

/** Remove campos vazios (o Firestore não aceita undefined). */
function cleanItem(item: MenuItem): MenuItem {
    const out: MenuItem = { id: item.id, name: item.name, category: item.category, price: item.price ?? null, available: item.available !== false };
    if (item.description) out.description = item.description;
    if (item.photoUrl) out.photoUrl = item.photoUrl;
    return out;
}

function MenuManager({ club }: { club: NightclubProfile }) {
    const firestore = useFirestore();
    const storage = useStorage();
    const { toast } = useToast();
    const fileInput = useRef<HTMLInputElement>(null);

    const items = useMemo(() => club.menu || [], [club.menu]);
    const categories = useMemo(() => menuCategories(items), [items]);

    const [draft, setDraft] = useState<Draft | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);

    const saveMenu = async (next: MenuItem[], message?: string) => {
        if (!firestore) return false;
        try {
            await updateDocument(doc(firestore, 'nightclubProfiles', club.id), { menu: next.map(cleanItem) });
            if (message) toast({ title: message });
            return true;
        } catch (e) {
            console.error(e);
            toast({ variant: 'destructive', title: 'Falha ao salvar', description: 'Não foi possível salvar o cardápio. Tente novamente.' });
            return false;
        }
    };

    const openNew = () => setDraft({ ...emptyDraft(), category: categories[0] || '' });
    const openEdit = (item: MenuItem) => setDraft({
        id: item.id,
        name: item.name,
        category: item.category,
        price: priceToInput(item.price),
        description: item.description || '',
        photo: item.photoUrl || '',
        available: item.available !== false,
    });

    const handlePickPhoto = async (file?: File) => {
        if (!file || !draft) return;
        setIsProcessingPhoto(true);
        try {
            const dataUrl = await compressPhotoToDataUrl(file, 800);
            setDraft(d => d && { ...d, photo: dataUrl });
        } catch (e) {
            toast({ variant: 'destructive', title: 'Foto inválida', description: (e as Error).message });
        } finally {
            setIsProcessingPhoto(false);
            if (fileInput.current) fileInput.current.value = '';
        }
    };

    const handleSaveDraft = async () => {
        if (!draft) return;
        const name = draft.name.trim();
        const category = draft.category.trim();
        if (name.length < 2) { toast({ variant: 'destructive', title: 'Informe o nome do item' }); return; }
        if (!category) { toast({ variant: 'destructive', title: 'Informe a categoria' }); return; }
        const price = parsePrice(draft.price);
        if (price === undefined) { toast({ variant: 'destructive', title: 'Preço inválido', description: 'Use o formato 24,90.' }); return; }

        setIsSaving(true);
        try {
            const id = draft.id || (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now()));
            let photoUrl = draft.photo;
            // Foto nova (data URL): envia para o Storage
            if (photoUrl.startsWith('data:image')) {
                if (!storage) throw new Error('Storage indisponível');
                const fileRef = storageRef(storage, `clubes/${club.id}/menu/${id}-${Date.now()}.webp`);
                await uploadString(fileRef, photoUrl, 'data_url');
                photoUrl = await getDownloadURL(fileRef);
            }
            // Mantém a grafia já usada da categoria (ex.: "bebidas" -> "Bebidas")
            const existingCategory = categories.find(c => c.toLowerCase() === category.toLowerCase()) || category;
            const item: MenuItem = {
                id,
                name,
                category: existingCategory,
                price,
                description: draft.description.trim(),
                photoUrl,
                available: draft.available,
            };
            const next = draft.id ? items.map(i => (i.id === draft.id ? item : i)) : [...items, item];
            if (await saveMenu(next, draft.id ? 'Item atualizado!' : 'Item adicionado ao cardápio!')) setDraft(null);
        } catch (e) {
            console.error(e);
            toast({ variant: 'destructive', title: 'Falha ao salvar', description: 'Não foi possível enviar a foto. Tente novamente.' });
        } finally {
            setIsSaving(false);
        }
    };

    /** Vizinho (acima/abaixo) dentro da mesma categoria; -1 se não houver. */
    const neighborIndex = (index: number, delta: number) => {
        const cat = items[index].category.toLowerCase();
        for (let i = index + delta; i >= 0 && i < items.length; i += delta) {
            if (items[i].category.toLowerCase() === cat) return i;
        }
        return -1;
    };

    const move = (index: number, delta: number) => {
        const target = neighborIndex(index, delta);
        if (target < 0) return;
        const next = [...items];
        [next[index], next[target]] = [next[target], next[index]];
        saveMenu(next);
    };

    const toggleAvailable = (item: MenuItem, available: boolean) =>
        saveMenu(items.map(i => (i.id === item.id ? { ...i, available } : i)));

    const remove = (item: MenuItem) => {
        if (!window.confirm(`Remover "${item.name}" do cardápio?`)) return;
        saveMenu(items.filter(i => i.id !== item.id), 'Item removido.');
    };

    const publicUrl = getClubUrl({ slug: club.slug, customDomain: club.customDomain }, typeof window !== 'undefined' ? window.location.hostname : '');

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-black uppercase tracking-tight">
                        <UtensilsCrossed className="h-6 w-6" /> Cardápio
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Os itens aparecem na sua página, no accordion &quot;Cardápio&quot;, separados por categoria.
                    </p>
                </div>
                <div className="flex gap-2">
                    {club.slug && (
                        <a href={publicUrl} target="_blank" rel="noopener noreferrer">
                            <Button variant="outline" className="rounded-full"><ExternalLink className="mr-2 h-4 w-4" /> Ver página</Button>
                        </a>
                    )}
                    <Button onClick={openNew} className="rounded-full bg-white text-black hover:bg-zinc-200">
                        <Plus className="mr-2 h-4 w-4" /> Adicionar item
                    </Button>
                </div>
            </div>

            {items.length === 0 ? (
                <div className="rounded-2xl bg-card py-16 text-center">
                    <UtensilsCrossed className="mx-auto h-10 w-10 text-zinc-600" />
                    <p className="mt-3 text-sm text-muted-foreground">Seu cardápio está vazio. Adicione o primeiro item.</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {categories.map(category => (
                        <section key={category} className="space-y-2">
                            <h2 className="px-1 text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">{category}</h2>
                            {items.map((item, index) => item.category.toLowerCase() !== category.toLowerCase() ? null : (
                                <div key={item.id} className={cn('flex items-center gap-3 rounded-2xl bg-card p-3', item.available === false && 'opacity-60')}>
                                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-zinc-800">
                                        {item.photoUrl ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={item.photoUrl} alt={item.name} className="h-full w-full object-cover" />
                                        ) : (
                                            <div className="flex h-full w-full items-center justify-center"><UtensilsCrossed className="h-5 w-5 text-zinc-600" /></div>
                                        )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-bold uppercase">{item.name}</p>
                                        <p className="truncate text-xs text-zinc-400">
                                            {[formatPrice(item.price), item.available === false ? 'Escondido' : ''].filter(Boolean).join(' · ') || 'Sem preço'}
                                        </p>
                                    </div>
                                    <Switch
                                        checked={item.available !== false}
                                        onCheckedChange={(v) => toggleAvailable(item, v)}
                                        className="data-[state=checked]:bg-white data-[state=unchecked]:bg-zinc-700"
                                        aria-label="Mostrar no cardápio"
                                    />
                                    <div className="flex shrink-0 items-center">
                                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => move(index, -1)} disabled={neighborIndex(index, -1) < 0} aria-label="Subir"><ArrowUp className="h-4 w-4" /></Button>
                                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => move(index, 1)} disabled={neighborIndex(index, 1) < 0} aria-label="Descer"><ArrowDown className="h-4 w-4" /></Button>
                                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(item)} aria-label="Editar"><Pencil className="h-4 w-4" /></Button>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => remove(item)} aria-label="Remover"><Trash2 className="h-4 w-4" /></Button>
                                    </div>
                                </div>
                            ))}
                        </section>
                    ))}
                    <p className="px-1 text-xs text-muted-foreground">
                        Dica: o interruptor esconde o item do cardápio sem apagar (ex.: acabou). As setas mudam a ordem dentro da categoria; as categorias aparecem na ordem em que foram criadas.
                    </p>
                </div>
            )}

            <Dialog open={!!draft} onOpenChange={(open) => !open && !isSaving && setDraft(null)}>
                <DialogContent className="max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{draft?.id ? 'Editar item' : 'Novo item'}</DialogTitle>
                    </DialogHeader>
                    {draft && (
                        <div className="space-y-4">
                            <div className="flex items-center gap-4">
                                <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-zinc-800">
                                    {draft.photo ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={draft.photo} alt="" className="h-full w-full object-cover" />
                                    ) : (
                                        <UtensilsCrossed className="h-8 w-8 text-zinc-600" />
                                    )}
                                </div>
                                <div className="flex flex-col gap-2">
                                    <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={(e) => handlePickPhoto(e.target.files?.[0])} />
                                    <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => fileInput.current?.click()} disabled={isProcessingPhoto}>
                                        {isProcessingPhoto ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />}
                                        {draft.photo ? 'Trocar foto' : 'Escolher foto'}
                                    </Button>
                                    {draft.photo && (
                                        <Button type="button" variant="ghost" size="sm" className="rounded-full text-zinc-400" onClick={() => setDraft({ ...draft, photo: '' })}>
                                            Remover foto
                                        </Button>
                                    )}
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="menu-name">Nome</Label>
                                <Input id="menu-name" className="h-12" maxLength={60} placeholder="Ex: Gin tônica" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="menu-category">Categoria</Label>
                                <Input id="menu-category" className="h-12" maxLength={30} list="menu-categories" placeholder="Ex: Drinks" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} />
                                <datalist id="menu-categories">
                                    {categories.map(c => <option key={c} value={c} />)}
                                </datalist>
                                {categories.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5">
                                        {categories.map(c => (
                                            <button
                                                key={c}
                                                type="button"
                                                onClick={() => setDraft({ ...draft, category: c })}
                                                className={cn(
                                                    'rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]',
                                                    draft.category.trim().toLowerCase() === c.toLowerCase() ? 'bg-white text-black' : 'bg-zinc-800 text-white',
                                                )}
                                            >
                                                {c}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="menu-price">Preço (opcional)</Label>
                                <Input id="menu-price" className="h-12" inputMode="decimal" placeholder="Ex: 24,90" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="menu-description">Descrição (opcional)</Label>
                                <Textarea id="menu-description" rows={3} maxLength={300} className="resize-none" placeholder="Ex: Gin, tônica, limão siciliano e alecrim." value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
                            </div>
                            <div className="flex items-center justify-between gap-4 rounded-xl bg-zinc-800/50 p-3">
                                <div>
                                    <p className="text-sm font-medium">Mostrar no cardápio</p>
                                    <p className="text-xs text-muted-foreground">Desligado: o item fica salvo, mas escondido.</p>
                                </div>
                                <Switch checked={draft.available} onCheckedChange={(v) => setDraft({ ...draft, available: v })} className="data-[state=checked]:bg-white data-[state=unchecked]:bg-zinc-700" />
                            </div>
                        </div>
                    )}
                    <DialogFooter>
                        <Button onClick={handleSaveDraft} disabled={isSaving || isProcessingPhoto} className="h-12 w-full rounded-full bg-white text-black hover:bg-zinc-200 text-xs font-black uppercase tracking-[0.06em]">
                            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {draft?.id ? 'Salvar alterações' : 'Adicionar ao cardápio'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

export default function AdminMenuPage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const router = useRouter();

    const clubProfileRef = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        return doc(firestore, 'nightclubProfiles', user.uid);
    }, [user, firestore]);

    const { data: clubProfile, isLoading: isProfileLoading } = useDoc<NightclubProfile>(clubProfileRef);

    useEffect(() => {
        if (!isUserLoading && !user) {
            router.push('/login');
            return;
        }
        if (!isUserLoading && user && !isProfileLoading && !clubProfile) {
            router.push('/admin/profile');
        }
    }, [user, isUserLoading, clubProfile, isProfileLoading, router]);

    if (isUserLoading || isProfileLoading || !user || !clubProfile) {
        return (
            <div className="flex min-h-screen flex-col bg-background">
                <Header />
                <div className="flex flex-1 items-center justify-center">
                    <Loader2 className="h-12 w-12 animate-spin text-primary" />
                </div>
            </div>
        );
    }

    return (
        <div className="flex min-h-screen flex-col bg-background text-white">
            <Header />
            <main className="container mx-auto max-w-3xl flex-1 p-4 lg:p-6">
                <MenuManager club={{ ...clubProfile, id: clubProfile.id || user.uid }} />
            </main>
            <Footer />
        </div>
    );
}
