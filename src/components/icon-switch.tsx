'use client';

import type { LucideIcon } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

/** Chave liga/desliga com ícone no lugar do texto (cabe no celular); o nome fica para leitores de tela e na dica. */
export function IconSwitch({ icon: Icon, label, checked, onChange, className }: {
    icon: LucideIcon;
    label: string;
    checked: boolean;
    onChange: (v: boolean) => void;
    className?: string;
}) {
    return (
        <label title={label} className={cn('flex cursor-pointer items-center gap-1.5 text-zinc-300', className)}>
            <Switch
                checked={checked}
                onCheckedChange={onChange}
                aria-label={label}
                className="data-[state=checked]:bg-zinc-300 data-[state=unchecked]:bg-zinc-700"
            />
            <Icon className={cn('h-4 w-4', checked ? 'text-zinc-300' : 'text-zinc-500')} strokeWidth={2.25} aria-hidden />
        </label>
    );
}
