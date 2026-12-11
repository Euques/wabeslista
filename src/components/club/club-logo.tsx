'use client';

import { useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

/**
 * Logo da casa no topo da página: enquanto a foto carrega não aparece nada (nem um círculo
 * vazio); quando carrega, o círculo inteiro (aro + foto) entra junto, com fade e leve zoom.
 */
export function ClubLogo({ src, name, className }: { src?: string; name: string; className?: string }) {
    const [loaded, setLoaded] = useState(false);
    // Sem foto: as iniciais aparecem na hora
    const show = !src || loaded;
    return (
        <Avatar
            className={cn(
                'h-32 w-32 rounded-full shadow-xl ring-4 ring-white/20',
                show ? 'animate-in fade-in zoom-in-90 duration-500 ease-out' : 'opacity-0',
                className,
            )}
        >
            {src && (
                <AvatarImage
                    src={src}
                    alt={name}
                    className="object-cover rounded-full"
                    onLoadingStatusChange={status => { if (status === 'loaded' || status === 'error') setLoaded(true); }}
                />
            )}
            <AvatarFallback className="bg-zinc-800 text-2xl font-black">{name.substring(0, 2).toUpperCase()}</AvatarFallback>
        </Avatar>
    );
}
