'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { doc } from 'firebase/firestore';
import { ref as storageRef, uploadString, getDownloadURL } from 'firebase/storage';
import { BadgePercent, Camera, ExternalLink, ListOrdered, Loader2, Plus, Package, Star, Wine, X } from 'lucide-react';
import { useDoc, useFirestore, useMemoFirebase, useStorage, useUser, updateDocument } from '@/firebase';
import type { MenuItem, NightclubProfile } from '@/types';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { EditorPanel } from '@/components/editor-panel';
import { AdminGroup } from '@/components/admin-group';
import { IconSwitch } from '@/components/icon-switch';
import { EditButton, RemoveButton, ReorderArrows } from '@/components/card-controls';
import { useToast } from '@/hooks/use-toast';
import { usePhotoCropper } from '@/components/photo-crop';
import { FEATURED_CATEGORY, featuredItems, filterMenu, formatPrice, menuCategories, menuFilterCategories, parsePrice, priceToInput } from '@/lib/menu';
import { MenuCategoryDropdown, MenuFilters } from '@/components/club/menu-section';
import { PromotionsManager, type PromoDialogState } from './promotions-manager';
import { cn, getClubUrl } from '@/lib/utils';
import { confirmAction } from '@/components/confirm-dialog';
import { deleteStoredImage } from '@/lib/storage-cleanup';
import { useManagedClub } from '@/hooks/use-managed-club';
import { SectionSettingSwitch } from '@/components/club/section-setting-switch';
import { startField } from '@/lib/club-start';

type Draft = { id: string; name: string; category: string; price: string; description: string; options: string[]; photo: string; available: boolean; featured: boolean };

/** Máximo de opções por produto */
const MAX_OPTIONS = 20;

const emptyDraft = (): Draft => ({ id: '', name: '', category: '', price: '', description: '', options: [], photo: '', available: true, featured: false });

const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

/** Remove campos vazios (o Firestore não aceita undefined). */
function cleanItem(item: MenuItem): MenuItem {
    const out: MenuItem = { id: item.id, name: item.name, category: item.category, price: item.price ?? null, available: item.available !== false };
    if (item.description) out.description = item.description;
    if (item.options?.length) out.options = item.options;
    if (item.photoUrl) out.photoUrl = item.photoUrl;
    if (item.featured) out.featured = true;
    if (item.featured && item.featuredOrder != null) out.featuredOrder = item.featuredOrder;
    return out;
}

/**
 * Garante um id único por item. Itens com o mesmo id (ex.: cadastrados por cópia) fariam
 * o interruptor de estoque esconder todos de uma vez — às vezes a categoria inteira.
 */
function withUniqueIds(items: MenuItem[]): MenuItem[] {
    const seen = new Set<string>();
    return items.map(item => {
        if (item.id && !seen.has(item.id)) { seen.add(item.id); return item; }
        const id = newId();
        seen.add(id);
        return { ...item, id };
    });
}

/** Interruptor com o nome ao lado (Estoque, Destaque). */
function MenuManager({ club }: { club: NightclubProfile }) {
    const firestore = useFirestore();
    const storage = useStorage();
    const { toast } = useToast();
    const fileInput = useRef<HTMLInputElement>(null);
    const cropper = usePhotoCropper();

    const items = useMemo(() => withUniqueIds(club.menu || []), [club.menu]);
    const categories = useMemo(() => menuCategories(items), [items]);

    // Busca e categoria (mesmas do cardápio público, mas incluem os itens escondidos)
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState<string | null>(null);
    const filterCategories = useMemo(() => menuFilterCategories(items), [items]);
    // Categoria que deixou de existir (ex.: último destaque desmarcado) volta para "Todas"
    useEffect(() => {
        if (category && !filterCategories.some(c => c.toLowerCase() === category.toLowerCase())) setCategory(null);
    }, [category, filterCategories]);
    const filtering = search.trim().length > 0 || !!category;
    const shownIds = useMemo(() => new Set(filterMenu(items, search, category).map(i => i.id)), [items, search, category]);
    const shownCategories = categories.filter(c => items.some(i => shownIds.has(i.id) && i.category.toLowerCase() === c.toLowerCase()));
    const featuredCount = items.filter(i => i.featured).length;

    // Grupos abertos (categorias e Destaques): começam fechados; na busca ou com uma categoria escolhida, abrem todos
    const [toggled, setToggled] = useState<Set<string>>(new Set());
    useEffect(() => { setToggled(new Set()); }, [filtering, search, category]);
    const groupProps = (name: string) => {
        const key = name.toLowerCase();
        return {
            open: toggled.has(key) !== filtering,
            onOpenChange: () => setToggled(prev => {
                const next = new Set(prev);
                if (!next.delete(key)) next.add(key);
                return next;
            }),
        };
    };

    const [draft, setDraft] = useState<Draft | null>(null);
    const [promoDialog, setPromoDialog] = useState<PromoDialogState>(null);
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
        options: item.options || [],
        photo: item.photoUrl || '',
        available: item.available !== false,
        featured: !!item.featured,
    });

    const handlePickPhoto = async (file?: File) => {
        if (!file || !draft) return;
        setIsProcessingPhoto(true);
        try {
            const dataUrl = await cropper.pick(file, 'product');
            if (dataUrl) setDraft(d => d && { ...d, photo: dataUrl });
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
            const id = draft.id || newId();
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
                // Opções preenchidas, sem repetir
                options: Array.from(new Set(draft.options.map(o => o.trim()).filter(Boolean))).slice(0, MAX_OPTIONS),
                photoUrl,
                available: draft.available,
                featured: draft.featured,
                // Destaque: mantém a posição; recém-marcado vai para o fim dos destaques
                featuredOrder: !draft.featured ? undefined : items.find(i => i.id === draft.id && i.featured)?.featuredOrder ?? nextFeaturedOrder(),
            };
            const next = draft.id ? items.map(i => (i.id === draft.id ? item : i)) : [...items, item];
            const previousPhoto = draft.id ? items.find(i => i.id === draft.id)?.photoUrl : undefined;
            if (await saveMenu(next, draft.id ? 'Item atualizado!' : 'Item adicionado ao cardápio!')) {
                setDraft(null);
                // Foto trocada ou tirada: a antiga sai do servidor
                if (previousPhoto && previousPhoto !== photoUrl) deleteStoredImage(storage, previousPhoto, club.id);
            }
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

    // Ordem das categorias = ordem em que aparecem no cardápio salvo: mover uma categoria
    // reagrupa os itens na nova ordem (a ordem dos itens dentro de cada uma não muda)
    const [orderingCats, setOrderingCats] = useState(false);
    const moveCategory = (index: number, delta: number) => {
        const target = index + delta;
        if (target < 0 || target >= categories.length) return;
        const order = [...categories];
        [order[index], order[target]] = [order[target], order[index]];
        const next = order.flatMap(c => items.filter(i => i.category.trim().toLowerCase() === c.toLowerCase()));
        // Itens sem categoria (não deveria haver) ficam no fim, sem se perder
        const rest = items.filter(i => !next.includes(i));
        saveMenu([...next, ...rest]);
    };

    const move = (index: number, delta: number) => {
        const target = neighborIndex(index, delta);
        if (target < 0) return;
        const next = [...items];
        [next[index], next[target]] = [next[target], next[index]];
        saveMenu(next);
    };

    // Pela posição na lista: muda só este item, mesmo que outro tenha o mesmo id
    const toggleAvailable = (index: number, available: boolean) =>
        saveMenu(items.map((i, idx) => (idx === index ? { ...i, available } : i)));

    // Destaques, na ordem em que aparecem no topo do cardápio
    const featuredList = useMemo(() => featuredItems(items), [items]);
    // Grupo Destaques do admin: em "Todas" e em "Destaques" (respeita a busca)
    const shownFeatured = !category || category === FEATURED_CATEGORY ? featuredList.filter(i => shownIds.has(i.id)) : [];
    // Posição para um novo destaque: depois de todos os outros
    function nextFeaturedOrder() {
        return featuredList.reduce((max, i, pos) => Math.max(max, i.featuredOrder ?? pos), -1) + 1;
    }

    const toggleFeatured = (index: number, featured: boolean) =>
        saveMenu(
            items.map((i, idx) => (idx === index ? { ...i, featured, featuredOrder: featured ? nextFeaturedOrder() : undefined } : i)),
            featured ? 'Item em destaque no topo do cardápio.' : undefined,
        );

    /** Sobe/desce dentro de "Destaques" (não mexe na ordem das categorias). */
    const moveFeatured = (pos: number, delta: number) => {
        const target = pos + delta;
        if (target < 0 || target >= featuredList.length) return;
        const order = [...featuredList];
        [order[pos], order[target]] = [order[target], order[pos]];
        const position = new Map(order.map((item, p) => [item, p]));
        saveMenu(items.map(i => (position.has(i) ? { ...i, featuredOrder: position.get(i) } : i)));
    };

    const remove = async (item: MenuItem) => {
        const promoCount = (club.promotions || []).filter(p => p.itemId === item.id).length;
        if (!(await confirmAction({
            title: `Remover "${item.name}" do cardápio?`,
            description: promoCount ? 'As promoções dele também serão removidas.' : undefined,
            confirmText: 'Remover',
            destructive: true,
        }))) return;
        setDraft(null); // fecha o painel de edição
        saveMenu(items.filter(i => i.id !== item.id), 'Item removido.').then(ok => {
            // A foto do item sai do servidor junto
            if (ok) deleteStoredImage(storage, item.photoUrl, club.id);
            // Promoção sem item não aparece em lugar nenhum: apaga junto
            if (ok && promoCount && firestore) {
                updateDocument(doc(firestore, 'nightclubProfiles', club.id), { promotions: (club.promotions || []).filter(p => p.itemId !== item.id) })
                    .catch(e => console.error(e));
            }
        });
    };

    /** Card do item em duas linhas: o produto em cima, os controles embaixo (melhor no celular). */
    const renderCard = (
        item: MenuItem,
        index: number,
        group: 'destaque' | 'categoria',
        arrows: { up: () => void; down: () => void; canUp: boolean; canDown: boolean },
    ) => (
        <div key={`${group}-${item.id}`} className="rounded-2xl bg-card p-3">
            <div className={cn('flex items-center gap-3', item.available === false && 'opacity-60')}>
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-zinc-800">
                    {item.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.photoUrl} alt={item.name} className="h-full w-full object-cover" />
                    ) : (
                        <div className="flex h-full w-full items-center justify-center"><Wine className="h-5 w-5 text-zinc-600" /></div>
                    )}
                </div>
                <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-sm font-bold uppercase">
                        {item.featured && <Star className="h-3.5 w-3.5 shrink-0 fill-current" aria-label="Destaque" />}
                        <span className="truncate">{item.name}</span>
                    </p>
                    <p className="truncate text-xs text-zinc-400">
                        {[formatPrice(item.price) || 'Sem preço', item.available === false ? 'Sem estoque (escondido)' : ''].filter(Boolean).join(' · ')}
                    </p>
                </div>
                <ReorderArrows onUp={arrows.up} onDown={arrows.down} canUp={arrows.canUp} canDown={arrows.canDown} />
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-800 pt-3">
                <div className="flex items-center gap-4">
                    <IconSwitch icon={Package} label="Estoque (mostrar no cardápio)" checked={item.available !== false} onChange={(v) => toggleAvailable(index, v)} />
                    <IconSwitch icon={Star} label="Destaque" checked={!!item.featured} onChange={(v) => toggleFeatured(index, v)} />
                </div>
                <EditButton onClick={() => openEdit(item)} />
            </div>
        </div>
    );

    const publicUrl = getClubUrl({ slug: club.slug, customDomain: club.customDomain }, typeof window !== 'undefined' ? window.location.hostname : '');

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-black uppercase tracking-tight">
                        <Wine className="h-6 w-6" /> Cardápio
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Os itens aparecem na sua página, no accordion &quot;Cardápio&quot;, separados por categoria.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {club.slug && (
                        <a href={publicUrl} target="_blank" rel="noopener noreferrer">
                            <Button variant="outline" className="rounded-full"><ExternalLink className="mr-2 h-4 w-4" /> Ver página</Button>
                        </a>
                    )}
                    <Button onClick={openNew} className="rounded-full bg-white text-black hover:bg-zinc-200">
                        <Plus className="mr-2 h-4 w-4" /> Adicionar item
                    </Button>
                    {categories.length > 1 && (
                        <Button onClick={() => setOrderingCats(true)} className="rounded-full bg-zinc-800 text-white hover:bg-zinc-700">
                            <ListOrdered className="mr-2 h-4 w-4" /> Organizar categorias
                        </Button>
                    )}
                    {items.length > 0 && (
                        <Button onClick={() => setPromoDialog({ id: '' })} className="rounded-full bg-zinc-800 text-white hover:bg-zinc-700">
                            <BadgePercent className="mr-2 h-4 w-4" /> Criar promoção
                        </Button>
                    )}
                </div>
            </div>

            {items.length === 0 ? (
                <div className="rounded-2xl bg-card py-16 text-center">
                    <Wine className="mx-auto h-10 w-10 text-zinc-600" />
                    <p className="mt-3 text-sm text-muted-foreground">Seu cardápio está vazio. Adicione o primeiro item.</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {/* Busca e menu de categorias: os mesmos do cardápio público (com "Destaques") */}
                    <div className="space-y-3">
                        <MenuFilters
                            search={search}
                            onSearch={setSearch}
                            categories={filterCategories}
                            category={category}
                            onCategory={setCategory}
                            count={shownIds.size}
                            showCount={false}
                            showCategoryButtons={false}
                        />
                        {/* Mesma linha do cardápio público: contadores (ícone + número) e o menu suspenso de categorias */}
                        <div className="flex items-center gap-2">
                            <span
                                className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-zinc-800 px-3 text-sm font-black text-white"
                                aria-label={filtering ? `${shownIds.size} de ${items.length} itens` : `${items.length} itens`}
                            >
                                <Wine className="h-4 w-4" strokeWidth={2} />
                                {shownIds.size}
                            </span>
                            <span
                                className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-zinc-800 px-3 text-sm font-black text-white"
                                aria-label={`${featuredCount} em destaque`}
                            >
                                <Star className="h-4 w-4" strokeWidth={2} />
                                {featuredCount}
                            </span>
                            {filterCategories.length > 1 && (
                                <MenuCategoryDropdown categories={filterCategories} category={category} onCategory={setCategory} />
                            )}
                        </div>
                    </div>

                    {/* Promoções acima dos destaques (somem durante a busca/filtro) */}
                    <PromotionsManager club={club} items={items} dialog={promoDialog} onDialog={setPromoDialog} showList={!filtering} />

                    {shownIds.size === 0 ? (
                        <div className="rounded-2xl bg-card py-12 text-center">
                            <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Nenhum item encontrado</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {/* Destaques no topo, como no cardápio: as setas daqui mudam só a ordem dos destaques */}
                            {shownFeatured.length > 0 && (
                                <AdminGroup title="Destaques" icon={Star} count={shownFeatured.length} {...groupProps(FEATURED_CATEGORY)}>
                                    {shownFeatured.map(item => {
                                        const pos = featuredList.indexOf(item);
                                        return renderCard(item, items.indexOf(item), 'destaque', {
                                            up: () => moveFeatured(pos, -1), down: () => moveFeatured(pos, 1),
                                            canUp: pos > 0, canDown: pos < featuredList.length - 1,
                                        });
                                    })}
                                </AdminGroup>
                            )}
                            {category !== FEATURED_CATEGORY && shownCategories.map(category => (
                                <AdminGroup
                                    key={category}
                                    title={category}
                                    count={items.filter(i => shownIds.has(i.id) && i.category.toLowerCase() === category.toLowerCase()).length}
                                    {...groupProps(category)}
                                >
                                    {items.map((item, index) => item.category.toLowerCase() !== category.toLowerCase() || !shownIds.has(item.id) ? null : renderCard(item, index, 'categoria', {
                                        up: () => move(index, -1), down: () => move(index, 1),
                                        canUp: neighborIndex(index, -1) >= 0, canDown: neighborIndex(index, 1) >= 0,
                                    }))}
                                </AdminGroup>
                            ))}
                        </div>
                    )}
                    <p className="px-1 text-xs text-muted-foreground">
                        Dica: a chave da caixa (estoque) desligada esconde só aquele item do cardápio, sem apagar (ex.: acabou). A da estrela (destaque) coloca o item também no topo do cardápio, acima de todas as categorias: organize a ordem pelas setas do grupo Destaques. As setas das categorias mudam a ordem dentro da categoria; a ordem das categorias fica em "Organizar categorias".
                    </p>
                </div>
            )}

            {/* Ordem das categorias no cardápio e na lista de categorias (Promoções e Destaques ficam sempre no topo) */}
            <EditorPanel open={orderingCats} onOpenChange={setOrderingCats} title="Organizar categorias">
                <div className="space-y-3">
                    <p className="text-xs text-zinc-400">Use as setas para escolher a ordem das categorias no cardápio e no menu de categorias. Promoções e Destaques continuam sempre no topo.</p>
                    <ul className="space-y-2">
                        {categories.map((c, i) => (
                            <li key={c} className="flex items-center gap-3 rounded-2xl bg-zinc-800 py-2 pl-4 pr-2">
                                <span className="w-5 shrink-0 text-xs font-bold tabular-nums text-zinc-500">{i + 1}</span>
                                <span className="min-w-0 flex-1 truncate text-sm font-bold uppercase tracking-[0.04em]">{c}</span>
                                <span className="shrink-0 text-xs font-bold tabular-nums text-zinc-400">{items.filter(it => it.category.trim().toLowerCase() === c.toLowerCase()).length}</span>
                                <ReorderArrows
                                    onUp={() => moveCategory(i, -1)} onDown={() => moveCategory(i, 1)}
                                    canUp={i > 0 && !isSaving} canDown={i < categories.length - 1 && !isSaving}
                                    label={`categoria ${c}`}
                                />
                            </li>
                        ))}
                    </ul>
                </div>
            </EditorPanel>

            <EditorPanel
                    open={!!draft}
                    onOpenChange={(open) => !open && !isSaving && setDraft(null)}
                    title={draft?.id ? 'Editar item' : 'Novo item'}
                    footer={<>
                        <Button onClick={handleSaveDraft} disabled={isSaving || isProcessingPhoto} className="h-12 w-full rounded-full bg-white text-black hover:bg-zinc-200 text-xs font-black uppercase tracking-[0.06em]">
                            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {draft?.id ? 'Salvar alterações' : 'Adicionar ao cardápio'}
                        </Button>
                        {draft?.id && (
                            <RemoveButton label="Remover do cardápio" disabled={isSaving} onClick={() => { const it = items.find(x => x.id === draft.id); if (it) remove(it); }} />
                        )}
                    </>}
                >
                    {draft && (
                        <div className="space-y-4">
                            <div className="flex items-center gap-4">
                                <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-zinc-800">
                                    {draft.photo ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={draft.photo} alt="" className="h-full w-full object-cover" />
                                    ) : (
                                        <Wine className="h-8 w-8 text-zinc-600" />
                                    )}
                                </div>
                                <div className="flex flex-col gap-2">
                                    <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={(e) => handlePickPhoto(e.target.files?.[0])} />
                                    {cropper.dialog}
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
                            {/* Opções do produto (ex.: sabores da caipirinha) */}
                            <div className="space-y-2">
                                <Label>Opções (opcional)</Label>
                                {draft.options.map((opt, i) => (
                                    <div key={i} className="relative">
                                        <Input
                                            className="h-12 pr-12"
                                            maxLength={40}
                                            autoFocus={i === draft.options.length - 1 && !opt}
                                            placeholder={i === 0 ? 'Ex: Limão' : i === 1 ? 'Ex: Abacaxi' : 'Ex: Morango'}
                                            value={opt}
                                            onChange={(e) => setDraft({ ...draft, options: draft.options.map((o, j) => (j === i ? e.target.value : o)) })}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setDraft({ ...draft, options: draft.options.filter((_, j) => j !== i) })}
                                            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"
                                            aria-label="Remover opção"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    </div>
                                ))}
                                {draft.options.length < MAX_OPTIONS && (
                                    <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => setDraft({ ...draft, options: [...draft.options, ''] })}>
                                        <Plus className="mr-1.5 h-4 w-4" /> Adicionar opção
                                    </Button>
                                )}
                                <p className="text-xs text-muted-foreground">Ex.: na caipirinha, os sabores (limão, abacaxi, morango). Aparecem no card do produto separados por barra.</p>
                            </div>
                            <div className="flex items-center justify-between gap-4 rounded-xl bg-zinc-800/50 p-3">
                                <div>
                                    <p className="text-sm font-medium">Mostrar no cardápio</p>
                                    <p className="text-xs text-muted-foreground">Desligado: o item fica salvo, mas escondido.</p>
                                </div>
                                <Switch checked={draft.available} onCheckedChange={(v) => setDraft({ ...draft, available: v })} className="data-[state=checked]:bg-white data-[state=unchecked]:bg-zinc-700" />
                            </div>
                            <div className="flex items-center justify-between gap-4 rounded-xl bg-zinc-800/50 p-3">
                                <div>
                                    <p className="text-sm font-medium">Destaque</p>
                                    <p className="text-xs text-muted-foreground">Aparece também no topo do cardápio, acima das categorias.</p>
                                </div>
                                <Switch checked={draft.featured} onCheckedChange={(v) => setDraft({ ...draft, featured: v })} className="data-[state=checked]:bg-white data-[state=unchecked]:bg-zinc-700" />
                            </div>
                        </div>
                    )}
                </EditorPanel>
        </div>
    );
}

export default function AdminMenuPage() {
    // Casa ativa do painel (a conta pode administrar mais de uma casa)
    const { user, isLoading: isUserLoading, clubId } = useManagedClub();
    const firestore = useFirestore();
    const router = useRouter();

    const clubProfileRef = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        return doc(firestore, 'nightclubProfiles', clubId!);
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
            <main className="container mx-auto max-w-3xl flex-1 space-y-4 p-4 lg:p-6">
                {/* Opções do cardápio na página da casa */}
                <div className="space-y-2">
                    <SectionSettingSwitch
                        clubId={clubProfile.id || clubId!}
                        field="menuHidden"
                        invert
                        value={!!clubProfile.menuHidden}
                        label="Mostrar cardápio na página"
                        savedText={on => on ? 'O cardápio voltou a aparecer na página da casa.' : 'O cardápio está escondido da página da casa.'}
                    />
                    <SectionSettingSwitch
                        clubId={clubProfile.id || clubId!}
                        field="menuAccordionOpen"
                        value={startField(clubProfile) === 'menuAccordionOpen'}
                        label="Iniciar com cardápio aberto"
                        savedText={on => on ? 'O cardápio começa aberto na página da casa.' : 'O cardápio começa fechado.'}
                    />
                </div>
                <MenuManager club={{ ...clubProfile, id: clubProfile.id || clubId! }} />
            </main>
            <Footer />
        </div>
    );
}
