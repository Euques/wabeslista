'use client';

import { useMemo, type ReactNode } from 'react';
import { doc } from 'firebase/firestore';
import { Wine } from "lucide-react";
import { AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { ManagedImage } from '@/components/managed-image';
import { cn, getSafeDate } from '@/lib/utils';
import { formatPrice, visibleMenuItems } from '@/lib/menu';
import {
    formatPromotionSchedule, promotionDayLabel, promotionsForNight, resolvePromotions, type ResolvedPromotion,
} from '@/lib/promotions';
import type { NightclubProfile, Promotion } from '@/types';
import { PriceText } from './menu-section';
import { useNow } from '@/hooks/use-now';

// Mantido aqui para quem já importa de promotions
export { useNow };

/**
 * Promoções do clube em tempo real (só de itens visíveis no cardápio).
 * `initial`: dados do servidor, usados até o Firestore responder.
 */
export function useClubPromotions(clubId?: string | null, initial?: NightclubProfile | null): ResolvedPromotion[] {
    const firestore = useFirestore();
    const ref = useMemoFirebase(() => (firestore && clubId ? doc(firestore, 'nightclubProfiles', clubId) : null), [firestore, clubId]);
    const { data } = useDoc<NightclubProfile>(ref);
    const profile = data || initial;
    return useMemo(() => resolvePromotions(profile?.promotions, visibleMenuItems(profile?.menu)), [profile]);
}

/** "Agora" / "Hoje" / "Amanhã" em vermelho acima da foto da promoção (nada nos outros dias). */
export function PromoDayBadge({ label, className }: { label?: string | null; className?: string }) {
    if (!label) return null;
    return (
        <span className={cn('block shrink-0 text-xs font-bold uppercase leading-none tracking-[0.06em] text-red-500', className)}>
            {label}
        </span>
    );
}

/** Valor do card "Promoções dos outros dias" no accordion dos produtos. */
export const PROMO_OTHER_DAYS_VALUE = 'promo-outros-dias';

/**
 * Fim da lista de promoções: um card fechado por padrão que, aberto, mostra dentro dele as
 * promoções dos outros dias, separadas por uma barra (sem abrir cada item, para não confundir
 * com as promoções de hoje, acima). `children`: lista própria (ex.: versão em texto do Tradicional).
 * É um item do mesmo <Accordion> dos produtos: abrir um produto fecha este card, e vice-versa.
 */
export function PromoOtherDays({ promotions, now, children }: { promotions: ResolvedPromotion[]; now: Date | null; children?: ReactNode }) {
    if (!promotions.length) return null;
    return (
        <AccordionItem value={PROMO_OTHER_DAYS_VALUE} id={`item-${PROMO_OTHER_DAYS_VALUE}`} className="scroll-mt-4 select-none overflow-hidden rounded-2xl border-none bg-card">
            <AccordionTrigger className="px-4 py-3.5 text-zinc-400 hover:no-underline">
                <span className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left">
                    <span className="truncate text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-300">
                        Promoções dos outros dias
                    </span>
                    <span className="shrink-0 text-xs font-bold">{promotions.length}</span>
                </span>
            </AccordionTrigger>
            <AccordionContent className="p-0">
            {children}
            {!children && (
                <ul className="divide-y divide-white/10 border-t border-white/10 px-3">
                    {promotions.map(({ promo, item }) => (
                        <li key={promo.id} className="flex items-center gap-4 py-3">
                            <div className="flex shrink-0 flex-col items-center gap-1.5">
                                <PromoDayBadge label={now && promotionDayLabel(promo, now)} />
                                <div className="relative h-16 w-16 overflow-hidden rounded-xl bg-zinc-800">
                                    {item.photoUrl ? (
                                        <ManagedImage src={item.photoUrl} alt={item.name} fill className="object-cover" />
                                    ) : (
                                        <div className="flex h-full w-full items-center justify-center"><Wine className="h-6 w-6 text-zinc-500" /></div>
                                    )}
                                </div>
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-[15px] font-bold uppercase leading-tight text-white">{item.name}</p>
                                {item.description && <p className="mt-0.5 truncate text-xs text-zinc-400">{item.description}</p>}
                                <p className="mt-1.5"><PromoPrice promo={promo} originalPrice={item.price} className="text-lg" /></p>
                                <PromoSchedule promo={promo} className="mt-1" />
                            </div>
                        </li>
                    ))}
                </ul>
            )}
            </AccordionContent>
        </AccordionItem>
    );
}

/** Preço da promoção em destaque, com o preço normal riscado ao lado. */
export function PromoPrice({ promo, originalPrice, className }: { promo: Promotion; originalPrice?: number | null; className?: string }) {
    const original = formatPrice(originalPrice);
    return (
        <span className="inline-flex items-baseline gap-2">
            <PriceText price={promo.price} className={className} />
            {original && originalPrice !== promo.price && (
                <s className="text-xs font-semibold text-zinc-500">{original}</s>
            )}
        </span>
    );
}

/** Linha discreta com os dias e horários da promoção ("Sex e Sáb · 22h às 2h"). */
export function PromoSchedule({ promo, className }: { promo: Promotion; className?: string }) {
    return (
        <span className={cn('block text-[11px] font-semibold uppercase leading-tight tracking-[0.06em] text-zinc-400', className)}>
            {formatPromotionSchedule(promo)}
        </span>
    );
}

/** Para os cards de evento: "1 promoção" / "2 promoções". Some se não houver. */
export function EventPromotionsLine({ clubId, date, className }: { clubId?: string; date: unknown; className?: string }) {
    const promotions = useClubPromotions(clubId);
    const count = promotionsForNight(promotions, getSafeDate(date)).length;
    if (!count) return null;
    return (
        <span className={cn('block truncate text-[11px] font-semibold uppercase tracking-[0.06em] text-zinc-400', className)}>
            {count} {count === 1 ? 'promoção' : 'promoções'}
        </span>
    );
}

/** Promoções da noite (página do evento e evento aberto na agenda), separadas por uma barra discreta. Some se não houver. */
export function EventPromotions({ clubId, date, initial, className }: { clubId?: string; date: unknown; initial?: NightclubProfile | null; className?: string }) {
    const promotions = useClubPromotions(clubId, initial);
    const list = promotionsForNight(promotions, getSafeDate(date));
    if (!list.length) return null;
    return (
        <section className={cn('space-y-3 border-t border-zinc-800 pt-4', className)} aria-label={list.length === 1 ? 'Promoção' : 'Promoções'}>
            {list.map(({ promo, item }) => (
                <div key={promo.id} className="flex items-center gap-3 rounded-2xl bg-card p-3">
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-zinc-800">
                        {item.photoUrl ? (
                            <ManagedImage src={item.photoUrl} alt={item.name} fill className="object-cover" />
                        ) : (
                            <div className="flex h-full w-full items-center justify-center"><Wine className="h-5 w-5 text-zinc-500" /></div>
                        )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                        <p className="truncate text-[15px] font-bold uppercase leading-tight text-white">{item.name}</p>
                        <PromoPrice promo={promo} originalPrice={item.price} className="text-lg" />
                        <PromoSchedule promo={promo} />
                    </div>
                </div>
            ))}
        </section>
    );
}
