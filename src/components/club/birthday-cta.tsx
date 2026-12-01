'use client';

import { useEffect, useState } from 'react';
import { Cake, ChevronRight } from 'lucide-react';
import { getBirthdayPath } from '@/lib/guest-list';

/** Card "Comemorar aniversário" na página do clube. */
export function BirthdayCta({ clubSlug }: { clubSlug: string }) {
    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);

    return (
        <a href={getBirthdayPath(clubSlug, hostname)} className="block group">
            <div className="relative overflow-hidden rounded-[2rem] border border-pink-400/30 bg-gradient-to-r from-pink-600/30 via-fuchsia-600/20 to-purple-700/30 p-6 flex items-center gap-5 transition-transform duration-300 group-hover:scale-[1.01]">
                <div className="h-14 w-14 shrink-0 rounded-2xl bg-pink-500 flex items-center justify-center shadow-lg shadow-pink-500/30">
                    <Cake className="w-7 h-7 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                    <p className="text-lg sm:text-xl font-black uppercase tracking-tighter leading-tight">Comemore seu aniversário aqui</p>
                    <p className="text-xs text-white/70 mt-1">Crie sua lista com foto e mande o link para os amigos.</p>
                </div>
                <ChevronRight className="w-6 h-6 text-white/70 shrink-0" />
            </div>
        </a>
    );
}
