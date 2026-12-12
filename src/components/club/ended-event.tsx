'use client';

import { CalendarX2, UserPlus } from 'lucide-react';
import { useUser } from '@/firebase';
import { getClubPagePath } from '@/lib/guest-list';
import { cn } from '@/lib/utils';

/**
 * Festa que já terminou: aviso com convite para as próximas festas da casa
 * (ingresso, página do evento e lista de uma festa encerrada).
 */
export function EndedNotice({ clubName, upcomingCount, loading = false, checkedIn = false, className }: {
    clubName: string;
    upcomingCount: number;
    loading?: boolean;
    /** A pessoa entrou na festa (ingresso com check-in) */
    checkedIn?: boolean;
    className?: string;
}) {
    return (
        <div className={cn('w-full space-y-1 rounded-3xl bg-card p-5 text-center', className)}>
            <CalendarX2 className="mx-auto mb-2 h-8 w-8 text-zinc-400" strokeWidth={1.75} />
            <p className="text-sm font-black uppercase tracking-[0.06em]">Essa festa já terminou</p>
            <p className="text-xs text-zinc-400">
                {checkedIn ? 'Valeu por ter vindo! ' : ''}
                {loading
                    ? 'Buscando as próximas festas...'
                    : upcomingCount
                        ? `Veja as próximas festas do ${clubName} e coloque seu nome na lista.`
                        : `O ${clubName} ainda não divulgou as próximas festas. Fique de olho no perfil da casa.`}
            </p>
        </div>
    );
}

/** Convite para criar conta (só para quem não está logado). */
export function SignupInvite({ clubSlug, hostname }: { clubSlug: string; hostname?: string }) {
    const { user, isUserLoading } = useUser();
    if (isUserLoading || user) return null;
    return (
        <div className="space-y-4 rounded-3xl bg-card p-5 text-center">
            <UserPlus className="mx-auto h-8 w-8 text-zinc-400" strokeWidth={1.75} />
            <div className="space-y-1">
                <p className="text-sm font-black uppercase tracking-[0.06em]">Crie sua conta</p>
                <p className="text-xs text-zinc-400">Coloque seu nome nas próximas listas com um toque e guarde todos os seus ingressos num lugar só.</p>
            </div>
            <a
                href={getClubPagePath(clubSlug, '/conta', hostname)}
                className="flex h-12 w-full items-center justify-center rounded-full bg-white text-xs font-black uppercase tracking-[0.06em] text-black hover:bg-zinc-200"
            >
                Criar minha conta
            </a>
        </div>
    );
}
