'use client';

import { ArrowDown, ArrowUp, Pencil } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Setas de ordem na lateral do cartão (uma em cima da outra). */
export function ReorderArrows({ onUp, onDown, canUp, canDown, label = '' }: {
    onUp: () => void;
    onDown: () => void;
    canUp: boolean;
    canDown: boolean;
    /** Complemento do nome dos botões (ex.: "promoção") */
    label?: string;
}) {
    const btn = 'flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 transition hover:bg-white/10 active:scale-95 disabled:pointer-events-none disabled:opacity-25';
    return (
        <div className="flex shrink-0 flex-col items-center gap-1">
            <button type="button" className={btn} onClick={onUp} disabled={!canUp} aria-label={`Subir ${label}`.trim()}><ArrowUp className="h-4 w-4" /></button>
            <button type="button" className={btn} onClick={onDown} disabled={!canDown} aria-label={`Descer ${label}`.trim()}><ArrowDown className="h-4 w-4" /></button>
        </div>
    );
}

/** Botão "Editar" (ícone e palavra), cinza claro. */
export function EditButton({ onClick, label = 'Editar', className }: { onClick: () => void; label?: string; className?: string }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={label}
            className={cn('flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-zinc-700 px-4 text-[11px] font-bold uppercase tracking-[0.06em] text-white transition hover:bg-zinc-600 active:scale-95', className)}
        >
            <Pencil className="h-3.5 w-3.5" strokeWidth={2.5} /> Editar
        </button>
    );
}

/** Botão "Remover" dentro do painel de edição (abaixo do salvar). */
export function RemoveButton({ onClick, label, disabled }: { onClick: () => void; label: string; disabled?: boolean }) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            className="h-11 w-full rounded-full text-xs font-bold uppercase tracking-[0.06em] text-red-500 transition hover:bg-red-500/10 disabled:opacity-50"
        >
            {label}
        </button>
    );
}
