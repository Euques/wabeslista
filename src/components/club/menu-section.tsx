'use client';

import { memo, useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { doc } from 'firebase/firestore';
import { ArrowUp, BookOpen, Check, ChevronDown, Image as ImageIcon, List, Search, Star, Tag, Type, Wine, X } from 'lucide-react';
import { ProductOptions, ProductOptionsCount } from '@/components/club/product-options';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { SectionCountBadge, SectionHeading } from '@/components/club/section-heading';
import { ManagedImage } from '@/components/managed-image';
import { useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { cn } from '@/lib/utils';
import { availableOptions, categoryLabel, FEATURED_CATEGORY, featuredItems, filterMenu, formatPrice, menuCategories, menuFilterCategories, priceParts, visibleMenuItems } from '@/lib/menu';
import type { MenuItem, NightclubProfile, Promotion } from '@/types';
import { promotionDayLabel, promotionsForMenu, type ResolvedPromotion } from '@/lib/promotions';
import { PROMO_OTHER_DAYS_VALUE, PromoDayBadge, PromoOtherDays, PromoPrice, PromoSchedule, useClubPromotions, useNow } from './promotions';
import { useClubSection, useSingleOpenItems } from './club-sections';
import { MenuEditProvider, QuickEditButton, useCanEditClub, useMenuCanEdit } from './menu-quick-edit';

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

/**
 * Leva o elemento para o topo da tela (16px de folga): sobra espaço para o teclado
 * do celular e para os produtos que vão aparecendo. Espera o teclado abrir antes de rolar.
 */
function scrollToTop(el: HTMLElement | null) {
    window.setTimeout(() => {
        if (!el) return;
        const top = el.getBoundingClientRect().top + window.scrollY - 16;
        window.scrollTo({ top, behavior: 'smooth' });
    }, 250);
}

/** Busca + categorias (rolagem horizontal) + contagem. Usado no accordion e na página do cardápio. */
export function MenuFilters({ search, onSearch, categories, category, onCategory, count, className, showCount = true, searchRef, onSearchFocus, categoriesDesktopOnly = false, showCategoryButtons = true }: {
    search: string;
    onSearch: (v: string) => void;
    categories: string[];
    category: string | null;
    onCategory: (c: string | null) => void;
    count: number;
    className?: string;
    /** false: a contagem aparece em outro lugar (no accordion, junto dos botões Fotos/Tradicional) */
    showCount?: boolean;
    searchRef?: Ref<HTMLInputElement>;
    /** Ao tocar na busca. Sem isso, o próprio campo vai para o topo da tela. */
    onSearchFocus?: (field: HTMLInputElement) => void;
    /** true: no celular as categorias ficam no menu suspenso (junto dos botões Fotos/Tradicional) */
    categoriesDesktopOnly?: boolean;
    /** false: sem os botões de categoria (o admin usa o menu suspenso) */
    showCategoryButtons?: boolean;
}) {
    // Digitar uma nova busca ou limpar no X volta para "Todas": a busca é sempre no cardápio inteiro,
    // para a pessoa não procurar só dentro de uma categoria sem perceber.
    // (Escolher a categoria depois de buscar continua filtrando os resultados.)
    const changeSearch = (value: string) => {
        onSearch(value);
        if (category) onCategory(null);
    };

    return (
        <div className={cn('space-y-4', className)}>
            <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white" />
                <input
                    type="search"
                    value={search}
                    onChange={(e) => changeSearch(e.target.value)}
                    ref={searchRef}
                    onFocus={(e) => (onSearchFocus ? onSearchFocus(e.currentTarget) : scrollToTop(e.currentTarget))}
                    // Toque direto no campo: foca sem a rolagem automática do navegador (igual ao botão
                    // "Buscar" flutuante). Sem isso, o celular empurra o campo para cima quando o teclado
                    // abre e a nossa rolagem leva a busca para fora da tela.
                    onTouchEnd={(e) => {
                        const field = e.currentTarget;
                        if (document.activeElement === field) return;
                        e.preventDefault();
                        field.focus({ preventScroll: true });
                    }}
                    placeholder="Buscar no cardápio"
                    className="h-12 w-full rounded-full border border-zinc-600 bg-card pl-11 pr-11 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-zinc-400 [&::-webkit-search-cancel-button]:hidden"
                />
                {search && (
                    <button
                        type="button"
                        onClick={() => changeSearch('')}
                        className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white text-black transition-colors hover:bg-zinc-200"
                        aria-label="Limpar busca"
                    >
                        <X className="h-4 w-4" strokeWidth={2.5} />
                    </button>
                )}
            </div>

            {showCategoryButtons && categories.length > 1 && (
                <div className={cn('-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden', categoriesDesktopOnly && 'hidden sm:flex')}>
                    {[null, ...categories].map(c => {
                        const active = c === null ? category === null : category?.toLowerCase() === c.toLowerCase();
                        const Icon = c === null ? Wine : c === FEATURED_CATEGORY ? Star : Tag;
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
                                {c === null ? 'Todos' : categoryLabel(c)}
                            </button>
                        );
                    })}
                </div>
            )}

            {showCount && (
                <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-white">
                    <Wine className="h-4 w-4" />
                    <span>{count} {count === 1 ? 'item' : 'itens'} no cardápio</span>
                </div>
            )}
        </div>
    );
}

/**
 * Título de categoria entre os itens, como nos cardápios tradicionais:
 * nome e a quantidade em destaque na outra ponta.
 */
export function MenuCategoryTitle({ name, count, className }: { name: string; count: number; className?: string }) {
    return (
        <div className={cn('flex items-baseline justify-between gap-3 px-1 pt-1 text-[13px] font-black uppercase leading-none text-white', className)}>
            <h3 className="min-w-0 truncate tracking-[0.08em]">{name}</h3>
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

/**
 * Linha simples de cardápio tradicional: nome, pontilhado até o preço e o preço no final.
 * Preço numa coluna fixa, com os "R$" alinhados entre si.
 */
function MenuPriceLine({ item, promo, dayLabel }: { item: MenuItem; promo?: Promotion; dayLabel?: string | null }) {
    const parts = priceParts(promo ? promo.price : item.price);
    return (
        <li className="space-y-1.5">
            <div className="flex items-baseline gap-2 leading-none">
                <span className="min-w-0 truncate text-[13px] font-bold uppercase text-white">{item.name}</span>
                <span className="min-w-4 flex-1 border-b-2 border-dotted border-zinc-500" />
                {parts && (
                    <span className="flex w-[5.25rem] shrink-0 items-baseline justify-between text-[15px] tabular-nums text-white" aria-label={formatPrice(promo ? promo.price : item.price)}>
                        <span className="font-light">{parts.currency}</span>
                        <span>
                            <span className="font-black">{parts.integer}</span>
                            <span className="font-light">{parts.decimal}</span>
                        </span>
                    </span>
                )}
            </div>
            {/* Opções do produto, separadas por barra */}
            {availableOptions(item).length ? <p className="text-xs text-zinc-400">{availableOptions(item).join(' / ')}</p> : null}
            {/* Promoção: dias e horários, e o preço normal riscado */}
            {promo && (
                <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-baseline gap-2"><PromoDayBadge label={dayLabel} /><PromoSchedule promo={promo} /></span>
                    {item.price != null && item.price !== promo.price && <s className="shrink-0 text-xs font-semibold text-zinc-500">{formatPrice(item.price)}</s>}
                </div>
            )}
        </li>
    );
}

/** Linha do item: miniatura, nome e preço (abre para foto grande e descrição). Com `promo`: preço da promoção e horários. */
function MenuItemRow({ item, valuePrefix = '', promo, dayLabel }: { item: MenuItem; valuePrefix?: string; promo?: Promotion; dayLabel?: string | null }) {
    const price = formatPrice(item.price);
    return (
        <AccordionItem value={`${valuePrefix}${item.id}`} id={`item-${valuePrefix}${item.id}`} className="scroll-mt-4 border-none bg-card rounded-2xl overflow-hidden">
            <AccordionTrigger className="p-3 hover:no-underline group">
                <div className="flex min-w-0 flex-1 items-center gap-4 text-left">
                    {/* Promoção: "Agora" / "Hoje" / "Amanhã" em vermelho acima da foto */}
                    <div className="flex shrink-0 flex-col items-center gap-1.5 transition-all duration-300 ease-in-out group-data-[state=open]:mr-[-16px]">
                    <PromoDayBadge label={dayLabel} className="group-data-[state=open]:hidden" />
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-zinc-800 transition-all duration-300 ease-in-out group-data-[state=open]:h-0 group-data-[state=open]:w-0 group-data-[state=open]:opacity-0">
                        {item.photoUrl ? (
                            <ManagedImage src={item.photoUrl} alt={item.name} fill className="object-cover" />
                        ) : (
                            <div className="flex h-full w-full items-center justify-center">
                                <Wine className="h-6 w-6 text-zinc-500" />
                            </div>
                        )}
                    </div>
                    </div>
                    <div className="min-w-0 flex-1">
                        <h3 className="truncate text-[15px] font-bold uppercase leading-tight text-white">{item.name}</h3>
                        {/* Descrição discreta, em uma linha (mesma cor do subtítulo dos accordions) */}
                        {item.description && <p className="mt-0.5 truncate text-xs font-normal text-muted-foreground">{item.description}</p>}
                        {/* Opções (ex.: sabores): só a quantidade no card fechado */}
                        <ProductOptionsCount options={availableOptions(item)} className="mt-1" />
                        {/* Preço em destaque: só os reais em negrito ("R$" e os centavos finos) */}
                        {promo ? (
                            <>
                                <p className="mt-1.5"><PromoPrice promo={promo} originalPrice={item.price} className="text-lg" /></p>
                                <PromoSchedule promo={promo} className="mt-1" />
                            </>
                        ) : price && <p className="mt-1.5"><PriceText price={item.price} className="text-lg" /></p>}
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
                    <ProductOptions options={availableOptions(item)} />
                    {/* Dono, gerente e super admin: "Editar" no lugar da palavra "Valor" */}
                    <EditablePriceRow item={item} promo={promo} hasPrice={!!price} />
                </div>
            </AccordionContent>
        </AccordionItem>
    );
}

/** Tablet e computador: card em coluna (foto quadrada, nome e preço); abre o produto numa janela. */
function MenuGridTile({ item, promo, dayLabel, onOpen }: { item: MenuItem; promo?: Promotion; dayLabel?: string | null; onOpen: () => void }) {
    return (
        <button type="button" onClick={onOpen} className="group flex flex-col overflow-hidden rounded-2xl bg-card text-left transition-colors hover:bg-zinc-800">
            <div className="relative aspect-square w-full overflow-hidden bg-zinc-800">
                <PromoDayBadge label={dayLabel} className="absolute left-2 top-2 z-10 rounded-full bg-red-600 px-2 py-1 text-white shadow-sm shadow-black/40" />
                {item.photoUrl ? (
                    <ManagedImage src={item.photoUrl} alt={item.name} fill className="object-cover transition-transform duration-500 group-hover:scale-105" />
                ) : (
                    <div className="flex h-full w-full items-center justify-center">
                        <Wine className="h-8 w-8 text-zinc-600" />
                    </div>
                )}
            </div>
            <div className="flex flex-1 flex-col gap-1 p-3">
                <h3 className="line-clamp-2 text-[14px] font-bold uppercase leading-tight text-white">{item.name}</h3>
                {item.description && <p className="truncate text-xs font-normal text-muted-foreground">{item.description}</p>}
                <ProductOptionsCount options={availableOptions(item)} />
                <div className="mt-auto pt-1.5">
                    {promo ? (
                        <>
                            <PromoPrice promo={promo} originalPrice={item.price} className="text-lg" />
                            <PromoSchedule promo={promo} className="mt-1" />
                        </>
                    ) : <PriceText price={item.price} className="text-lg" />}
                </div>
            </div>
        </button>
    );
}

/** Janela do produto aberto pela grade (tablet e computador): foto grande, descrição, opções e valor. */
function MenuItemDialog({ item, promo, onClose }: { item: MenuItem | null; promo?: Promotion; onClose: () => void }) {
    return (
        <Dialog open={!!item} onOpenChange={open => { if (!open) onClose(); }}>
            <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto rounded-[2rem] border-none bg-card p-0">
                {item && (
                    <div>
                        {item.photoUrl && (
                            <div className="relative aspect-square w-full bg-zinc-800">
                                <ManagedImage src={item.photoUrl} alt={item.name} fill className="object-cover" />
                            </div>
                        )}
                        <div className="space-y-4 p-6">
                            <DialogTitle className="text-2xl font-black uppercase leading-tight tracking-tight text-white">{item.name}</DialogTitle>
                            {item.description && <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-300">{item.description}</p>}
                            <ProductOptions options={availableOptions(item)} />
                            <EditablePriceRow item={item} promo={promo} hasPrice={!!formatPrice(item.price)} />
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}

function EditablePriceRow({ item, promo, hasPrice }: { item: MenuItem; promo?: Promotion; hasPrice: boolean }) {
    const canEdit = useMenuCanEdit();
    const edit = <QuickEditButton item={item} />;
    const label = (text: string) => <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">{text}</span>;
    if (promo) {
        return (
            <div className="flex items-center justify-between gap-3">
                {canEdit ? edit : label('Promoção')}
                <PromoPrice promo={promo} originalPrice={item.price} className="text-2xl" />
            </div>
        );
    }
    if (!hasPrice && !canEdit) return null;
    return (
        <div className="flex items-center justify-between">
            {canEdit ? edit : label('Valor')}
            {hasPrice && <PriceText price={item.price} className="text-2xl" />}
        </div>
    );
}

/** Menu suspenso de categorias (botão cinza com o ícone de cardápio). Usado no accordion (celular) e no admin. */
export function MenuCategoryDropdown({ categories, category, onCategory, className }: {
    categories: string[];
    category: string | null;
    onCategory: (c: string | null) => void;
    className?: string;
}) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    className={cn(
                        'flex h-10 min-w-0 flex-1 items-center justify-between gap-2 rounded-full px-4 text-[11px] font-bold uppercase tracking-[0.08em] transition-colors',
                        'bg-zinc-800 text-white', className,
                    )}
                >
                    <span className="flex min-w-0 items-center gap-2">
                        <BookOpen className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                        <span className="truncate">{category ? categoryLabel(category) : 'Categorias'}</span>
                    </span>
                    <ChevronDown className="h-4 w-4 shrink-0" />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" sideOffset={6} className="w-[var(--radix-dropdown-menu-trigger-width)] min-w-0 space-y-1 rounded-2xl border-zinc-700 bg-zinc-900 p-2 text-white shadow-xl shadow-black/60">
                {[null, ...categories].map(c => {
                    const active = c === null ? category === null : category?.toLowerCase() === c.toLowerCase();
                    return (
                        <DropdownMenuItem
                            key={c ?? 'todos'}
                            onSelect={() => onCategory(c)}
                            className="flex items-center justify-between gap-3 min-h-12 rounded-xl px-4 py-3 text-[13px] font-bold uppercase tracking-[0.06em] focus:bg-zinc-800 focus:text-white"
                        >
                            <span className="flex min-w-0 items-center gap-2">{c === FEATURED_CATEGORY && <Star className="h-4 w-4 shrink-0" strokeWidth={1.75} />}<span className="truncate">{c === null ? 'Todas' : categoryLabel(c)}</span></span>
                            {active && <Check className="h-4 w-4" />}
                        </DropdownMenuItem>
                    );
                })}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

type MenuView = 'fotos' | 'tradicional';

/**
 * Botões para alternar entre os cards com foto e a lista tradicional (nome ..... preço).
 * No celular, uma linha só: quantidade numa bolinha, Fotos (ícone), Tradicional ("T") e o botão de categorias,
 * que abre a lista embaixo como um accordion (de ponta a ponta, antes do cardápio).
 */
function MenuViewToggle({ view, onChange, count, highlightCount = false, categories, category, onCategory, onJump, counts, catsOpen, setCatsOpen }: {
    /** Busca em andamento: o número de resultados fica em evidência (fundo branco) */
    highlightCount?: boolean;
    view: MenuView;
    onChange: (v: MenuView) => void;
    count: number;
    categories: string[];
    category: string | null;
    onCategory: (c: string | null) => void;
    /** Celular: em vez de filtrar, rola até a categoria */
    onJump?: (c: string) => void;
    /** Quantidade de produtos de cada categoria (chave em minúsculas) */
    counts?: Record<string, number>;
    /** Lista de categorias aberta (o cardápio fecha ao usar a busca) */
    catsOpen: boolean;
    setCatsOpen: (open: boolean | ((o: boolean) => boolean)) => void;
}) {
    const options: { value: MenuView; label: string; icon: typeof ImageIcon; mobileIcon: typeof ImageIcon }[] = [
        { value: 'fotos', label: 'Fotos', icon: ImageIcon, mobileIcon: ImageIcon },
        { value: 'tradicional', label: 'Tradicional', icon: List, mobileIcon: Type },
    ];
    // Celular: as categorias abrem como accordion, de ponta a ponta, entre a linha e o cardápio
    // Última categoria para onde rolou (fica marcada na lista)
    const [jumped, setJumped] = useState<string | null>(null);
    return (
        <>
        {/* Celular */}
        <div className="sm:hidden">
        {/* Sem card de fundo: os elementos soltos, com cinza para destacar */}
        <div className="flex items-center gap-2">
            <span
                className={cn('flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-black transition-colors', highlightCount ? 'bg-white text-black' : 'bg-zinc-800 text-white')}
                aria-label={`${count} ${count === 1 ? 'item' : 'itens'}`}
                aria-live={highlightCount ? 'polite' : undefined}
            >
                <Wine className="h-4 w-4" strokeWidth={2} />
                {count}
            </span>
            {options.map(({ value, label, mobileIcon: Icon }) => (
                <button
                    key={value}
                    type="button"
                    onClick={() => onChange(value)}
                    aria-pressed={view === value}
                    aria-label={label}
                    className={cn(
                        'flex h-10 w-9 shrink-0 items-center justify-center transition-colors',
                        // Sem bolinha: o ícone escolhido fica branco, o outro cinza
                        view === value ? 'text-white' : 'text-zinc-500 hover:text-zinc-300',
                    )}
                >
                    <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
                </button>
            ))}
            {categories.length > 1 && (
                <button
                    type="button"
                    onClick={() => setCatsOpen(o => !o)}
                    aria-expanded={catsOpen}
                    className={cn(
                        'flex h-10 min-w-0 flex-1 items-center justify-between gap-2 rounded-full px-4 text-[11px] font-bold uppercase tracking-[0.08em] transition-colors',
                        // Branco enquanto as categorias estão abertas
                        catsOpen ? 'bg-white text-black' : 'bg-zinc-800 text-white',
                    )}
                >
                    <span className="flex min-w-0 items-center gap-2">
                        <BookOpen className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                        <span className="truncate">{category ? categoryLabel(category) : 'Categorias'}</span>
                    </span>
                    <ChevronDown className={cn('h-4 w-4 shrink-0 transition-transform duration-200', catsOpen && 'rotate-180')} />
                </button>
            )}
        </div>
        {/* Categorias abertas: lista de ponta a ponta (anima a altura, como os accordions) */}
        {categories.length > 1 && (
            <div className={cn('grid transition-[grid-template-rows] duration-300 ease-in-out', catsOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                <div className="overflow-hidden">
                    <ul className="mt-3 divide-y divide-white/10 rounded-2xl bg-card px-2" aria-hidden={!catsOpen}>
                        {(onJump ? categories : [null, ...categories]).map(c => {
                            const active = onJump ? jumped === c : (c === null ? category === null : category?.toLowerCase() === c.toLowerCase());
                            return (
                                <li key={c ?? 'todos'}>
                                    <button
                                        type="button"
                                        tabIndex={catsOpen ? 0 : -1}
                                        // Celular: rola até a categoria e a lista continua aberta (fecha só no botão Categorias)
                                        onClick={() => { if (onJump && c) { setJumped(c); onJump(c); } else { setCatsOpen(false); onCategory(c); } }}
                                        className={cn('flex min-h-12 w-full items-center justify-between gap-3 px-3 py-3 text-left text-[13px] font-bold uppercase tracking-[0.06em]', active ? 'text-white' : 'text-zinc-300')}
                                    >
                                        <span className="flex min-w-0 items-center gap-2">{c === FEATURED_CATEGORY && <Star className="h-4 w-4 shrink-0" strokeWidth={1.75} />}<span className="truncate">{c === null ? 'Todas' : categoryLabel(c)}</span></span>
                                        {/* Na outra ponta: a quantidade de produtos (e o ✓ da última escolhida) */}
                                        <span className="flex shrink-0 items-center gap-2">
                                            {active && <Check className="h-4 w-4" />}
                                            {c !== null && counts?.[c.toLowerCase()] != null && <span className="tabular-nums">{counts[c.toLowerCase()]}</span>}
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            </div>
        )}
        </div>

        {/* Computador: quantidade e os botões na mesma linha, num card cinza (categorias em botões acima) */}
        <div className="hidden items-center gap-1 rounded-full bg-card p-1.5 sm:flex">
            <span className="flex min-w-0 flex-1 items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-white">
                <Wine className="h-4 w-4 shrink-0" />
                <span className="truncate">{count} {count === 1 ? 'item' : 'itens'}</span>
            </span>
            {options.map(({ value, label, icon: Icon }) => (
                <button
                    key={value}
                    type="button"
                    onClick={() => onChange(value)}
                    aria-pressed={view === value}
                    className={cn(
                        'flex h-10 shrink-0 items-center justify-center gap-2 rounded-full px-3.5 text-[11px] font-bold uppercase tracking-[0.08em] transition-colors',
                        view === value ? 'bg-white text-black' : 'text-white hover:bg-zinc-800',
                    )}
                >
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                    {label}
                </button>
            ))}
        </div>
        </>
    );
}

/**
 * Accordion "Cardápio" da página do clube: busca, categorias, botões Fotos/Tradicional e todos os itens.
 * O botão "Ver cardápio completo" leva à página do cardápio.
 */
/**
 * Lista do cardápio (promoções e categorias). Memorizada: abrir e fechar o cardápio (e os outros
 * accordions da página) não refaz os centenas de produtos, só quando a lista ou o produto aberto mudam.
 */
type MenuGroup = { key: string; name: string; valuePrefix: string; items: MenuItem[] };
/**
 * Título da categoria preso no topo enquanto se rola pela categoria; a próxima empurra e assume.
 * Faixa preta de ponta a ponta (-mx-4/px-5) e -my-3/py-3 para não mudar o espaçamento.
 */
const STICKY_TITLE = 'sticky top-0 z-10 -mx-4 -my-3 bg-black px-5 py-3';
const MenuItemsList = memo(function MenuItemsList({ value, onValueChange, showPromotions, promoSplit, view, now, groups }: {
    value: string;
    onValueChange: (v: string) => void;
    showPromotions: boolean;
    promoSplit: { all: ResolvedPromotion[]; today: ResolvedPromotion[]; others: ResolvedPromotion[] };
    view: MenuView;
    now: Date | null;
    groups: MenuGroup[];
}) {
    // Tablet e computador: produto aberto pela grade (ids, para mostrar sempre a versão mais nova)
    const [opened, setOpened] = useState<{ itemId: string; promoId?: string } | null>(null);
    const openedPromo = opened?.promoId ? promoSplit.all.find(p => p.promo.id === opened.promoId) : undefined;
    const openedItem = opened ? (openedPromo?.item ?? groups.flatMap(g => g.items).find(i => i.id === opened.itemId) ?? null) : null;
    return (
        <>
        <Accordion type="single" collapsible value={value} onValueChange={onValueChange} className="space-y-6">
            {/* Promoções no topo, acima dos destaques: preço da promoção, dias e horários */}
            {showPromotions && (
                <section className="space-y-3">
                    {view === 'fotos' ? (
                        <>
                            <MenuCategoryTitle name="Promoções" count={promoSplit.all.length} className={cn('text-lg', STICKY_TITLE)} />
                            {/* Celular: lista que abre; tablet e computador: cards em 4 colunas */}
                            <div className="space-y-3 md:hidden">
                                {promoSplit.today.map(({ promo, item }) => (
                                    <MenuItemRow key={promo.id} item={item} valuePrefix={`promo-${promo.id}-`} promo={promo} dayLabel={now && promotionDayLabel(promo, now)} />
                                ))}
                            </div>
                            {promoSplit.today.length > 0 && (
                                <div className="hidden grid-cols-4 gap-3 md:grid">
                                    {promoSplit.today.map(({ promo, item }) => (
                                        <MenuGridTile key={promo.id} item={item} promo={promo} dayLabel={now && promotionDayLabel(promo, now)} onOpen={() => setOpened({ itemId: item.id, promoId: promo.id })} />
                                    ))}
                                </div>
                            )}
                            <PromoOtherDays promotions={promoSplit.others} now={now} />
                        </>
                    ) : (
                        <>
                            <div className={cn('flex items-baseline justify-between gap-3', STICKY_TITLE)}>
                                <h3 className="truncate text-lg font-black uppercase leading-none tracking-[0.04em] text-white">Promoções</h3>
                                <span className="shrink-0 text-lg font-black leading-none text-white">{promoSplit.all.length}</span>
                            </div>
                            {promoSplit.today.length > 0 && (
                                <ul className="space-y-4 rounded-2xl bg-card p-4">
                                    {promoSplit.today.map(({ promo, item }) => (
                                        <MenuPriceLine key={promo.id} item={item} promo={promo} dayLabel={now && promotionDayLabel(promo, now)} />
                                    ))}
                                </ul>
                            )}
                            <PromoOtherDays promotions={promoSplit.others} now={now}>
                                {/* Tradicional: só texto, separado por uma barra */}
                                {list => (
                                    <ul className="divide-y divide-white/10 border-t border-white/10 px-4 [&>li]:py-4">
                                        {list.map(({ promo, item }) => (
                                            <MenuPriceLine key={promo.id} item={item} promo={promo} dayLabel={now && promotionDayLabel(promo, now)} />
                                        ))}
                                    </ul>
                                )}
                            </PromoOtherDays>
                        </>
                    )}
                </section>
            )}
            {/* Itens separados por categoria, na ordem do cardápio */}
            {groups.map(({ key, name: c, valuePrefix, items: groupItems }) => {
                return (
                    <section key={key} data-menu-cat={key.toLowerCase()} className="space-y-3">
                        {view === 'fotos' ? (
                            <>
                                {/* Mesmo tamanho do título das categorias no Tradicional */}
                                <MenuCategoryTitle name={c} count={groupItems.length} className={cn('text-lg', STICKY_TITLE)} />
                                {/* Celular: lista que abre; tablet e computador: cards em 4 colunas */}
                                <div className="space-y-3 md:hidden">
                                    {groupItems.map(item => <MenuItemRow key={item.id} item={item} valuePrefix={valuePrefix} />)}
                                </div>
                                <div className="hidden grid-cols-4 gap-3 md:grid">
                                    {groupItems.map(item => <MenuGridTile key={item.id} item={item} onOpen={() => setOpened({ itemId: item.id })} />)}
                                </div>
                            </>
                        ) : (
                            <>
                                {/* Tradicional: título maior, sem pontilhado, e os produtos dentro de um card */}
                                <div className={cn('flex items-baseline justify-between gap-3', STICKY_TITLE)}>
                                    <h3 className="truncate text-lg font-black uppercase leading-none tracking-[0.04em] text-white">{c}</h3>
                                    <span className="shrink-0 text-lg font-black leading-none text-white">{groupItems.length}</span>
                                </div>
                                <ul className="space-y-4 rounded-2xl bg-card p-4">
                                    {groupItems.map(item => <MenuPriceLine key={item.id} item={item} />)}
                                </ul>
                            </>
                        )}
                    </section>
                );
            })}
        </Accordion>
        <MenuItemDialog item={openedItem} promo={openedPromo?.promo} onClose={() => setOpened(null)} />
        </>
    );
});

export function MenuSection({ clubProfile }: { clubProfile: NightclubProfile }) {
    const canEdit = useCanEditClub(clubProfile);
    const items = useLiveMenu(clubProfile);
    const edit = useMemo(() => (canEdit ? { clubId: clubProfile.id, items } : null), [canEdit, clubProfile.id, items]);
    return (
        <MenuEditProvider value={edit}>
            <MenuSectionContent clubProfile={clubProfile} />
        </MenuEditProvider>
    );
}

function MenuSectionContent({ clubProfile }: { clubProfile: NightclubProfile }) {
    const items = useLiveMenu(clubProfile);
    const categories = useMemo(() => menuFilterCategories(items), [items]);

    const [search, setSearch] = useState('');
    const [category, setCategory] = useState<string | null>(null);

    const filtered = useMemo(() => filterMenu(items, search, category), [items, search, category]);
    // Quantidade de produtos por categoria (lista de categorias do celular)
    const categoryCounts = useMemo(() => {
        const out: Record<string, number> = {};
        for (const i of items) out[i.category.toLowerCase()] = (out[i.category.toLowerCase()] || 0) + 1;
        out[FEATURED_CATEGORY.toLowerCase()] = featuredItems(items).length;
        return out;
    }, [items]);
    // Grupos na ordem do cardápio; "Destaques" no topo (só sem busca e sem categoria escolhida)
    const groups = useMemo(() => {
        // "Destaques" escolhido no menu: um grupo só, com os itens marcados
        if (category === FEATURED_CATEGORY) return [{ key: '__destaques', name: 'Destaques', valuePrefix: 'destaque-', items: filtered }];
        const byCategory = menuCategories(filtered).map(c => ({
            key: c, name: c, valuePrefix: '',
            items: filtered.filter(i => i.category.toLowerCase() === c.toLowerCase()),
        }));
        const featured = !search.trim() && !category ? featuredItems(filtered) : [];
        return featured.length ? [{ key: '__destaques', name: 'Destaques', valuePrefix: 'destaque-', items: featured }, ...byCategory] : byCategory;
    }, [filtered, search, category]);
    // Promoções acima dos destaques (e na busca, só as dos itens encontrados); "Agora" atualiza sozinho
    const promotions = useClubPromotions(clubProfile.id, clubProfile);
    const now = useNow();
    // As de hoje ficam à mostra; as dos outros dias, no "Promoções dos outros dias"
    const promoSplit = useMemo(() => promotionsForMenu(promotions, filtered, search, category, now), [promotions, filtered, search, category, now]);
    const showPromotions = promoSplit.all.length > 0;
    // Fotos: cards com miniatura | Tradicional: nome ..... preço
    const [view, setView] = useState<MenuView>('fotos');

    // Um accordion aberto por vez na página do clube
    // Cardápio é longo: ao abrir, sempre alinha o título no topo (mesmo sem outro accordion aberto)
    const section = useClubSection('cardapio', false, true);
    // Um produto aberto por vez
    const itemsAccordion = useSingleOpenItems('item-');

    // Busca: ao tocar, o accordion (com o título) vai para o topo da tela
    const searchRef = useRef<HTMLInputElement>(null);
    const isOpen = section.accordionProps.value === 'cardapio';
    const scrollSectionToTop = () => scrollToTop(section.ref.current);
    // Lista de categorias do celular: fecha quando a pessoa usa a busca
    const [catsOpen, setCatsOpen] = useState(false);
    // Cardápio fechado (botão de fechar ou o título): os accordions de dentro também fecham,
    // para ele reabrir do começo (sem produto, promoções dos outros dias ou categorias abertos).
    // Só depois que ele terminou de recolher: mexer nos itens durante a animação deixa o fechar pesado
    const resetItems = itemsAccordion.onValueChange;
    useEffect(() => {
        if (isOpen) return;
        const t = window.setTimeout(() => {
            resetItems('');
            setCatsOpen(false);
        }, 600);
        return () => window.clearTimeout(t);
    }, [isOpen, resetItems]);
    // Celular: escolher uma categoria rola até ela (o cardápio continua inteiro)
    const jumpToCategory = (c: string) => {
        setSearch('');
        setCategory(null);
        const key = (c === FEATURED_CATEGORY ? '__destaques' : c).toLowerCase();
        // Espera o cardápio voltar inteiro (sem busca nem filtro) antes de medir
        window.setTimeout(() => {
            const el = Array.from(section.ref.current?.querySelectorAll<HTMLElement>('[data-menu-cat]') || []).find(x => x.dataset.menuCat === key);
            if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 16, behavior: 'smooth' });
        }, 60);
    };
    // Botão de subir: vai direto ao título do cardápio
    // "Promoções dos outros dias" aberto: fecha ao subir e ao usar a busca
    const closeOtherDays = () => { if (itemsAccordion.value === PROMO_OTHER_DAYS_VALUE) itemsAccordion.onValueChange(''); };
    const scrollSectionToTopNow = () => {
        closeOtherDays();
        const el = section.ref.current;
        if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 16, behavior: 'smooth' });
    };
    // Botão de fechar: fecha o cardápio e deixa o card dele à vista
    // Botão de fechar: sobe suave até o título do cardápio (igual ao botão de subir) e só
    // depois recolhe o accordion, para parecer que o cardápio foi "enrolado" para cima
    const closingRef = useRef(false);
    const closeMenu = () => {
        const el = section.ref.current;
        if (!el || closingRef.current) return;
        closingRef.current = true;
        // Topo do cardápio, medido de novo a cada quadro (a página pode mudar enquanto rola).
        // Sem passar do fim que a página terá depois de fechar: senão o navegador corrige a
        // rolagem de uma vez quando o conteúdo some (o "pulo" no fim)
        const targetY = () => {
            const content = el.querySelector<HTMLElement>('[role="region"]');
            const maxAfterClose = document.documentElement.scrollHeight - (content?.offsetHeight || 0) - window.innerHeight;
            return Math.max(0, Math.min(el.getBoundingClientRect().top + window.scrollY - 16, maxAfterClose));
        };
        const finish = () => {
            closingRef.current = false;
            section.accordionProps.onValueChange('');
        };
        if (Math.abs(window.scrollY - targetY()) < 2) { finish(); return; }
        window.scrollTo({ top: targetY(), behavior: 'smooth' });
        // Só fecha quando chegou ao topo do cardápio; se a rolagem parar antes, continua rolando
        const started = performance.now();
        let last = window.scrollY;
        let still = 0;
        const tick = () => {
            const y = window.scrollY;
            const target = targetY();
            still = Math.abs(y - last) < 0.5 ? still + 1 : 0;
            last = y;
            if (Math.abs(y - target) < 2 || performance.now() - started > 2500) {
                if (Math.abs(y - target) >= 2) window.scrollTo({ top: target });
                finish();
                return;
            }
            if (still > 4) { still = 0; window.scrollTo({ top: target, behavior: 'smooth' }); }
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    };

    // Botão flutuante de busca: aparece quando a busca já passou para cima e ainda estamos no meio do cardápio
    const [showSearchFab, setShowSearchFab] = useState(false);
    useEffect(() => {
        if (!isOpen) { setShowSearchFab(false); return; }
        let frame = 0;
        const update = () => {
            frame = 0;
            const field = searchRef.current;
            const sectionEl = section.ref.current;
            if (!field || !sectionEl) return;
            const fieldGone = field.getBoundingClientRect().bottom < 0;
            const stillInMenu = sectionEl.getBoundingClientRect().bottom > window.innerHeight * 0.6;
            setShowSearchFab(fieldGone && stillInMenu);
        };
        const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
        update();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);
        return () => {
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onScroll);
            if (frame) cancelAnimationFrame(frame);
        };
    }, [isOpen, section.ref]);

    if (items.length === 0) return null;

    return (
        <>
        {/* Botões flutuantes no meio do cardápio: Buscar, voltar ao topo e fechar o cardápio */}
        {showSearchFab && (
            <div className="fixed bottom-5 right-4 z-40 flex items-center gap-2 animate-in fade-in zoom-in-90 duration-200">
                <button
                    type="button"
                    // Foca a busca (abre o teclado); o onFocus leva o accordion ao topo
                    onClick={() => searchRef.current?.focus({ preventScroll: true })}
                    className="flex h-11 items-center gap-2 rounded-full bg-white pl-4 pr-5 text-[11px] font-bold uppercase tracking-[0.06em] text-black shadow-lg shadow-black/50 transition-transform active:scale-95"
                >
                    <Search className="h-4 w-4" strokeWidth={2.5} /> Buscar
                </button>
                <button
                    type="button"
                    onClick={scrollSectionToTopNow}
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-black shadow-lg shadow-black/50 transition-transform active:scale-95"
                    aria-label="Voltar ao topo do cardápio"
                >
                    <ArrowUp className="h-5 w-5" strokeWidth={2.25} />
                </button>
                <button
                    type="button"
                    onClick={closeMenu}
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-black shadow-lg shadow-black/50 transition-transform active:scale-95"
                    aria-label="Fechar o cardápio"
                >
                    <X className="h-5 w-5" strokeWidth={2.25} />
                </button>
            </div>
        )}
        <Accordion ref={section.ref} {...section.accordionProps} className="w-full scroll-mt-4">
            <AccordionItem
                value="cardapio"
                className={cn(
                    // overflow-clip (e não hidden): corta igual, mas deixa os títulos das categorias grudarem no topo
                    'group/section border-none transition-all duration-500 ease-in-out overflow-clip',
                    'data-[state=closed]:bg-card data-[state=closed]:rounded-3xl data-[state=closed]:mx-0',
                    'data-[state=open]:bg-black data-[state=open]:rounded-none data-[state=open]:-mx-4 sm:data-[state=open]:mx-0',
                )}
            >
                <AccordionTrigger className="group min-h-[80px] p-4 hover:no-underline">
                    <div className="flex min-w-0 flex-1 items-center justify-between gap-3 pr-2">
                        <SectionHeading icon={Wine} title="Cardápio" hint="Bebidas, porções e mais." />
                        {/* Quantidade de itens: só com o accordion fechado */}
                        <SectionCountBadge count={items.length} />
                    </div>
                </AccordionTrigger>

                <AccordionContent rootClassName="overflow-clip" className={cn("space-y-6 px-4 pb-6", section.contentPadClass)}>
                    <MenuFilters
                        className="pt-2"
                        search={search}
                        onSearch={v => { setSearch(v); setCatsOpen(false); closeOtherDays(); }}
                        categories={categories}
                        category={category}
                        onCategory={setCategory}
                        count={filtered.length}
                        showCount={false}
                        categoriesDesktopOnly
                        searchRef={searchRef}
                        onSearchFocus={() => { setCatsOpen(false); closeOtherDays(); scrollSectionToTop(); }}
                    />

                    <MenuViewToggle
                        view={view}
                        onChange={setView}
                        count={filtered.length}
                        highlightCount={!!search.trim()}
                        categories={categories}
                        category={category}
                        onCategory={setCategory}
                        onJump={jumpToCategory}
                        counts={categoryCounts}
                        catsOpen={catsOpen}
                        setCatsOpen={setCatsOpen}
                    />

                    {filtered.length === 0 ? (
                        <div className="rounded-2xl bg-card py-16 text-center">
                            <p className="text-[10px] font-black uppercase tracking-[0.06em] text-zinc-500">Nenhum item encontrado</p>
                        </div>
                    ) : (
                        <MenuItemsList
                            value={itemsAccordion.value}
                            onValueChange={itemsAccordion.onValueChange}
                            showPromotions={showPromotions}
                            promoSplit={promoSplit}
                            view={view}
                            now={now}
                            groups={groups}
                        />
                    )}

                    {/* Fim do cardápio: volta ao topo dele com tudo à mostra (sem busca nem categoria) */}
                    <button
                        type="button"
                        onClick={() => { setSearch(''); setCategory(null); setCatsOpen(false); scrollSectionToTopNow(); }}
                        className="flex h-14 w-full items-center justify-center gap-3 rounded-full border border-zinc-700 text-[12px] font-bold uppercase tracking-[0.08em] text-white transition-colors hover:bg-zinc-900"
                    >
                        <BookOpen className="h-4 w-4" strokeWidth={1.75} />
                        Ver cardápio completo ({items.length})
                    </button>
                </AccordionContent>
            </AccordionItem>
        </Accordion>
        </>
    );
}
