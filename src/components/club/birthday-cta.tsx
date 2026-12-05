'use client';

import { useEffect, useState } from 'react';
import { Cake, ChevronRight } from 'lucide-react';
import { getBirthdayPath } from '@/lib/guest-list';
import { SectionHeading } from '@/components/club/section-heading';

/** Botão "Comemore seu aniversário" na página do clube, no padrão dos accordions (ícone à esquerda). */
export function BirthdayCta({ clubSlug }: { clubSlug: string }) {
    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);

    return (
        <a
            href={getBirthdayPath(clubSlug, hostname)}
            className="group flex w-full items-center justify-between gap-3 min-h-[94px] rounded-full bg-zinc-800 p-4 text-white transition-colors hover:bg-zinc-700 active:scale-[0.99]"
        >
            <SectionHeading icon={Cake} title="Comemore seu aniversário" hint="Crie sua lista e chame os amigos." />
            <ChevronRight className="h-4 w-4 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-0.5" />
        </a>
    );
}
