'use client';

import { useEffect, useState } from 'react';

/**
 * Hora atual, atualizada a cada minuto (selos "Agora"/"Hoje" e promoções entram e saem sozinhos).
 * null até a página carregar no aparelho: o servidor não mostra esses selos (evita diferença na hidratação).
 */
export function useNow(intervalMs = 60_000): Date | null {
    const [now, setNow] = useState<Date | null>(null);
    useEffect(() => {
        setNow(new Date());
        const id = window.setInterval(() => setNow(new Date()), intervalMs);
        return () => window.clearInterval(id);
    }, [intervalMs]);
    return now;
}
