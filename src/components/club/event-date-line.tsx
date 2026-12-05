'use client';

import { cn, formatDayBRT, formatDayOfWeekBRT, formatHourBRT, formatMonthBRT } from '@/lib/utils';

/**
 * Data do evento no padrão do site: "TER 02 JAN 17H".
 * Dia da semana e hora em letra fina; dia e mês em negrito.
 */
export function EventDateLine({ date, className }: { date: any; className?: string }) {
    const dayOfWeek = formatDayOfWeekBRT(date);
    if (!dayOfWeek) return null;
    return (
        <p className={cn('text-lg uppercase tracking-[0.06em] text-zinc-200', className)}>
            <span className="font-light">{dayOfWeek}</span>{' '}
            <span className="font-bold text-white">{formatDayBRT(date)} {formatMonthBRT(date)}</span>{' '}
            <span className="font-light">{formatHourBRT(date)}</span>
        </p>
    );
}
