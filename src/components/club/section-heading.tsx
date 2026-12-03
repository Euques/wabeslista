import type { LucideIcon } from 'lucide-react';

/**
 * Cabeçalho padrão dos accordions/botões do perfil do clube:
 * ícone numa caixa de tamanho fixo (todos alinhados na mesma coluna), título e dica.
 */
export function SectionHeading({ icon: Icon, title, hint }: { icon: LucideIcon; title: string; hint?: string }) {
    return (
        <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center">
                <Icon className="h-6 w-6 text-white" strokeWidth={1.75} />
            </span>
            <span className="min-w-0 text-left">
                <span className="block text-[14px] font-semibold uppercase leading-tight text-white">{title}</span>
                {hint && <span className="mt-0.5 block truncate text-xs font-normal normal-case text-muted-foreground">{hint}</span>}
            </span>
        </div>
    );
}
