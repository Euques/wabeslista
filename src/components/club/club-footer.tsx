'use client';

import { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DashedDivider } from '@/components/club/menu-button';
import type { NightclubProfile } from '@/types';
import { getClubPagePath } from '@/lib/guest-list';

/**
 * Linha de direitos no rodapé: sempre a assinatura da plataforma ("CLUB BY WABES", ano atual,
 * com link para wabes.com.br), em todas as páginas, no endereço da plataforma ou no domínio próprio da casa.
 * (`clubName` ficou só por compatibilidade: o nome da casa já aparece no bloco do rodapé.)
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function WabesSignature({ className = '', clubName }: { className?: string; clubName?: string }) {
    const year = new Date().getFullYear();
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

/** Bloco do clube: logo do topo (se a casa usa um; senão a foto redonda), nome, endereço e "Como chegar". */
export function ClubFooterInfo({ club, hideDirections = false }: { hideDirections?: boolean; club: Pick<NightclubProfile, 'name' | 'address' | 'location' | 'profilePictureUrl' | 'headerLogoUrl'> & { slug?: string } }) {
    // Logo leva ao perfil da casa (no domínio da plataforma "/slug"; no domínio próprio, "/")
    const [hostname, setHostname] = useState<string>();
    useEffect(() => setHostname(window.location.hostname), []);
    const profileHref = club.slug ? getClubPagePath(club.slug, '', hostname) : undefined;
    const place = club.address || club.location;
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(club.address || `${club.name} ${club.location ?? ''}`)}`;

    return (
        <div className="flex flex-col items-center gap-3 text-center">
            <a href={profileHref} aria-label={`Perfil do ${club.name}`} className={`inline-flex rounded-full transition-opacity hover:opacity-80 ${profileHref ? '' : 'pointer-events-none'}`}>
            {club.headerLogoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={club.headerLogoUrl} alt={club.name} className={`mb-3 w-auto object-contain ${hideDirections ? 'h-9 max-w-[150px]' : 'h-7 max-w-[110px]'} animate-in fade-in duration-300`} />
            ) : (
            <Avatar className="h-24 w-24">
                <AvatarImage src={club.profilePictureUrl} className="object-cover rounded-full animate-in fade-in duration-300" />
                <AvatarFallback className={club.profilePictureUrl ? 'bg-transparent' : 'bg-zinc-800 text-xl font-black'}>
                    {club.profilePictureUrl ? null : club.name.substring(0, 2).toUpperCase()}
                </AvatarFallback>
            </Avatar>
            )}
            </a>
            {/* Com o logo do topo, o logo já diz o nome */}
            {!club.headerLogoUrl && <p className="text-lg font-bold uppercase tracking-[0.06em] text-white">{club.name}</p>}
            {place && (
                <p className="max-w-xs text-xs uppercase leading-relaxed tracking-[0.06em] text-zinc-400">{place}</p>
            )}
            {!hideDirections && <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex h-11 items-center gap-2 rounded-full bg-card px-6 text-xs font-semibold uppercase tracking-[0.08em] text-white transition hover:bg-zinc-800 active:scale-95"
            >
                <MapPin className="h-4 w-4" strokeWidth={1.75} /> Como chegar
            </a>}
        </div>
    );
}

/** Rodapé das páginas do clube: mesmo padrão do rodapé do menu. */
export function ClubFooter({ club, className = 'mt-12', hideDirections }: {
    club: NightclubProfile;
    className?: string;
    /** Na página da casa, o "Como chegar" já está logo acima */
    hideDirections?: boolean;
}) {
    return (
        <footer className={`${hideDirections ? '' : 'bg-black'} ${className}`}>
            <div className="mx-auto max-w-md px-6 pb-10">
                {!hideDirections && <DashedDivider />}
                <div className={hideDirections ? 'pt-2' : 'pt-8'}>
                    <ClubFooterInfo club={club} hideDirections={hideDirections} />
                </div>
                <WabesSignature className="pt-8" clubName={club.name} />
            </div>
        </footer>
    );
}
