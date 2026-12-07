import { Cake, Crown, Ticket } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Linhas abaixo do título do evento nos cards: o subtítulo do produtor (se houver)
 * e, embaixo, "♛ VIP · 🎟 Ingresso" e "🎂 Aniversário" conforme o que a festa oferece.
 * Use eventSubtitle() para saber se há algo a mostrar.
 */
export function EventSubtitle({ event, hasOpenList, className, filledTicket = false }: {
    event: { subtitle?: string; url?: string; birthdaysEnabled?: boolean };
    hasOpenList: boolean;
    className?: string;
    /** Ícone do ingresso preenchido (sem contorno), igual à coroa do VIP. */
    filledTicket?: boolean;
}) {
    const custom = (event.subtitle || '').trim();
    const hasTickets = !!event.url;
    // Festa aceita "Comemorar aniversário" (ausente = habilitado)
    const hasBirthdays = event.birthdaysEnabled !== false;
    if (!custom && !hasOpenList && !hasTickets && !hasBirthdays) return null;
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
                            {filledTicket
                                ? <Ticket className="h-3.5 w-3.5 shrink-0" fill="currentColor" strokeWidth={0} />
                                : <Ticket className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />}
                            <span className="truncate">Ingresso</span>
                        </>
                    )}
                </span>
            )}
            {/* Comemorar aniversário: linha própria, para caber nos cards estreitos */}
            {hasBirthdays && (
                <span className="flex min-w-0 items-center gap-1">
                    <Cake className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                    <span className="truncate">Aniversário</span>
                </span>
            )}
        </span>
    );
}
