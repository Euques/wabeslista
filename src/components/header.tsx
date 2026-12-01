'use client';
import Link from 'next/link';
import { UserNav } from '@/components/user-nav';
import { ClubMenu } from '@/components/club/club-menu';
import { Button } from './ui/button';
import { useEffect, useState } from 'react';
import { isPlatformDomain, getClubUrl } from '@/lib/utils';

interface HeaderProps {
  title?: string;
  backUrl?: string;
  clubSlug?: string;
  clubCustomDomain?: string;
}

export function Header({ title, backUrl, clubSlug, clubCustomDomain }: HeaderProps) {
  const [isMainDomain, setIsMainDomain] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const hostname = window.location.hostname;
    setIsMainDomain(isPlatformDomain(hostname));
  }, []);

  // Determina para onde o link "Eventos" deve apontar
  const getEventsLink = () => {
    if (!mounted) return "/eventos";
    
    // Se estivermos em um domínio personalizado ou tivermos um slug de clube,
    // o link de eventos deve ser relativo ao clube.
    if (!isMainDomain) {
      return "/eventos";
    }
    
    if (clubSlug) {
      return `/clubes/${clubSlug}/eventos`;
    }

    return "/eventos";
  };

  return (
    <header className="py-4 bg-background">
      <div className="container mx-auto flex items-center justify-between px-4">
        <div className="flex items-center gap-6">
          <Link href={backUrl || "/"}>
            <div className="text-2xl font-bold tracking-wider text-white transition-opacity hover:opacity-80">
              {title || 'CLUB'}
            </div>
          </Link>
          <nav className="hidden md:flex items-center gap-4">
              <Link href={getEventsLink()}>
                  <Button variant="link" className="text-muted-foreground hover:text-white">Eventos</Button>
              </Link>
              {mounted && isMainDomain && !clubSlug && (
                <Link href="/clubes">
                    <Button variant="link" className="text-muted-foreground hover:text-white">Clubes</Button>
                </Link>
              )}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <UserNav />
          {/* Páginas de clube: menu com cliente / hostess / administrador */}
          {clubSlug && <ClubMenu clubSlug={clubSlug} />}
        </div>
      </div>
    </header>
  );
}
