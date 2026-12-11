'use client';

import { ListChecks } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { cn } from '@/lib/utils';

/**
 * Opções do produto (ex.: sabores da caipirinha) num card-accordion discreto, igual ao das
 * promoções no evento: fechado mostra "N opções"; aberto, uma opção por linha.
 */
export function ProductOptions({ options, className }: { options?: string[]; className?: string }) {
    if (!options?.length) return null;
    return (
        // Accordion próprio: abrir as opções não fecha o produto
        <Accordion type="single" collapsible className={className}>
            <AccordionItem value="opcoes" className="select-none overflow-hidden rounded-2xl border border-solid border-white/20 bg-card">
                <AccordionTrigger className="px-4 py-3.5 text-zinc-400 hover:no-underline">
                    <span className="flex min-w-0 flex-1 items-center gap-2 text-left">
                        <ListChecks className="h-4 w-4 shrink-0 text-white" strokeWidth={2} />
                        <span className="truncate text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-300">
                            {options.length} {options.length === 1 ? 'opção' : 'opções'}
                        </span>
                    </span>
                </AccordionTrigger>
                <AccordionContent className="p-0">
                    <ul className="divide-y divide-white/10 border-t border-white/10 px-4">
                        {options.map(o => (
                            <li key={o} className="py-3 text-sm uppercase tracking-[0.06em] text-white">{o}</li>
                        ))}
                    </ul>
                </AccordionContent>
            </AccordionItem>
        </Accordion>
    );
}

/** Linha discreta no card fechado: "3 opções". */
export function ProductOptionsCount({ options, className }: { options?: string[]; className?: string }) {
    if (!options?.length) return null;
    return (
        <span className={cn('block truncate text-[11px] font-semibold uppercase tracking-[0.06em] text-zinc-400', className)}>
            {options.length} {options.length === 1 ? 'opção' : 'opções'}
        </span>
    );
}
