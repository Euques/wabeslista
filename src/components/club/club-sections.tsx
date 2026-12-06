'use client';

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

/**
 * Accordions da página do clube (Agenda, Cardápio, Veja mais, Sobre): um aberto por vez.
 * Abrir um fecha o outro e leva a tela, de forma suave, até o cabeçalho do que foi aberto.
 */
type SectionsContext = { open: string | null; setOpen: (id: string | null) => void };

const Ctx = createContext<SectionsContext | null>(null);

export function ClubSectionsProvider({ defaultOpen = null, children }: { defaultOpen?: string | null; children: ReactNode }) {
    const [open, setOpen] = useState<string | null>(defaultOpen);
    return <Ctx.Provider value={{ open, setOpen }}>{children}</Ctx.Provider>;
}

/** Duração da animação de abrir/fechar (igual a accordion-up/down no tailwind.config). */
export const ACCORDION_ANIMATION_MS = 300;
/** Distância do topo da tela onde o item aberto para. */
const TOP_GAP = 16;

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/**
 * Leva o elemento até o topo da tela acompanhando a animação do accordion, quadro a quadro:
 * enquanto o item de cima fecha (e a página "encolhe"), a rolagem compensa ao mesmo tempo,
 * então o item aberto desliza suave até o topo, sem tranco.
 */
function glideToTop(getEl: () => HTMLElement | null) {
    const el = getEl();
    if (!el) return;
    const startTop = el.getBoundingClientRect().top;
    // O relógio começa no primeiro quadro desenhado: se a página demorar para montar o conteúdo
    // (ex.: dezenas de produtos), a rolagem não "pula" a animação
    let start = 0;
    const duration = ACCORDION_ANIMATION_MS + 60;
    // A "ancoragem de rolagem" do navegador brigaria com a compensação: desliga durante a animação
    const root = document.documentElement;
    const previousAnchor = root.style.overflowAnchor;
    root.style.overflowAnchor = 'none';

    const step = () => {
        // performance.now() e não o horário do quadro: depois de uma montagem demorada, o primeiro
        // quadro chega com um horário antigo e a animação "pularia" quase até o fim
        const now = performance.now();
        const node = getEl();
        if (!node) { root.style.overflowAnchor = previousAnchor; return; }
        if (!start) start = now;
        const t = Math.min(1, (now - start) / duration);
        const desiredTop = startTop + (TOP_GAP - startTop) * easeInOut(t);
        const currentTop = node.getBoundingClientRect().top;
        window.scrollBy(0, currentTop - desiredTop);
        if (t < 1) requestAnimationFrame(step);
        else root.style.overflowAnchor = previousAnchor;
    };
    requestAnimationFrame(step);
}

/**
 * Itens dentro de um accordion (produtos, eventos): um aberto por vez.
 * Se outro estava aberto, o item aberto desliza até o topo junto com a animação.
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
            glideToTop(() => document.getElementById(`${idPrefix}${next}`));
        }
    }, [idPrefix]);
    return { type: 'single' as const, collapsible: true, value, onValueChange };
}

/**
 * Props para um <Accordion type="single"> da página do clube e a ref para a rolagem.
 * Fora do ClubSectionsProvider (ex.: página do evento) funciona sozinho, como antes.
 */
export function useClubSection(id: string, defaultOpenAlone = false, alwaysAlignOnOpen = false) {
    const ctx = useContext(Ctx);
    const [localOpen, setLocalOpen] = useState(defaultOpenAlone);
    const ref = useRef<HTMLDivElement>(null);
    const isOpen = ctx ? ctx.open === id : localOpen;
    // Só anima o recuo do conteúdo depois que a pessoa mexe no accordion (não ao carregar a página já aberto)
    // (também quando ele fecha porque outro abriu)
    const firstOpenState = useRef(isOpen);
    const changedOnce = useRef(false);
    if (isOpen !== firstOpenState.current) changedOnce.current = true;
    const touched = changedOnce.current;

    const onValueChange = useCallback((value: string) => {
        const opening = value === id;
        if (!ctx) { setLocalOpen(opening); return; }
        const otherWasOpen = !!ctx.open && ctx.open !== id;
        ctx.setOpen(opening ? id : ctx.open === id ? null : ctx.open);
        // Outro accordion fechou (ou alwaysAlignOnOpen): o aberto desliza até o topo junto com a animação
        if (opening && (otherWasOpen || alwaysAlignOnOpen)) glideToTop(() => ref.current);
    }, [ctx, id, alwaysAlignOnOpen]);

    return {
        ref,
        /**
         * Para o AccordionContent (o AccordionItem precisa da classe "group/section").
         * No celular o accordion aberto ganha 16px de cada lado (-mx-4); o recuo do conteúdo
         * acompanha no mesmo ritmo, então só o fundo e o título se expandem, não os cards.
         */
        contentPadClass: touched
            ? 'max-sm:group-data-[state=open]/section:animate-section-pad-in max-sm:group-data-[state=closed]/section:animate-section-pad-out'
            : '',
        accordionProps: { type: 'single' as const, collapsible: true, value: isOpen ? id : '', onValueChange },
    };
}
