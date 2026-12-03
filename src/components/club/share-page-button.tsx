'use client';

import { Share2 } from 'lucide-react';
import { MenuButton } from '@/components/club/menu-button';
import { useToast } from '@/hooks/use-toast';

/** Compartilha o link da página atual (no celular abre o compartilhar do aparelho; no computador copia o link). */
export function SharePageButton({ label = 'Compartilhar', title, text }: { label?: string; title: string; text?: string }) {
    const { toast } = useToast();

    const handleShare = async () => {
        const url = window.location.href;
        try {
            if (navigator.share) {
                await navigator.share({ title, text, url });
                return;
            }
        } catch (e) {
            if ((e as Error)?.name === 'AbortError') return;
        }
        try {
            await navigator.clipboard.writeText(url);
            toast({ title: 'Link copiado!', description: 'Agora é só colar e enviar.' });
        } catch {}
    };

    return <MenuButton label={label} icon={Share2} onClick={handleShare} />;
}
