'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Maximize, Minimize } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Flyer do evento: fechado mostra um recorte quadrado com degradê da cor do card na base;
 * o botão (ou um toque na imagem) expande para o flyer inteiro.
 * Flyers que já cabem no quadrado aparecem inteiros, sem botão.
 * `fade="black"`: degradê preto, para quando o flyer fica direto no fundo da página (página do evento).
 */
export function ExpandableFlyer({ src, alt, fade = 'card', className, priority = false }: {
    src: string;
    alt: string;
    fade?: 'card' | 'black';
    className?: string;
    priority?: boolean;
}) {
    const [expanded, setExpanded] = useState(false);
    const [isTall, setIsTall] = useState(false);

    const collapsed = isTall && !expanded;
    const toggle = () => isTall && setExpanded(v => !v);

    return (
        <div
            className={cn(
                'relative w-full overflow-hidden rounded-2xl',
                fade === 'black' ? 'bg-black' : 'bg-zinc-800',
                collapsed && 'aspect-square',
                isTall && 'cursor-pointer',
                className,
            )}
            onClick={toggle}
        >
            <Image
                src={src}
                alt={alt}
                width={1080}
                height={1350}
                sizes="(max-width: 768px) 100vw, 600px"
                className="h-auto w-full"
                priority={priority}
                onLoad={(e) => {
                    const img = e.currentTarget;
                    setIsTall(img.naturalHeight > img.naturalWidth * 1.05);
                }}
            />

            {collapsed && (
                <div className={cn(
                    'pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t to-transparent',
                    fade === 'black' ? 'from-black via-black/60' : 'from-card via-card/60',
                )} />
            )}

            {isTall && (
                <button
                    type="button"
                    aria-label={expanded ? 'Recolher flyer' : 'Ver flyer inteiro'}
                    onClick={(e) => { e.stopPropagation(); toggle(); }}
                    className="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition hover:bg-black/80 active:scale-95"
                >
                    {expanded ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
                </button>
            )}
        </div>
    );
}
