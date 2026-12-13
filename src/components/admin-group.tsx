'use client';

import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

/** Grupo que abre e fecha nas listas do painel (ex.: categoria do cardápio): nome, quantidade e os cards embaixo. */
export function AdminGroup({ title, icon: Icon, count, open, onOpenChange, children }: {
    title: string;
    icon?: LucideIcon;
    count: number;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    children: ReactNode;
}) {
    return (
        <Accordion type="single" collapsible value={open ? 'group' : ''} onValueChange={v => onOpenChange(v === 'group')}>
            <AccordionItem value="group" className="border-none">
                <AccordionTrigger className="min-h-[56px] rounded-2xl bg-card px-4 py-3 hover:no-underline data-[state=open]:bg-zinc-800">
                    <span className="flex min-w-0 flex-1 items-center gap-2 text-left">
                        {Icon && <Icon className="h-4 w-4 shrink-0" strokeWidth={2.25} />}
                        <span className="min-w-0 flex-1 truncate text-sm font-bold uppercase tracking-[0.04em]">{title}</span>
                        <span className="shrink-0 text-xs font-bold tabular-nums text-zinc-400">{count}</span>
                    </span>
                </AccordionTrigger>
                <AccordionContent className="space-y-2 pb-3 pt-2">{children}</AccordionContent>
            </AccordionItem>
        </Accordion>
    );
}
