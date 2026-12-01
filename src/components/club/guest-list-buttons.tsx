'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { ListPlus } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { Button } from '@/components/ui/button';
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
                const label = full ? `${list.title} · lotada` : `${list.title} · colocar nome`;
                const button = (
                    <Button
                        disabled={full}
                        className={cn(
                            'w-full rounded-full font-black uppercase bg-primary text-primary-foreground hover:bg-primary/90',
                            size === 'large' ? 'h-16 text-xs lg:text-sm tracking-[0.2em]' : 'h-12 text-[11px] tracking-widest',
                        )}
                    >
                        <ListPlus className={cn(size === 'large' ? 'mr-3 h-5 w-5' : 'mr-2 h-4 w-4')} />
                        {label}
                    </Button>
                );
                return full ? (
                    <div key={list.id}>{button}</div>
                ) : (
                    <a
                        key={list.id}
                        href={getGuestListPath(clubSlug, eventId, list.id, hostname)}
                        className="block w-full"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {button}
                    </a>
                );
            })}
        </div>
    );
}
