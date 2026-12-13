'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { doc } from 'firebase/firestore';
import { BadgePercent, Wine } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { ManagedImage } from '@/components/managed-image';
import { cn, getSafeDate } from '@/lib/utils';
import { formatPrice, visibleMenuItems } from '@/lib/menu';
import {
    WEEKDAY_SHORT, formatPromotionSchedule, promotionDayLabel, promotionNextOffset, promotionsForNight, resolvePromotions, type ResolvedPromotion,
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

/** Valor do card "Confira dias e horários das promoções" no accordion dos produtos. */
export const PROMO_OTHER_DAYS_VALUE = 'promo-outros-dias';

/**
 * Fim da lista de promoções: um card fechado por padrão que, aberto, mostra dentro dele as
 * promoções dos outros dias, separadas por uma barra (sem abrir cada item, para não confundir
 * com as promoções de hoje, acima). `children`: lista própria (ex.: versão em texto do Tradicional).
 * É um item do mesmo <Accordion> dos produtos: abrir um produto fecha este card, e vice-versa.
 */
export function PromoOtherDays({ promotions, now, children }: {
    promotions: ResolvedPromotion[]; now: Date | null;
    /** Lista própria (ex.: Tradicional), recebendo as promoções do dia escolhido */
    children?: (list: ResolvedPromotion[]) => ReactNode;
}) {
    // Dia escolhido nos seletores (null = todos); amanhã e os dias mais próximos primeiro
    const [day, setDay] = useState<number | null>(null);
    const sorted = useMemo(
        () => (now ? [...promotions].sort((a, b) => promotionNextOffset(a.promo, now) - promotionNextOffset(b.promo, now)) : promotions),
        [promotions, now],
    );
    const shown = day === null ? sorted : sorted.filter(p => p.promo.days.includes(day));
    const hasDay = (d: number) => promotions.some(p => p.promo.days.includes(d));
    return (
        <PromoAccordionCard
            value={PROMO_OTHER_DAYS_VALUE}
            title="Confira dias e horários das promoções"
            promotions={promotions}
            shown={shown}
            now={now}
            header={(
                // Seletores de dia (Dom a Sáb): toque de novo no mesmo dia para ver todos
                <div className="flex gap-1.5 border-t border-white/10 px-3 py-3">
                    {WEEKDAY_SHORT.map((label, d) => {
                        const active = day === d;
                        const enabled = hasDay(d);
                        return (
                            <button
                                key={label}
                                type="button"
                                disabled={!enabled}
                                onClick={() => setDay(active ? null : d)}
                                aria-pressed={active}
                                className={cn(
                                    'h-8 flex-1 rounded-full text-[10px] font-bold uppercase tracking-[0.04em] transition-colors',
                                    active ? 'bg-white text-black' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700',
                                    !enabled && 'cursor-default bg-transparent text-zinc-700 hover:bg-transparent',
                                )}
                            >
                                {label}
                            </button>
                        );
                    })}
                </div>
            )}
        >
            {children?.(shown)}
        </PromoAccordionCard>
    );
}

/**
 * Card-accordion com uma lista de promoções: fechado mostra o título e a quantidade; aberto,
 * as promoções separadas por uma barra, sem abrir cada item. Precisa estar dentro de um <Accordion>.
 */
function PromoAccordionCard({ value, title, promotions, shown, header, now, showCount = true, icon, className, children }: {
    value: string; title: string; promotions: ResolvedPromotion[]; now: Date | null;
    /** Promoções listadas (filtradas); sem isto, todas */
    shown?: ResolvedPromotion[];
    /** Acima da lista, dentro do card aberto (ex.: seletores de dia) */
    header?: ReactNode;
    /** Quantidade à direita (desligue quando o título já traz o número). */
    showCount?: boolean;
    /** Ícone antes do título. */
    icon?: ReactNode;
    className?: string; children?: ReactNode;
}) {
    if (!promotions.length) return null;
    return (
        <AccordionItem value={value} id={`item-${value}`} className={cn('scroll-mt-4 select-none overflow-hidden rounded-2xl border-none bg-card', className)}>
            <AccordionTrigger className="px-4 py-3.5 text-zinc-400 hover:no-underline">
                <span className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left">
                    <span className="flex min-w-0 items-center gap-2">
                        {icon}
                        <span className="min-w-0 text-balance text-[11px] font-bold uppercase leading-snug tracking-[0.06em] text-zinc-300">
                            {title}
                        </span>
                    </span>
                    {showCount && <span className="shrink-0 text-xs font-bold">{promotions.length}</span>}
                </span>
            </AccordionTrigger>
            <AccordionContent className="p-0">
            {header}
            {children}
            {!children && (
                <ul className="divide-y divide-white/10 border-t border-white/10 px-3">
                    {(shown || promotions).map(({ promo, item }) => (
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

/**
 * Promoções da noite (página do evento e evento aberto na agenda): um card fechado
 * "N promoções para este evento" que abre a lista. Some se não houver.
 */
export function EventPromotions({ clubId, date, initial, className }: { clubId?: string; date: unknown; initial?: NightclubProfile | null; className?: string }) {
    const promotions = useClubPromotions(clubId, initial);
    const list = promotionsForNight(promotions, getSafeDate(date));
    if (!list.length) return null;
    return (
        // Accordion próprio: abrir as promoções não fecha o evento da agenda
        <Accordion type="single" collapsible className={className}>
            <PromoAccordionCard
                value="promocoes-do-evento"
                title={`${list.length} ${list.length === 1 ? 'promoção' : 'promoções'} para este evento`}
                promotions={list}
                now={null}
                showCount={false}
                icon={<BadgePercent className="h-4 w-4 shrink-0 text-white" strokeWidth={2} />}
                // Mesmo contorno dos botões do evento
                className="border border-solid border-white/20"
            />
        </Accordion>
    );
}
