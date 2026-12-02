'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { ListPlus } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { MenuButton } from '@/components/club/menu-button';
import { cn } from '@/lib/utils';
import { getGuestListPath, isListOpen, useNow } from '@/lib/guest-list';
import type { GuestList } from '@/types';

/** Listas marcadas como públicas e abertas de um evento. */
export function usePublicGuestLists(clubId?: string, eventId?: string) {
    const firestore = useFirestore();
    const [lists, setLists] = useState<GuestList[]>([]);

    useEffect(() => {
        if (!firestore || !clubId || !eventId) return;
        let cancelled = false;
        const q = query(
            collection(firestore, 'nightclubProfiles', clubId, 'agenda', eventId, 'guestLists'),
            where('isPublic', '==', true),
            where('isActive', '==', true),
        );
        getDocs(q)
            .then(snap => {
                if (cancelled) return;
                const items = snap.docs.map(d => ({ ...(d.data() as GuestList), id: d.id }));
                items.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
                setLists(items);
            })
            .catch(err => console.error('Erro ao carregar listas públicas:', err));
        return () => { cancelled = true; };
    }, [firestore, clubId, eventId]);

    return lists;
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
                const button = (
                    <MenuButton
                        key={list.id}
                        label={list.title}
                        hint={full ? 'Lista lotada' : 'Colocar nome na lista'}
                        icon={ListPlus}
                        href={full ? undefined : getGuestListPath(clubSlug, eventId, list.id, hostname)}
                        onClick={(e) => e.stopPropagation()}
                        disabled={full}
                        size={size === 'large' ? 'md' : 'sm'}
                    />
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
