'use client';

import { useCallback, useEffect, useState } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ClubAboutAction, ClubAboutFact } from '@/types';

/** Slide com as fotos da casa (passa sozinho; arrasta para os lados). */
export function AboutGallery({ photos, name, cover = false }: { photos: string[]; name: string; cover?: boolean }) {
    const [ref, api] = useEmblaCarousel({ loop: photos.length > 1 }, photos.length > 1 ? [Autoplay({ delay: 4000, stopOnInteraction: true })] : []);
    const [index, setIndex] = useState(0);
    const onSelect = useCallback(() => api && setIndex(api.selectedScrollSnap()), [api]);
    useEffect(() => {
        if (!api) return;
        onSelect();
        api.on('select', onSelect);
        return () => { api.off('select', onSelect); };
    }, [api, onSelect]);

    const dots = photos.length > 1 && (
        <div className={cn('flex justify-center gap-1.5', cover && 'pt-1')}>
            {photos.map((_, i) => (
                <button key={i} type="button" aria-label={`Foto ${i + 1}`} onClick={() => api?.scrollTo(i)}
                    className={cn('h-1.5 rounded-full transition-all', i === index ? 'w-5 bg-white' : cover ? 'w-1.5 bg-white/40' : 'w-1.5 bg-zinc-600')} />
            ))}
        </div>
    );

    // Capa: de ponta a ponta no topo do card, escurecida em cima (título) e com degradê curto embaixo
    if (cover) return (
        <div>
        <div className="relative">
            <div ref={ref} className="overflow-hidden">
                <div className="flex">
                    {photos.map((src, i) => (
                        <div key={src + i} className="min-w-0 flex-[0_0_100%]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={src} alt={`${name} — foto ${i + 1}`} loading={i === 0 ? 'eager' : 'lazy'} className="aspect-[4/3] w-full bg-zinc-800 object-cover" />
                        </div>
                    ))}
                </div>
            </div>
            <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/70 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-card to-transparent" />
        </div>
        {dots}
        </div>
    );

    return (
        <div className="space-y-3">
            <div ref={ref} className="overflow-hidden rounded-2xl">
                <div className="flex">
                    {photos.map((src, i) => (
                        <div key={src + i} className="min-w-0 flex-[0_0_100%]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={src} alt={`${name} — foto ${i + 1}`} loading={i === 0 ? 'eager' : 'lazy'} className="aspect-[4/3] w-full bg-zinc-800 object-cover" />
                        </div>
                    ))}
                </div>
            </div>
            {photos.length > 1 && (
                <div className="flex justify-center gap-1.5">
                    {photos.map((_, i) => (
                        <button key={i} type="button" aria-label={`Foto ${i + 1}`} onClick={() => api?.scrollTo(i)}
                            className={cn('h-1.5 rounded-full transition-all', i === index ? 'w-5 bg-white' : 'w-1.5 bg-zinc-600')} />
                    ))}
                </div>
            )}
        </div>
    );
}

/** Botões institucionais (Locação, Confraternização, Parcerias...). */
export function AboutActions({ actions }: { actions: (ClubAboutAction & { href: string })[] }) {
    return (
        // Um por linha: nomes longos (ex.: Confraternização) cabem inteiros no celular
        <div className="grid gap-2">
            {actions.map((a, i) => (
                <a key={a.id || i} href={a.href} target="_blank" rel="noopener noreferrer"
                    className="flex h-12 min-w-0 items-center justify-between gap-3 rounded-full bg-zinc-800 pl-5 pr-4 text-xs font-bold uppercase tracking-[0.08em] text-white transition hover:bg-zinc-700 active:scale-[0.98]">
                    <span className="truncate">{a.label}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" />
                </a>
            ))}
        </div>
    );
}

/** Dados da casa (Capacidade, Fundada em...). */
export function AboutFacts({ facts }: { facts: ClubAboutFact[] }) {
    const [open, setOpen] = useState(false);
    const names = facts.slice(0, 3).map(f => f.label.toLowerCase()).join(', ');
    const hint = facts.length > 3 ? `${names} e mais.` : `${names}.`;
    return (
        // Fechado por padrão: título e dica; abre a lista (nome em cima, valor embaixo)
        <div className="rounded-3xl bg-zinc-800/60 text-left">
            <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="flex w-full items-center gap-3 px-4 py-4 text-left">
                <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold uppercase tracking-[0.04em] text-white">Informações da casa</span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground first-letter:uppercase">{hint}</span>
                </span>
                <ChevronDown className={cn('h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200', open && 'rotate-180')} />
            </button>
            {open && (
                <dl className="divide-y divide-zinc-700/50 px-4 pb-2">
                    {facts.map((f, i) => (
                        <div key={f.label + i} className="min-w-0 py-3">
                            <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">{f.label}</dt>
                            <dd className="mt-1 break-words text-sm text-white">{f.value}</dd>
                        </div>
                    ))}
                </dl>
            )}
        </div>
    );
}
