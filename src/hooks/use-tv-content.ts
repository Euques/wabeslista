'use client';

import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import { useClubEvents } from '@/hooks/use-club-events';
import { useClubPromotions } from '@/components/club/promotions';
import { eventDayStatus, isEventOver } from '@/lib/utils';
import { featuredItems, visibleMenuItems } from '@/lib/menu';
import { splitPromotionsByToday } from '@/lib/promotions';
import { isListOpen } from '@/lib/guest-list';
import type { GuestList, NightclubProfile, TvSlideKind } from '@/types';

/**
 * Listas das próximas festas, em tempo real, por festa:
 * 'vip' = listas públicas abertas; 'birthday' = aniversariantes (com nome).
 */
function useListsByEvent(clubId: string | undefined, eventIds: string[], kind: 'vip' | 'birthday'): { byEvent: Record<string, GuestList[]>; loaded: boolean } {
    const firestore = useFirestore();
    const [byEvent, setByEvent] = useState<Record<string, GuestList[]>>({});
    const idsKey = eventIds.join(',');
    useEffect(() => {
        setByEvent({});
        if (!firestore || !clubId || !idsKey) return;
        const unsubs = idsKey.split(',').map(eventId => {
            const ref = collection(firestore, 'nightclubProfiles', clubId, 'agenda', eventId, 'guestLists');
            const q = kind === 'vip'
                ? query(ref, where('isPublic', '==', true), where('isActive', '==', true))
                : query(ref, where('type', '==', 'birthday'));
            return onSnapshot(q, snap => {
                const lists = snap.docs.map(d => ({ ...(d.data() as GuestList), id: d.id }))
                    .filter(l => (kind === 'vip' ? l.type !== 'birthday' : l.isActive && !!l.birthday?.name));
                setByEvent(prev => ({ ...prev, [eventId]: lists }));
            }, () => setByEvent(prev => ({ ...prev, [eventId]: [] })));
        });
        return () => unsubs.forEach(u => u());
    }, [firestore, clubId, idsKey, kind]);
    // Carregado quando a resposta de todas as festas chegou (mesmo que vazia)
    return { byEvent, loaded: eventIds.every(id => id in byEvent) };
}

/** O que a TV da casa mostra agora, por categoria. A TV e o painel usam o mesmo, para os números baterem. */
export function useTvContent(club: NightclubProfile | null | undefined, now: Date | null) {
    const clubId = club?.id;
    // Festas que ainda não terminaram (a TV fica ligada por horas: refiltra com o relógio)
    const { events: allEvents, isLoading: eventsLoading } = useClubEvents(clubId);
    const events = useMemo(() => (now ? allEvents.filter(ev => !isEventOver(ev, now)) : allEvents), [allEvents, now]);
    // Pode haver mais de uma festa no mesmo dia
    const tonight = now ? events.filter(ev => eventDayStatus(ev, now)) : [];
    const upcoming = events.filter(ev => !tonight.includes(ev));
    const nextEvents = events.slice(0, 8);

    // Festas com lista VIP aberta e aniversariantes das próximas festas (a de hoje primeiro)
    const { byEvent: vipByEvent, loaded: vipLoaded } = useListsByEvent(clubId, nextEvents.map(ev => ev.id), 'vip');
    const vipEvents = nextEvents.filter(ev => (vipByEvent[ev.id] || []).some(l => isListOpen(l, now?.getTime())));
    const birthdayEvents = nextEvents.filter(ev => ev.birthdaysEnabled !== false);
    const { byEvent: birthdaysByEvent, loaded: birthdaysLoaded } = useListsByEvent(clubId, birthdayEvents.map(ev => ev.id), 'birthday');
    const birthdays = birthdayEvents.flatMap(ev => birthdaysByEvent[ev.id] || []);

    const promotions = useClubPromotions(clubId, club);
    const todayPromos = useMemo(() => splitPromotionsByToday(promotions, now).today, [promotions, now]);
    // Cardápio: os destaques; sem nenhum marcado, o cardápio inteiro
    const { menuItems, menuFeatured } = useMemo(() => {
        const all = visibleMenuItems(club?.menu);
        const featured = featuredItems(all);
        return { menuItems: featured.length ? featured : all, menuFeatured: featured.length > 0 };
    }, [club?.menu]);

    const totals: Record<TvSlideKind, number> = {
        tonight: tonight.length,
        promotions: todayPromos.length,
        upcoming: upcoming.length,
        menu: menuItems.length,
        vip: vipEvents.length,
        birthdays: birthdays.length,
    };
    return { tonight, upcoming, vipEvents, birthdays, todayPromos, menuItems, menuFeatured, totals, loaded: !!now && !!clubId && !eventsLoading && vipLoaded && birthdaysLoaded };
}
