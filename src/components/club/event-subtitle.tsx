import { Crown, Ticket } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Linha abaixo do título do evento nos cards: o subtítulo do produtor ou,
 * se vazio, "♛ Lista VIP · Ingressos" conforme o que a festa oferece.
 * Use eventSubtitle() para saber se há algo a mostrar.
 */
export function EventSubtitle({ event, hasOpenList, className }: {
    event: { subtitle?: string; url?: string };
    hasOpenList: boolean;
    className?: string;
}) {
    const custom = (event.subtitle || '').trim();
    if (custom) return <span className={cn('block truncate', className)}>{custom}</span>;
    if (!hasOpenList && !event.url) return null;
    return (
        <span className={cn('flex min-w-0 items-center gap-1', className)}>
            {hasOpenList && (
                <>
                    <Crown className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                    <span className="truncate">Lista VIP</span>
                </>
            )}
            {hasOpenList && event.url && <span className="shrink-0 px-0.5">·</span>}
            {event.url && (
                <>
                    <Ticket className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                    <span className="truncate">Ingressos</span>
                </>
            )}
        </span>
    );
}
