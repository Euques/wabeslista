'use client';

import React from 'react';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

type Variant = 'default' | 'outline' | 'solid';

const variants: Record<Variant, string> = {
    // Fundo grafite discreto (padrão das listas de ações)
    default: 'bg-zinc-900 border border-white/[0.06] text-white hover:bg-zinc-800 hover:border-white/10',
    // Só contorno, para ações secundárias
    outline: 'bg-transparent border border-white/20 text-white hover:bg-white/[0.06] hover:border-white/40',
    // Destaque: a ação principal da tela
    solid: 'bg-white border border-white text-black hover:bg-zinc-200',
};

interface MenuButtonProps {
    label: React.ReactNode;
    /** Ícone à direita (padrão: seta). */
    icon?: LucideIcon;
    href?: string;
    onClick?: (e: React.MouseEvent) => void;
    /** Abre em outra aba (links externos: mapa, WhatsApp, Instagram). */
    external?: boolean;
    variant?: Variant;
    /** Texto pequeno abaixo do rótulo. */
    hint?: React.ReactNode;
    disabled?: boolean;
    size?: 'md' | 'sm';
    /** "submit" para enviar formulários. */
    type?: 'button' | 'submit';
    className?: string;
}

/**
 * Botão "pílula" sóbrio: rótulo em caixa alta à esquerda e ícone à direita.
 * Área de toque grande (56px) e resposta visual ao tocar.
 */
export function MenuButton({
    label,
    icon: Icon = ChevronRight,
    href,
    onClick,
    external,
    variant = 'default',
    hint,
    disabled,
    size = 'md',
    type = 'button',
    className,
}: MenuButtonProps) {
    const classes = cn(
        'group flex w-full items-center justify-between rounded-full text-left',
        size === 'md' ? 'gap-4' : 'gap-2',
        'transition-[background-color,border-color,transform] duration-150 active:scale-[0.98]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-2 focus-visible:ring-offset-black',
        size === 'md' ? 'min-h-[56px] px-6 py-3' : 'min-h-[48px] px-4 py-2.5',
        variants[variant],
        disabled && 'pointer-events-none opacity-40',
        className,
    );

    const content = (
        <>
            <span className="min-w-0">
                <span className={cn('block truncate font-semibold uppercase', size === 'md' ? 'text-[13px] tracking-[0.14em]' : 'text-[11px] tracking-[0.06em]')}>
                    {label}
                </span>
                {hint && (
                    <span className={cn('mt-0.5 block truncate text-[11px] normal-case tracking-normal', variant === 'solid' ? 'text-black/60' : 'text-zinc-400')}>
                        {hint}
                    </span>
                )}
            </span>
            <Icon
                className={cn(
                    'shrink-0 transition-transform duration-150 group-hover:translate-x-0.5',
                    size === 'md' ? 'h-5 w-5' : 'h-4 w-4',
                    variant === 'solid' ? 'text-black' : 'text-zinc-300',
                )}
                strokeWidth={1.75}
            />
        </>
    );

    if (href && !disabled) {
        return (
            <a
                href={href}
                onClick={onClick}
                className={classes}
                {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            >
                {content}
            </a>
        );
    }
    return (
        <button type={type} onClick={onClick} disabled={disabled} className={classes}>
            {content}
        </button>
    );
}

/** Divisor tracejado entre seções. */
export function DashedDivider({ className }: { className?: string }) {
    return <div className={cn('border-t border-dashed border-white/15', className)} />;
}

/** Título centralizado de seção ("ÁREA DO CLIENTE"). */
export function SectionTitle({ children, className }: { children: React.ReactNode; className?: string }) {
    return (
        <p className={cn('text-center text-xs font-medium uppercase tracking-[0.22em] text-zinc-500', className)}>
            {children}
        </p>
    );
}
