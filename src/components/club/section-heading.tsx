import type { LucideIcon } from 'lucide-react';

/**
 * Bolinha vermelha com a quantidade de itens no cabeçalho de um accordion.
 * Só aparece com o accordion fechado (o AccordionTrigger precisa da classe "group").
 */
export function SectionCountBadge({ count }: { count: number }) {
    return (
        <span className="flex h-7 min-w-[28px] shrink-0 items-center justify-center rounded-full bg-red-600 px-2 text-[11px] font-bold text-white group-data-[state=open]:hidden">
            {count}
        </span>
    );
}

/**
 * Cabeçalho padrão dos accordions/botões do perfil do clube:
 * ícone numa caixa de tamanho fixo (todos alinhados na mesma coluna), título e dica.
 */
export function SectionHeading({ icon: Icon, title, hint }: { icon: LucideIcon; title: string; hint?: string }) {
    return (
        <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center">
                <Icon className="h-7 w-7 text-white" strokeWidth={1.75} />
            </span>
            <span className="min-w-0 text-left">
                <span className="block text-[14px] font-semibold uppercase leading-tight text-white">{title}</span>
                {hint && <span className="mt-0.5 block truncate text-xs font-normal normal-case text-muted-foreground">{hint}</span>}
            </span>
        </div>
    );
}
