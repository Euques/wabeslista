'use client';

import { useRef, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { useIsMobile } from '@/hooks/use-mobile';

/**
 * Painel de edição do admin: no celular sobe de baixo (arrasta para fechar), com o botão
 * principal sempre visível no rodapé; no computador abre como janela no meio da tela.
 */
export function EditorPanel({ open, onOpenChange, title, children, footer }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: ReactNode;
    children: ReactNode;
    /** Botões do rodapé (ex.: Salvar) */
    footer?: ReactNode;
}) {
    const isMobile = useIsMobile();
    // Enquanto fecha (animação), continua mostrando o que estava aberto (o formulário já foi limpo)
    const last = useRef({ title, children, footer });
    if (open) last.current = { title, children, footer };
    else ({ title, children, footer } = last.current);

    if (isMobile) {
        return (
            <Drawer open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
                <DrawerContent className="max-h-[92dvh] rounded-t-3xl border-0 bg-zinc-950">
                    <DrawerHeader className="px-5 pb-2 pt-3 text-left">
                        <DrawerTitle className="text-lg font-black uppercase tracking-tight">{title}</DrawerTitle>
                    </DrawerHeader>
                    <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-4">{children}</div>
                    {footer && (
                        <DrawerFooter className="border-t border-white/10 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
                            {footer}
                        </DrawerFooter>
                    )}
                </DrawerContent>
            </Drawer>
        );
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                </DialogHeader>
                {children}
                {footer && <DialogFooter>{footer}</DialogFooter>}
            </DialogContent>
        </Dialog>
    );
}
