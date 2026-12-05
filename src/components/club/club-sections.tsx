'use client';

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

/**
 * Accordions da página do clube (Agenda, Cardápio, Veja mais, Sobre): um aberto por vez.
 * Abrir um fecha o outro e rola a tela até o cabeçalho do que foi aberto.
 */
type SectionsContext = { open: string | null; setOpen: (id: string | null) => void };

const Ctx = createContext<SectionsContext | null>(null);

export function ClubSectionsProvider({ defaultOpen = null, children }: { defaultOpen?: string | null; children: ReactNode }) {
    const [open, setOpen] = useState<string | null>(defaultOpen);
    return <Ctx.Provider value={{ open, setOpen }}>{children}</Ctx.Provider>;
}

/** Tempo da animação de fechar/abrir do accordion (accordion-up/down: 0.2s). */
const ANIMATION_MS = 250;

/**
 * Itens dentro de um accordion (produtos, eventos): um aberto por vez.
 * Se outro estava aberto, depois de fechá-lo leva a tela até o item aberto quando ele saiu do topo.
 * O AccordionItem precisa do id `${idPrefix}${value}`.
 */
export function useSingleOpenItems(idPrefix: string) {
    const [value, setValue] = useState('');
    const current = useRef('');
    const onValueChange = useCallback((next: string) => {
        const prev = current.current;
        current.current = next;
        setValue(next);
        if (next && prev && prev !== next) {
            window.setTimeout(() => {
                const el = document.getElementById(`${idPrefix}${next}`);
                if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, ANIMATION_MS);
        }
    }, [idPrefix]);
    return { type: 'single' as const, collapsible: true, value, onValueChange };
}

/**
 * Props para um <Accordion type="single"> da página do clube e a ref para a rolagem.
 * Fora do ClubSectionsProvider (ex.: página do evento) funciona sozinho, como antes.
 */
export function useClubSection(id: string, defaultOpenAlone = false) {
    const ctx = useContext(Ctx);
    const [localOpen, setLocalOpen] = useState(defaultOpenAlone);
    const ref = useRef<HTMLDivElement>(null);
    const isOpen = ctx ? ctx.open === id : localOpen;

    const onValueChange = useCallback((value: string) => {
        const opening = value === id;
        if (!ctx) { setLocalOpen(opening); return; }
        const otherWasOpen = !!ctx.open && ctx.open !== id;
        ctx.setOpen(opening ? id : ctx.open === id ? null : ctx.open);
        // Outro accordion fechou: o conteúdo abaixo sobe, então leva a tela até o que abriu
        if (opening && otherWasOpen) {
            window.setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), ANIMATION_MS);
        }
    }, [ctx, id]);

    return {
        ref,
        accordionProps: { type: 'single' as const, collapsible: true, value: isOpen ? id : '', onValueChange },
    };
}
