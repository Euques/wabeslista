'use client';

import { useMemo, useState } from 'react';
import { doc } from 'firebase/firestore';
import { Search, Tag, UtensilsCrossed, X } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { SectionHeading } from '@/components/club/section-heading';
import { ManagedImage } from '@/components/managed-image';
import { useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { cn } from '@/lib/utils';
import { formatPrice, menuCategories, normalizeSearch, visibleMenuItems } from '@/lib/menu';
import type { MenuItem, NightclubProfile } from '@/types';

/** Linha do item: miniatura, nome e preço (abre para foto grande e descrição). */
function MenuItemRow({ item }: { item: MenuItem }) {
    const price = formatPrice(item.price);
    return (
        <AccordionItem value={item.id} className="border-none bg-card rounded-2xl overflow-hidden">
            <AccordionTrigger className="p-3 hover:no-underline group">
                <div className="flex min-w-0 flex-1 items-center gap-4 text-left">
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-zinc-800 transition-all duration-500 ease-in-out group-data-[state=open]:mr-[-16px] group-data-[state=open]:h-0 group-data-[state=open]:w-0 group-data-[state=open]:opacity-0">
                        {item.photoUrl ? (
                            <ManagedImage src={item.photoUrl} alt={item.name} fill className="object-cover" />
                        ) : (
                            <div className="flex h-full w-full items-center justify-center">
                                <UtensilsCrossed className="h-6 w-6 text-zinc-500" />
                            </div>
                        )}
                    </div>
                    <div className="min-w-0 flex-1">
                        <h3 className="truncate text-[15px] font-bold uppercase leading-tight text-white">{item.name}</h3>
                        {price && <p className="mt-1 text-[11px] font-semibold tracking-[0.06em] text-zinc-300">{price}</p>}
                    </div>
                </div>
            </AccordionTrigger>
            <AccordionContent className="px-4 pb-4 pt-0">
                <div className="space-y-4 border-t border-zinc-800/50 pt-3">
                    {item.photoUrl && (
                        <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-zinc-800">
                            <ManagedImage src={item.photoUrl} alt={item.name} fill className="object-cover" />
                        </div>
                    )}
                    {item.description && (
                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-300">{item.description}</p>
                    )}
                    {price && (
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Valor</span>
                            <span className="text-2xl font-black text-white">{price}</span>
                        </div>
                    )}
                </div>
            </AccordionContent>
        </AccordionItem>
    );
}

/** Accordion "Cardápio" da página do clube: busca, categorias e itens. Atualiza em tempo real. */
export function MenuSection({ clubProfile }: { clubProfile: NightclubProfile }) {
    const firestore = useFirestore();
    const profileRef = useMemoFirebase(
        () => (firestore && clubProfile.id ? doc(firestore, 'nightclubProfiles', clubProfile.id) : null),
        [firestore, clubProfile.id],
    );
    const { data: liveProfile } = useDoc<NightclubProfile>(profileRef);
    const items = useMemo(() => visibleMenuItems(liveProfile ? liveProfile.menu : clubProfile.menu), [liveProfile, clubProfile.menu]);
    const categories = useMemo(() => menuCategories(items), [items]);

    const [search, setSearch] = useState('');
    const [category, setCategory] = useState<string | null>(null);

    const filtered = useMemo(() => {
        const term = normalizeSearch(search);
        return items.filter(item =>
            (!category || item.category.toLowerCase() === category.toLowerCase())
            && (!term || normalizeSearch(`${item.name} ${item.description || ''} ${item.category}`).includes(term)),
        );
    }, [items, search, category]);

    if (items.length === 0) return null;

    return (
        <Accordion type="single" collapsible className="w-full">
            <AccordionItem
                value="cardapio"
                className={cn(
                    'border-none transition-all duration-500 ease-in-out overflow-hidden',
                    'data-[state=closed]:bg-card data-[state=closed]:rounded-2xl data-[state=closed]:mx-0',
                    'data-[state=open]:bg-black data-[state=open]:rounded-none data-[state=open]:-mx-4 sm:data-[state=open]:mx-0',
                )}
            >
                <AccordionTrigger className="group p-4 hover:no-underline">
                    <div className="flex min-w-0 flex-1 items-center justify-between gap-3 pr-2">
                        <SectionHeading icon={UtensilsCrossed} title="Cardápio" hint="Bebidas, porções e mais." />
                        {/* Quantidade de itens: só com o accordion fechado */}
                        <span className="flex h-7 min-w-[28px] shrink-0 items-center justify-center rounded-full bg-red-600 px-2 text-[11px] font-bold text-white group-data-[state=open]:hidden">
                            {items.length}
                        </span>
                    </div>
                </AccordionTrigger>

                <AccordionContent className="space-y-6 px-4 pb-6">
                    <div className="space-y-4 pt-2">
                        {/* Busca */}
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                            <input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Buscar no cardápio"
                                className="h-12 w-full rounded-full bg-card pl-11 pr-11 text-sm text-white placeholder:text-zinc-500 outline-none focus:ring-1 focus:ring-zinc-600 [&::-webkit-search-cancel-button]:hidden"
                            />
                            {search && (
                                <button
                                    type="button"
                                    onClick={() => setSearch('')}
                                    className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-zinc-400 hover:text-white"
                                    aria-label="Limpar busca"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                        </div>

                        {/* Categorias (rolagem horizontal) */}
                        {categories.length > 1 && (
                            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                                {[null, ...categories].map(c => {
                                    const active = c === null ? category === null : category?.toLowerCase() === c.toLowerCase();
                                    const Icon = c === null ? UtensilsCrossed : Tag;
                                    return (
                                        <button
                                            key={c ?? 'todos'}
                                            type="button"
                                            onClick={() => setCategory(c)}
                                            className={cn(
                                                'flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[11px] font-bold uppercase tracking-[0.08em] transition-colors',
                                                active ? 'bg-white text-black' : 'bg-card text-white hover:bg-zinc-800',
                                            )}
                                        >
                                            <Icon className="h-4 w-4" strokeWidth={1.75} />
                                            {c ?? 'Todos'}
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        <div className="flex items-center justify-center gap-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                            <UtensilsCrossed className="h-3 w-3" />
                            <span>{filtered.length} {filtered.length === 1 ? 'item' : 'itens'} no cardápio</span>
                        </div>
                    </div>

                    {filtered.length === 0 ? (
                        <div className="rounded-2xl bg-card py-16 text-center">
                            <p className="text-[10px] font-black uppercase tracking-[0.06em] text-zinc-500">Nenhum item encontrado</p>
                        </div>
                    ) : (
                        <Accordion type="multiple" className="space-y-3">
                            {filtered.map(item => <MenuItemRow key={item.id} item={item} />)}
                        </Accordion>
                    )}
                </AccordionContent>
            </AccordionItem>
        </Accordion>
    );
}
