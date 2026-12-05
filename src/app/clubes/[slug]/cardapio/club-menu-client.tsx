'use client';

import { useMemo, useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import { ManagedImage } from '@/components/managed-image';
import { BackToClubCard } from '@/components/club/back-to-club-card';
import { MenuFilters, useLiveMenu } from '@/components/club/menu-section';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { filterMenu, formatPrice, menuCategories } from '@/lib/menu';
import type { MenuItem, NightclubProfile } from '@/types';

/** Card do item na grade: foto quadrada, nome e preço. */
function MenuTile({ item, onOpen }: { item: MenuItem; onOpen: () => void }) {
    const price = formatPrice(item.price);
    return (
        <button type="button" onClick={onOpen} className="group flex flex-col overflow-hidden rounded-2xl bg-card text-left transition-colors hover:bg-zinc-800">
            <div className="relative aspect-square w-full overflow-hidden bg-zinc-800">
                {item.photoUrl ? (
                    <ManagedImage src={item.photoUrl} alt={item.name} fill className="object-cover transition-transform duration-500 group-hover:scale-105" />
                ) : (
                    <div className="flex h-full w-full items-center justify-center">
                        <UtensilsCrossed className="h-8 w-8 text-zinc-600" />
                    </div>
                )}
            </div>
            <div className="flex flex-1 flex-col gap-1 p-3">
                <h3 className="line-clamp-2 text-[13px] font-bold uppercase leading-tight text-white">{item.name}</h3>
                {price && <p className="mt-auto text-[12px] font-semibold tracking-[0.04em] text-zinc-300">{price}</p>}
            </div>
        </button>
    );
}

/** Página do cardápio completo: busca, categorias e itens agrupados por categoria. Atualiza em tempo real. */
export function ClubMenuClient({ club, hostname }: { club: NightclubProfile; hostname: string }) {
    const items = useLiveMenu(club);
    const categories = useMemo(() => menuCategories(items), [items]);
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState<string | null>(null);
    const [openItem, setOpenItem] = useState<MenuItem | null>(null);

    const filtered = useMemo(() => filterMenu(items, search, category), [items, search, category]);
    // Agrupa por categoria, na ordem do cardápio
    const groups = useMemo(
        () => menuCategories(filtered).map(c => ({ category: c, items: filtered.filter(i => i.category.toLowerCase() === c.toLowerCase()) })),
        [filtered],
    );
    const openPrice = formatPrice(openItem?.price);

    return (
        <div className="mx-auto w-full max-w-5xl space-y-8">
            <div className="mx-auto max-w-lg">
                <BackToClubCard club={club} hostname={hostname} />
            </div>

            <section className="space-y-6 text-center">
                <div>
                    <h1 className="text-3xl font-black uppercase tracking-tighter text-white md:text-4xl">Cardápio</h1>
                    <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.08em] text-zinc-500">{club.name}</p>
                </div>
                <MenuFilters
                    className="mx-auto max-w-lg text-left"
                    search={search}
                    onSearch={setSearch}
                    categories={categories}
                    category={category}
                    onCategory={setCategory}
                    count={filtered.length}
                />
            </section>

            {items.length === 0 ? (
                <div className="rounded-[2rem] bg-card py-20 text-center">
                    <UtensilsCrossed className="mx-auto mb-4 h-12 w-12 text-zinc-500" />
                    <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-zinc-500">O cardápio ainda está vazio</p>
                </div>
            ) : filtered.length === 0 ? (
                <div className="rounded-[2rem] bg-card py-20 text-center">
                    <h3 className="text-lg font-black uppercase tracking-tighter text-white">Nenhum item encontrado</h3>
                    <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.06em] text-zinc-500">Tente mudar a categoria ou a busca.</p>
                </div>
            ) : (
                <div className="space-y-10">
                    {groups.map(group => (
                        <section key={group.category} className="space-y-4">
                            <div className="flex items-center gap-3">
                                <h2 className="text-[14px] font-black uppercase tracking-[0.08em] text-white">{group.category}</h2>
                                <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-zinc-500">{group.items.length}</span>
                                <div className="h-px flex-1 bg-zinc-800" />
                            </div>
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                                {group.items.map(item => <MenuTile key={item.id} item={item} onOpen={() => setOpenItem(item)} />)}
                            </div>
                        </section>
                    ))}
                </div>
            )}

            {/* Item aberto: foto grande, descrição e valor */}
            <Dialog open={!!openItem} onOpenChange={(open) => !open && setOpenItem(null)}>
                <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto rounded-[2rem] border-none bg-card p-0">
                    {openItem && (
                        <div>
                            {openItem.photoUrl && (
                                <div className="relative aspect-square w-full bg-zinc-800">
                                    <ManagedImage src={openItem.photoUrl} alt={openItem.name} fill className="object-cover" />
                                </div>
                            )}
                            <div className="space-y-4 p-6">
                                <span className="inline-block rounded-full border border-zinc-700 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-zinc-300">
                                    {openItem.category}
                                </span>
                                <DialogTitle className="text-2xl font-black uppercase leading-tight tracking-tight text-white">{openItem.name}</DialogTitle>
                                {openItem.description && (
                                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-300">{openItem.description}</p>
                                )}
                                {openPrice && <p className="text-3xl font-black text-white">{openPrice}</p>}
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
