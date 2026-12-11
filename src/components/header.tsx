'use client';
import Link from 'next/link';
import { ClubMenu } from '@/components/club/club-menu';
import { Button } from './ui/button';
import { useEffect, useState } from 'react';
import { doc } from 'firebase/firestore';
import { isPlatformDomain, getClubUrl } from '@/lib/utils';
import { useDoc, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import type { NightclubProfile } from '@/types';
import { isHostessAccount } from '@/lib/staff';
import { useManagedClub } from '@/hooks/use-managed-club';

interface HeaderProps {
  title?: string;
  /** Logo com o nome da casa: aparece no lugar do título, na altura do cabeçalho. */
  titleImage?: string;
  backUrl?: string;
  clubSlug?: string;
  clubCustomDomain?: string;
}

export function Header({ title, titleImage, backUrl, clubSlug, clubCustomDomain }: HeaderProps) {
  const [isMainDomain, setIsMainDomain] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const hostname = window.location.hostname;
    setIsMainDomain(isPlatformDomain(hostname));
  }, []);

  // Logado como dono de clube (fora das páginas de um clube): marca, links e menu levam ao perfil da casa
  const { user } = useUser();
  const firestore = useFirestore();
  // Casa ativa que a conta administra (fora das páginas de um clube)
  const { club: managedClub } = useManagedClub();
  const ownClub = clubSlug || !user || isHostessAccount(user.email) ? null : managedClub;
  const ownSlug = !clubSlug && ownClub?.slug ? ownClub.slug : undefined;
  const ownClubLink = ownClub?.slug
    ? getClubUrl(ownClub, mounted ? window.location.hostname : undefined)
    : undefined;
  const brandTitle = title || (ownSlug && ownClub?.name ? ownClub.name.toUpperCase() : 'CLUB');
  const brandImage = titleImage || (!title && ownSlug ? ownClub?.headerLogoUrl : undefined);
  // Nas páginas de um clube, o nome no topo volta ao perfil da casa (não à home da plataforma)
  const pageClubLink = clubSlug
    ? getClubUrl({ slug: clubSlug, customDomain: clubCustomDomain }, mounted ? window.location.hostname : undefined)
    : undefined;
  const brandHref = backUrl || pageClubLink || (ownSlug ? ownClubLink : undefined) || '/';
  const menuSlug = clubSlug || ownSlug;

  // Determina para onde o link "Eventos" deve apontar
  const getEventsLink = () => {
    if (!mounted) return "/eventos";
    
    // Se estivermos em um domínio personalizado ou tivermos um slug de clube,
    // o link de eventos deve ser relativo ao clube.
    if (!isMainDomain) {
      return "/eventos";
    }
    
    if (menuSlug) {
      return `/${menuSlug}/eventos`;
    }

    return "/eventos";
  };

  return (
    <header className="py-4 bg-background">
      <div className="container mx-auto flex items-center justify-between px-4">
        <div className="flex items-center gap-6">
          <Link href={brandHref} className="min-w-0">
            {brandImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={brandImage} alt={brandTitle} className="block h-6 w-auto max-w-[45vw] object-contain object-left transition-opacity hover:opacity-80" />
            ) : (
              <div className="truncate text-2xl font-bold tracking-wider text-white transition-opacity hover:opacity-80">
                {brandTitle}
              </div>
            )}
          </Link>
          <nav className="hidden md:flex items-center gap-4">
              <Link href={getEventsLink()}>
                  <Button variant="link" className="text-muted-foreground hover:text-white">Eventos</Button>
              </Link>
              {mounted && isMainDomain && !menuSlug && (
                <Link href="/clubes">
                    <Button variant="link" className="text-muted-foreground hover:text-white">Clubes</Button>
                </Link>
              )}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          {/* Menu único: cliente do clube, hostess, administrador e sair */}
          <ClubMenu clubSlug={menuSlug} />
        </div>
      </div>
    </header>
  );
}
