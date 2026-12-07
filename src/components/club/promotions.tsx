'use client';

import { useEffect, useMemo, useState } from 'react';
import { doc } from 'firebase/firestore';
import { BadgePercent, Wine } from 'lucide-react';
import { useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { ManagedImage } from '@/components/managed-image';
import { cn, getSafeDate } from '@/lib/utils';
import { formatPrice, visibleMenuItems } from '@/lib/menu';
import {
    formatPromotionSchedule, isPromotionLive, promotionsForNight, resolvePromotions, type ResolvedPromotion,
} from '@/lib/promotions';
import type { NightclubProfile, Promotion } from '@/types';
import { PriceText } from './menu-section';

/**
 * Hora atual, atualizada a cada minuto (para o selo "Agora" entrar e sair sozinho).
 * null até a página carregar no aparelho: o servidor não mostra "Agora" (evita diferença na hidratação).
 */
export function useNow(intervalMs = 60_000): Date | null {
    const [now, setNow] = useState<Date | null>(null);
    useEffect(() => {
        setNow(new Date());
        const id = window.setInterval(() => setNow(new Date()), intervalMs);
        return () => window.clearInterval(id);
    }, [intervalMs]);
    return now;
}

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

/** Selo vermelho "Agora" (promoção valendo neste momento). */
export function LiveNowBadge({ className }: { className?: string }) {
    return (
        <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.06em] text-white', className)}>
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
            Agora
        </span>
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

/** Linha de dias e horários da promoção, com "Agora" quando está valendo. */
export function PromoSchedule({ promo, live, className }: { promo: Promotion; live: boolean; className?: string }) {
    return (
        <span className={cn('flex min-w-0 items-center gap-2', className)}>
            {live && <LiveNowBadge />}
            <span className="text-[11px] font-bold uppercase leading-tight tracking-[0.06em] text-red-400">{formatPromotionSchedule(promo)}</span>
        </span>
    );
}

/** Linha para os cards de evento: "2 promoções na noite". Some se não houver. */
export function EventPromotionsLine({ clubId, date, className }: { clubId?: string; date: unknown; className?: string }) {
    const promotions = useClubPromotions(clubId);
    const count = promotionsForNight(promotions, getSafeDate(date)).length;
    if (!count) return null;
    return (
        <span className={cn('flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.06em] text-red-400', className)}>
            <BadgePercent className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} />
            <span className="truncate">{count} {count === 1 ? 'promoção' : 'promoções'} na noite</span>
        </span>
    );
}

/** Bloco "Promoções da noite" (página do evento e evento aberto na agenda). Some se não houver. */
export function EventPromotions({ clubId, date, initial, className }: { clubId?: string; date: unknown; initial?: NightclubProfile | null; className?: string }) {
    const promotions = useClubPromotions(clubId, initial);
    const now = useNow();
    const list = promotionsForNight(promotions, getSafeDate(date));
    if (!list.length) return null;
    return (
        <section className={cn('space-y-3', className)}>
            <h4 className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.06em] text-zinc-400">
                <BadgePercent className="h-4 w-4 text-red-400" strokeWidth={2.25} /> Promoções da noite
            </h4>
            <div className="space-y-2">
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
                            <PromoSchedule promo={promo} live={(!!now && isPromotionLive(promo, now))} />
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
}
