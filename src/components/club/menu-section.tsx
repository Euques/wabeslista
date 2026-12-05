'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { doc } from 'firebase/firestore';
import { BookOpen, Search, Tag, Wine, X } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { SectionCountBadge, SectionHeading } from '@/components/club/section-heading';
import { ManagedImage } from '@/components/managed-image';
import { useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { cn } from '@/lib/utils';
import { getClubPagePath } from '@/lib/guest-list';
import { filterMenu, firstItemsPerCategory, formatPrice, menuCategories, priceParts, visibleMenuItems } from '@/lib/menu';
import type { MenuItem, NightclubProfile } from '@/types';
import { useClubSection, useSingleOpenItems } from './club-sections';

/** Itens visíveis do cardápio, em tempo real (começa com os dados do servidor). */
export function useLiveMenu(clubProfile: NightclubProfile) {
    const firestore = useFirestore();
    const profileRef = useMemoFirebase(
        () => (firestore && clubProfile.id ? doc(firestore, 'nightclubProfiles', clubProfile.id) : null),
        [firestore, clubProfile.id],
    );
    const { data: liveProfile } = useDoc<NightclubProfile>(profileRef);
    return useMemo(() => visibleMenuItems(liveProfile ? liveProfile.menu : clubProfile.menu), [liveProfile, clubProfile.menu]);
}

/** Busca + categorias (rolagem horizontal) + contagem. Usado no accordion e na página do cardápio. */
export function MenuFilters({ search, onSearch, categories, category, onCategory, count, className }: {
    search: string;
    onSearch: (v: string) => void;
    categories: string[];
    category: string | null;
    onCategory: (c: string | null) => void;
    count: number;
    className?: string;
}) {
    return (
        <div className={cn('space-y-4', className)}>
            <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                    type="search"
                    value={search}
                    onChange={(e) => onSearch(e.target.value)}
                    placeholder="Buscar no cardápio"
                    className="h-12 w-full rounded-full bg-card pl-11 pr-11 text-sm text-white placeholder:text-zinc-500 outline-none focus:ring-1 focus:ring-zinc-600 [&::-webkit-search-cancel-button]:hidden"
                />
                {search && (
                    <button
                        type="button"
                        onClick={() => onSearch('')}
                        className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-zinc-400 hover:text-white"
                        aria-label="Limpar busca"
                    >
                        <X className="h-4 w-4" />
                    </button>
                )}
            </div>

            {categories.length > 1 && (
                <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {[null, ...categories].map(c => {
                        const active = c === null ? category === null : category?.toLowerCase() === c.toLowerCase();
                        const Icon = c === null ? Wine : Tag;
                        return (
                            <button
                                key={c ?? 'todos'}
                                type="button"
                                onClick={() => onCategory(c)}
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
                <Wine className="h-3 w-3" />
                <span>{count} {count === 1 ? 'item' : 'itens'} no cardápio</span>
            </div>
        </div>
    );
}

/**
 * Título de categoria entre os itens, como nos cardápios tradicionais:
 * nome, linha pontilhada até o fim e a quantidade em destaque no final.
 */
export function MenuCategoryTitle({ name, count }: { name: string; count: number }) {
    return (
        // items-baseline: o pontilhado (sem texto) apoia a borda de baixo na base das letras
        <div className="flex items-baseline gap-3 px-1 pt-1 text-[13px] font-black uppercase leading-none text-white">
            <h3 className="shrink-0 tracking-[0.08em]">{name}</h3>
            <div className="flex-1 border-b-[3px] border-dotted border-zinc-600" />
            <span className="shrink-0">{count}</span>
        </div>
    );
}

/** Preço com só os reais em negrito: "R$" e os centavos finos. */
export function PriceText({ price, className }: { price?: number | null; className?: string }) {
    const parts = priceParts(price);
    if (!parts) return null;
    return (
        <span className={cn('leading-none text-white', className)} aria-label={formatPrice(price)}>
            <span className="mr-1 font-light">{parts.currency}</span>
            <span className="font-black">{parts.integer}</span>
            <span className="font-light">{parts.decimal}</span>
        </span>
    );
}

/** Linha simples de cardápio tradicional: nome, pontilhado até o preço e o preço no final. */
function MenuPriceLine({ item }: { item: MenuItem }) {
    return (
        <li className="flex items-baseline gap-2 px-1 leading-none">
            <span className="min-w-0 truncate text-[13px] font-bold uppercase text-white">{item.name}</span>
            <span className="min-w-4 flex-1 border-b-2 border-dotted border-zinc-700" />
            <PriceText price={item.price} className="shrink-0 text-[15px]" />
        </li>
    );
}

/** Linha do item: miniatura, nome e preço (abre para foto grande e descrição). */
function MenuItemRow({ item }: { item: MenuItem }) {
    const price = formatPrice(item.price);
    return (
        <AccordionItem value={item.id} id={`item-${item.id}`} className="scroll-mt-4 border-none bg-card rounded-2xl overflow-hidden">
            <AccordionTrigger className="p-3 hover:no-underline group">
                <div className="flex min-w-0 flex-1 items-center gap-4 text-left">
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-zinc-800 transition-all duration-300 ease-in-out group-data-[state=open]:mr-[-16px] group-data-[state=open]:h-0 group-data-[state=open]:w-0 group-data-[state=open]:opacity-0">
                        {item.photoUrl ? (
                            <ManagedImage src={item.photoUrl} alt={item.name} fill className="object-cover" />
                        ) : (
                            <div className="flex h-full w-full items-center justify-center">
                                <Wine className="h-6 w-6 text-zinc-500" />
                            </div>
                        )}
                    </div>
                    <div className="min-w-0 flex-1">
                        <h3 className="truncate text-[15px] font-bold uppercase leading-tight text-white">{item.name}</h3>
                        {/* Descrição discreta, em uma linha (mesma cor do subtítulo dos accordions) */}
                        {item.description && <p className="mt-0.5 truncate text-xs font-normal text-muted-foreground">{item.description}</p>}
                        {/* Preço em destaque: só os reais em negrito ("R$" e os centavos finos) */}
                        {price && <p className="mt-1.5"><PriceText price={item.price} className="text-lg" /></p>}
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
                            <PriceText price={item.price} className="text-2xl" />
                        </div>
                    )}
                </div>
            </AccordionContent>
        </AccordionItem>
    );
}

/**
 * Accordion "Cardápio" da página do clube: busca, categorias e os primeiros itens.
 * Mostra até MENU_ITEMS_PER_CATEGORY itens de cada categoria; se sobrar algum, o botão "Ver cardápio completo" leva à página do cardápio.
 */
export function MenuSection({ clubProfile }: { clubProfile: NightclubProfile }) {
    const items = useLiveMenu(clubProfile);
    const categories = useMemo(() => menuCategories(items), [items]);

    const [search, setSearch] = useState('');
    const [category, setCategory] = useState<string | null>(null);
    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);

    const filtered = useMemo(() => filterMenu(items, search, category), [items, search, category]);
    // Na busca ou com uma categoria escolhida mostra tudo; senão, os primeiros de cada categoria (o resto fica na página do cardápio)
    const showAllAsCards = !!(search.trim() || category);
    const shown = showAllAsCards ? filtered : firstItemsPerCategory(filtered);
    const hasFullPage = firstItemsPerCategory(items).length < items.length;

    // Um accordion aberto por vez na página do clube
    const section = useClubSection('cardapio');
    // Um produto aberto por vez
    const itemsAccordion = useSingleOpenItems('item-');

    if (items.length === 0) return null;

    return (
        <Accordion ref={section.ref} {...section.accordionProps} className="w-full scroll-mt-4">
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
                        <SectionHeading icon={Wine} title="Cardápio" hint="Bebidas, porções e mais." />
                        {/* Quantidade de itens: só com o accordion fechado */}
                        <SectionCountBadge count={items.length} />
                    </div>
                </AccordionTrigger>

                <AccordionContent className="space-y-6 px-4 pb-6">
                    <MenuFilters
                        className="pt-2"
                        search={search}
                        onSearch={setSearch}
                        categories={categories}
                        category={category}
                        onCategory={setCategory}
                        count={filtered.length}
                    />

                    {filtered.length === 0 ? (
                        <div className="rounded-2xl bg-card py-16 text-center">
                            <p className="text-[10px] font-black uppercase tracking-[0.06em] text-zinc-500">Nenhum item encontrado</p>
                        </div>
                    ) : (
                        <Accordion {...itemsAccordion} className="space-y-6">
                            {/* Itens separados por categoria, na ordem do cardápio */}
                            {menuCategories(shown).map(c => {
                                const groupItems = shown.filter(i => i.category.toLowerCase() === c.toLowerCase());
                                const all = filtered.filter(i => i.category.toLowerCase() === c.toLowerCase());
                                // Em "Todos" (sem busca), o resto da categoria vem em lista simples: nome ..... preço
                                const rest = showAllAsCards ? [] : all.slice(groupItems.length);
                                return (
                                    <section key={c} className="space-y-3">
                                        <MenuCategoryTitle name={c} count={all.length} />
                                        {groupItems.map(item => <MenuItemRow key={item.id} item={item} />)}
                                        {rest.length > 0 && (
                                            <ul className="space-y-4 pt-2">
                                                {rest.map(item => <MenuPriceLine key={item.id} item={item} />)}
                                            </ul>
                                        )}
                                    </section>
                                );
                            })}
                        </Accordion>
                    )}

                    {hasFullPage && (
                        <Link
                            href={getClubPagePath(clubProfile.slug, '/cardapio', hostname)}
                            className="flex h-14 w-full items-center justify-center gap-3 rounded-full border border-zinc-700 text-[12px] font-bold uppercase tracking-[0.08em] text-white transition-colors hover:bg-zinc-900"
                        >
                            <BookOpen className="h-4 w-4" strokeWidth={1.75} />
                            Ver cardápio completo ({items.length})
                        </Link>
                    )}
                </AccordionContent>
            </AccordionItem>
        </Accordion>
    );
}
