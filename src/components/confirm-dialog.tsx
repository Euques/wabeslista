'use client';

import { useEffect, useState } from 'react';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';

/**
 * Confirmação na própria página (no lugar da janela do navegador): funciona em qualquer
 * navegador, segue o visual do site e pode ser respondida por quem usa o site com ajuda de
 * um assistente (os botões são parte da página).
 *
 * Uso: if (!(await confirmAction({ title: 'Remover?', confirmText: 'Remover' }))) return;
 */

export type ConfirmOptions = {
    title: string;
    description?: string;
    /** Texto do botão de confirmar (padrão: "Confirmar") */
    confirmText?: string;
    /** Botão vermelho (remover, apagar) */
    destructive?: boolean;
};

type Request = ConfirmOptions & { resolve: (ok: boolean) => void };

let show: ((request: Request) => void) | null = null;

export function confirmAction(options: ConfirmOptions): Promise<boolean> {
    return new Promise(resolve => {
        if (!show) {
            // Sem a janela montada (não deve acontecer): não faz nada de irreversível
            resolve(false);
            return;
        }
        show({ ...options, resolve });
    });
}

/** Janela de confirmação do site (fica no layout principal). */
export function ConfirmDialogHost() {
    const [request, setRequest] = useState<Request | null>(null);

    useEffect(() => {
        show = next => setRequest(current => {
            current?.resolve(false);
            return next;
        });
        return () => { show = null; };
    }, []);

    const close = (ok: boolean) => {
        request?.resolve(ok);
        setRequest(null);
    };

    return (
        <AlertDialog open={!!request} onOpenChange={open => { if (!open) close(false); }}>
            <AlertDialogContent className="max-w-sm rounded-3xl">
                <AlertDialogHeader>
                    <AlertDialogTitle>{request?.title}</AlertDialogTitle>
                    {request?.description && <AlertDialogDescription>{request.description}</AlertDialogDescription>}
                </AlertDialogHeader>
                <AlertDialogFooter className="gap-2">
                    <AlertDialogCancel className="rounded-full" onClick={() => close(false)}>Cancelar</AlertDialogCancel>
                    <AlertDialogAction
                        className={cn('rounded-full', request?.destructive && 'bg-red-600 text-white hover:bg-red-700')}
                        onClick={() => close(true)}
                    >
                        {request?.confirmText || 'Confirmar'}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
