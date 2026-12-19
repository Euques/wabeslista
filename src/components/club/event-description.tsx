'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

/** "Sobre o evento" no card cinza: mostra as primeiras linhas e "Mostrar mais" quando o texto é longo. */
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
        <div className="space-y-3 rounded-3xl bg-card p-5">
            <h4 className="text-[10px] font-black uppercase tracking-[0.06em] text-zinc-400">Sobre o evento</h4>
            <p ref={ref} className={cn('whitespace-pre-wrap text-sm font-medium leading-relaxed text-zinc-300 sm:text-md', !open && 'line-clamp-5')}>
                {text}
            </p>
            {(long || open) && (
                <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
                    className="flex items-center gap-1 text-xs font-bold uppercase tracking-[0.06em] text-white hover:text-zinc-300">
                    {open ? 'Mostrar menos' : 'Mostrar mais'}
                    <ChevronDown className={cn('h-4 w-4 transition-transform duration-200', open && 'rotate-180')} />
                </button>
            )}
        </div>
    );
}
