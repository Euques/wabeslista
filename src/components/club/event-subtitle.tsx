import { Crown, Ticket } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Linhas abaixo do título do evento nos cards: o subtítulo do produtor (se houver)
 * e, embaixo, "♛ VIP · 🎟 Ingresso" conforme o que a festa oferece.
 * Use eventSubtitle() para saber se há algo a mostrar.
 */
export function EventSubtitle({ event, hasOpenList, className }: {
    event: { subtitle?: string; url?: string };
    hasOpenList: boolean;
    className?: string;
}) {
    const custom = (event.subtitle || '').trim();
    const hasTickets = !!event.url;
    if (!custom && !hasOpenList && !hasTickets) return null;
    return (
        <span className={cn('flex min-w-0 flex-col gap-0.5', className)}>
            {custom && <span className="block truncate">{custom}</span>}
            {(hasOpenList || hasTickets) && (
                <span className="flex min-w-0 items-center gap-1">
                    {hasOpenList && (
                        <>
                            {/* Coroa chapada (preenchida, sem contorno) */}
                            <Crown className="h-3.5 w-3.5 shrink-0" fill="currentColor" strokeWidth={0} />
                            <span className="truncate">VIP</span>
                        </>
                    )}
                    {hasOpenList && hasTickets && <span className="shrink-0 px-0.5">·</span>}
                    {hasTickets && (
                        <>
                            <Ticket className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                            <span className="truncate">Ingresso</span>
                        </>
                    )}
                </span>
            )}
        </span>
    );
}
