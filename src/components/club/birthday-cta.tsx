'use client';

import { useEffect, useState } from 'react';
import { Cake, ChevronRight } from 'lucide-react';
import { getBirthdayPath } from '@/lib/guest-list';

/** Botão "Comemore seu aniversário" na página do clube, no padrão dos accordions (ícone à esquerda). */
export function BirthdayCta({ clubSlug }: { clubSlug: string }) {
    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);

    return (
        <a
            href={getBirthdayPath(clubSlug, hostname)}
            className="group flex w-full items-center justify-between gap-3 rounded-lg bg-zinc-800 p-4 text-white transition-colors hover:bg-zinc-700 active:scale-[0.99]"
        >
            <div className="flex items-center gap-3">
                <Cake className="h-5 w-5 shrink-0" />
                <div className="text-left">
                    <span className="font-semibold text-md uppercase">Comemore seu aniversário</span>
                    <p className="text-xs text-muted-foreground font-normal">Crie sua lista com foto e chame os amigos.</p>
                </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-0.5" />
        </a>
    );
}
