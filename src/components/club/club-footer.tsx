'use client';

import { MapPin } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DashedDivider } from '@/components/club/menu-button';
import type { NightclubProfile } from '@/types';

/**
 * Linha de direitos no rodapé. Nas páginas de um clube (`clubName`), só o nome da casa
 * (white label, sem a marca da plataforma); fora delas, a assinatura da plataforma com link.
 */
export function WabesSignature({ className = '', clubName }: { className?: string; clubName?: string }) {
    const year = new Date().getFullYear();
    if (clubName?.trim()) {
        return (
            <p className={`text-center text-[10px] font-medium uppercase leading-relaxed tracking-[0.08em] text-zinc-500 ${className}`}>
                © {year} - {clubName.trim()} - TODOS OS DIREITOS RESERVADOS
            </p>
        );
    }
    return (
        <a
            href="https://wabes.com.br/"
            target="_blank"
            rel="noopener noreferrer"
            className={`block text-center text-[10px] font-medium uppercase leading-relaxed tracking-[0.08em] text-zinc-500 transition hover:text-zinc-400 ${className}`}
        >
            © {year} - CLUB BY WABES - TODOS OS DIREITOS RESERVADOS
        </a>
    );
}

/** Bloco do clube: foto, nome, endereço e "Como chegar" (rodapé do perfil e do menu). */
export function ClubFooterInfo({ club }: { club: Pick<NightclubProfile, 'name' | 'address' | 'location' | 'profilePictureUrl'> }) {
    const place = club.address || club.location;
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(club.address || `${club.name} ${club.location ?? ''}`)}`;

    return (
        <div className="flex flex-col items-center gap-3 text-center">
            <Avatar className="h-24 w-24">
                <AvatarImage src={club.profilePictureUrl} className="object-cover rounded-full animate-in fade-in duration-300" />
                <AvatarFallback className={club.profilePictureUrl ? 'bg-transparent' : 'bg-zinc-800 text-xl font-black'}>
                    {club.profilePictureUrl ? null : club.name.substring(0, 2).toUpperCase()}
                </AvatarFallback>
            </Avatar>
            <p className="text-lg font-bold uppercase tracking-[0.06em] text-white">{club.name}</p>
            {place && (
                <p className="max-w-xs text-xs uppercase leading-relaxed tracking-[0.06em] text-zinc-400">{place}</p>
            )}
            <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex h-11 items-center gap-2 rounded-full bg-card px-6 text-xs font-semibold uppercase tracking-[0.08em] text-white transition hover:bg-zinc-800 active:scale-95"
            >
                <MapPin className="h-4 w-4" strokeWidth={1.75} /> Como chegar
            </a>
        </div>
    );
}

/** Rodapé das páginas do clube: mesmo padrão do rodapé do menu. */
export function ClubFooter({ club, className = 'mt-12' }: { club: NightclubProfile; className?: string }) {
    return (
        <footer className={`bg-black ${className}`}>
            <div className="mx-auto max-w-md px-6 pb-10">
                <DashedDivider />
                <div className="pt-8">
                    <ClubFooterInfo club={club} />
                </div>
                <WabesSignature className="pt-8" clubName={club.name} />
            </div>
        </footer>
    );
}
