'use client';

import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { ChevronRight, Crown } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { cn } from '@/lib/utils';
import { getGuestListPath, isListOpen, useNow } from '@/lib/guest-list';
import type { GuestList } from '@/types';

/** Listas marcadas como públicas e abertas de um evento. */
export function usePublicGuestLists(clubId?: string, eventId?: string) {
    const firestore = useFirestore();
    const [lists, setLists] = useState<GuestList[]>([]);

    useEffect(() => {
        if (!firestore || !clubId || !eventId) return;
        const q = query(
            collection(firestore, 'nightclubProfiles', clubId, 'agenda', eventId, 'guestLists'),
            where('isPublic', '==', true),
            where('isActive', '==', true),
        );
        // Tempo real: lista aberta/fechada ou renomeada no admin aparece sem recarregar
        const unsubscribe = onSnapshot(
            q,
            snap => {
                const items = snap.docs.map(d => ({ ...(d.data() as GuestList), id: d.id }));
                items.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
                setLists(items);
            },
            err => console.error('Erro ao carregar listas públicas:', err),
        );
        return () => unsubscribe();
    }, [firestore, clubId, eventId]);

    return lists;
}

/** O evento tem alguma lista pública aberta agora (usado no "Lista VIP" dos cards). */
export function useEventHasOpenList(clubId?: string, eventId?: string) {
    const now = useNow(60000);
    return usePublicGuestLists(clubId, eventId).some(l => isListOpen(l, now));
}

interface GuestListButtonsProps {
    clubId?: string;
    clubSlug?: string;
    eventId?: string;
    /** "large": página do evento (desktop). "compact": accordion do celular. */
    size?: 'large' | 'compact';
    className?: string;
}

/** Botões "colocar nome na lista" para cada lista pública do evento. Não mostra nada se não houver. */
export function GuestListButtons({ clubId, clubSlug, eventId, size = 'large', className }: GuestListButtonsProps) {
    const now = useNow(30000);
    // Esconde as listas cujo timer de encerramento já passou
    const lists = usePublicGuestLists(clubId, eventId).filter(l => isListOpen(l, now));
    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);

    if (!clubSlug || !eventId || lists.length === 0) return null;

    return (
        <div className={cn('space-y-3', className)}>
            {lists.map(list => {
                const full = list.maxGuests != null && (list.guestCount || 0) >= list.maxGuests;
                const href = full ? undefined : getGuestListPath(clubSlug, eventId, list.id, hostname);
                // Botão da lista: cinza claro, coroa à esquerda (padrão dos accordions)
                const button = (
                    <a
                        key={list.id}
                        href={href}
                        onClick={(e) => e.stopPropagation()}
                        aria-disabled={full}
                        className={cn(
                            'group flex w-full items-center justify-between gap-3 rounded-full bg-zinc-700 text-white transition-colors hover:bg-zinc-600 active:scale-[0.99]',
                            size === 'large' ? 'min-h-[60px] px-6 py-3' : 'min-h-[56px] px-5 py-2.5',
                            full && 'pointer-events-none opacity-50',
                        )}
                    >
                        <span className="flex min-w-0 items-center gap-3">
                            <Crown className="h-6 w-6 shrink-0 text-white" strokeWidth={1.75} />
                            <span className="min-w-0 text-left">
                                <span className="block truncate text-[13px] font-semibold uppercase tracking-[0.08em]">{list.title}</span>
                                <span className="block truncate text-[11px] text-zinc-300">{full ? 'Lista lotada' : 'Colocar nome na lista'}</span>
                            </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-0.5" />
                    </a>
                );
                if (!list.rules) return button;
                // Regra da lista (ex.: Lista VIP) logo abaixo do botão
                return (
                    <div key={list.id} className="space-y-2">
                        {button}
                        <p className="px-6 text-xs leading-relaxed text-zinc-400 whitespace-pre-wrap">{list.rules}</p>
                    </div>
                );
            })}
        </div>
    );
}
