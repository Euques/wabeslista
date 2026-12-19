'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

/** "Sobre o evento": mostra as primeiras linhas e "Ler mais" (à direita) quando passa de 3 linhas. */
export function EventDescription({ text }: { text: string }) {
    const [open, setOpen] = useState(false);
    const [long, setLong] = useState(false);
    const ref = useRef<HTMLParagraphElement>(null);

    // Só mostra o botão se o texto passar das linhas visíveis
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const check = () => setLong(el.scrollHeight > el.clientHeight + 2);
        check();
        const ro = new ResizeObserver(check);
        ro.observe(el);
        return () => ro.disconnect();
    }, [text]);

    return (
        <div className="space-y-3">
            <h4 className="text-[10px] font-black uppercase tracking-[0.06em] text-zinc-400">Sobre o evento</h4>
            <p ref={ref} className={cn('whitespace-pre-wrap text-sm font-medium leading-relaxed text-zinc-300 sm:text-md', !open && 'line-clamp-3')}>
                {text}
            </p>
            {(long || open) && (
                <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
                    className="ml-auto flex w-fit items-center gap-1 text-xs font-bold uppercase tracking-[0.06em] text-white hover:text-zinc-300">
                    {open ? 'Ler menos' : 'Ler mais'}
                    <ChevronDown className={cn('h-4 w-4 transition-transform duration-200', open && 'rotate-180')} />
                </button>
            )}
        </div>
    );
}
