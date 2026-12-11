'use client';

import { usePathname } from 'next/navigation';
import { useManagedClub } from '@/hooks/use-managed-club';
import { useProducerClub } from '@/hooks/use-producer-club';

/**
 * Casa das telas de agenda, listas e portaria, que servem tanto ao painel da casa (/admin)
 * quanto à área do produtor (/produtor). No produtor, "producerUid" é a conta dele: as telas
 * mostram e criam só os eventos dele.
 */
export function usePanelClub() {
    const pathname = usePathname() || '';
    const isProducer = pathname.startsWith('/produtor');
    const admin = useManagedClub();
    const producer = useProducerClub();
    if (isProducer) {
        return {
            user: producer.user,
            isLoading: producer.isLoading,
            clubId: producer.clubId,
            base: '/produtor' as const,
            producerUid: producer.user?.uid ?? null,
            isProducer: true,
        };
    }
    return {
        user: admin.user,
        isLoading: admin.isLoading,
        clubId: admin.clubId,
        base: '/admin' as const,
        producerUid: null as string | null,
        isProducer: false,
    };
}
