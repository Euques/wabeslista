'use client';

import { useMemo, useState } from 'react';
import { Wine } from 'lucide-react';
import { ManagedImage } from '@/components/managed-image';
import { BackToClubCard } from '@/components/club/back-to-club-card';
import { MenuCategoryTitle, MenuFilters, PriceText, useLiveMenu } from '@/components/club/menu-section';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { FEATURED_CATEGORY, featuredItems, filterMenu, formatPrice, menuCategories, menuFilterCategories } from '@/lib/menu';
import type { MenuItem, NightclubProfile, Promotion } from '@/types';
import { formatPromotionSchedule, promotionDayLabel, promotionsForMenu } from '@/lib/promotions';
import { PromoDayBadge, PromoOtherDays, PromoPrice, PromoSchedule, useClubPromotions, useNow } from '@/components/club/promotions';
import { Accordion } from '@/components/ui/accordion';

/** Card do item na grade: foto quadrada, nome e preço (com `promo`: preço da promoção, riscado o normal, e horários). */
function MenuTile({ item, onOpen, promo, dayLabel }: { item: MenuItem; onOpen: () => void; promo?: Promotion; dayLabel?: string | null }) {
    const price = formatPrice(item.price);
    return (
        <button type="button" onClick={onOpen} className="group flex flex-col overflow-hidden rounded-2xl bg-card text-left transition-colors hover:bg-zinc-800">
            <div className="relative aspect-square w-full overflow-hidden bg-zinc-800">
                {/* Promoção: "Agora" / "Hoje" / "Amanhã" dentro da foto, em selo vermelho (só nesta grade) */}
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
                <h3 className="line-clamp-2 text-[13px] font-bold uppercase leading-tight text-white">{item.name}</h3>
                {promo ? (
                    <div className="mt-auto space-y-1">
                        <PromoPrice promo={promo} originalPrice={item.price} className="text-base" />
                        <p className="text-[10px] font-bold uppercase leading-tight tracking-[0.06em] text-zinc-400">{formatPromotionSchedule(promo)}</p>
                    </div>
                ) : price && <p className="mt-auto text-[12px] font-semibold tracking-[0.04em] text-zinc-300">{price}</p>}
            </div>
        </button>
    );
}

/** Página do cardápio completo: busca, categorias e itens agrupados por categoria. Atualiza em tempo real. */
export function ClubMenuClient({ club, hostname }: { club: NightclubProfile; hostname: string }) {
    const items = useLiveMenu(club);
    const categories = useMemo(() => menuFilterCategories(items), [items]);
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState<string | null>(null);
    const [openItem, setOpenItem] = useState<MenuItem | null>(null);
    // Aberto pela promoção: mostra o preço e os horários dela
    const [openPromo, setOpenPromo] = useState<Promotion | null>(null);
    const filtered = useMemo(() => filterMenu(items, search, category), [items, search, category]);
    // Promoções acima dos destaques (e na busca, só as dos itens encontrados); "Agora" atualiza sozinho
    const promotions = useClubPromotions(club.id, club);
    const now = useNow();
    // As de hoje ficam à mostra; as dos outros dias, no "Promoções dos outros dias"
    const promoSplit = useMemo(() => promotionsForMenu(promotions, filtered, search, category, now), [promotions, filtered, search, category, now]);
    const showPromotions = promoSplit.all.length > 0;
    // Agrupa por categoria, na ordem do cardápio; "Destaques" no topo (sem busca e sem categoria)
    const groups = useMemo(
        () => {
            // "Destaques" escolhido no menu: um grupo só, com os itens marcados
            if (category === FEATURED_CATEGORY) return [{ key: '__destaques', category: 'Destaques', items: filtered }];
            const byCategory = menuCategories(filtered).map(c => ({ key: c, category: c, items: filtered.filter(i => i.category.toLowerCase() === c.toLowerCase()) }));
            const featured = !search.trim() && !category ? featuredItems(filtered) : [];
            return featured.length ? [{ key: '__destaques', category: 'Destaques', items: featured }, ...byCategory] : byCategory;
        },
        [filtered, search, category],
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
                    <Wine className="mx-auto mb-4 h-12 w-12 text-zinc-500" />
                    <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-zinc-500">O cardápio ainda está vazio</p>
                </div>
            ) : filtered.length === 0 ? (
                <div className="rounded-[2rem] bg-card py-20 text-center">
                    <h3 className="text-lg font-black uppercase tracking-tighter text-white">Nenhum item encontrado</h3>
                    <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.06em] text-zinc-500">Tente mudar a categoria ou a busca.</p>
                </div>
            ) : (
                <div className="space-y-10">
                    {/* Promoções no topo, acima dos destaques */}
                    {showPromotions && (
                        <section className="space-y-4">
                            <MenuCategoryTitle name="Promoções" count={promoSplit.all.length} />
                            {promoSplit.today.length > 0 && (
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                                    {promoSplit.today.map(({ promo, item }) => (
                                        <MenuTile key={promo.id} item={item} promo={promo} dayLabel={now && promotionDayLabel(promo, now)} onOpen={() => { setOpenItem(item); setOpenPromo(promo); }} />
                                    ))}
                                </div>
                            )}
                            {/* Aqui os produtos abrem numa janela: o card tem o próprio accordion */}
                            <Accordion type="single" collapsible>
                                <PromoOtherDays promotions={promoSplit.others} now={now} />
                            </Accordion>
                        </section>
                    )}
                    {groups.map(group => (
                        <section key={group.key} className="space-y-4">
                            <MenuCategoryTitle name={group.category} count={group.items.length} />
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                                {group.items.map(item => <MenuTile key={item.id} item={item} onOpen={() => { setOpenItem(item); setOpenPromo(null); }} />)}
                            </div>
                        </section>
                    ))}
                </div>
            )}

            {/* Item aberto: foto grande, descrição e valor */}
            <Dialog open={!!openItem} onOpenChange={(open) => { if (!open) { setOpenItem(null); setOpenPromo(null); } }}>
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
                                {openItem.options?.length ? (
                                    <p className="text-sm leading-relaxed text-white"><span className="mr-2 text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Opções</span>{openItem.options.join(' / ')}</p>
                                ) : null}
                                {openPromo ? (
                                    <div className="space-y-2">
                                        <p><PromoPrice promo={openPromo} originalPrice={openItem.price} className="text-3xl" /></p>
                                        <span className="flex items-baseline gap-2"><PromoDayBadge label={now && promotionDayLabel(openPromo, now)} /><PromoSchedule promo={openPromo} /></span>
                                    </div>
                                ) : openPrice && <p><PriceText price={openItem.price} className="text-3xl" /></p>}
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
