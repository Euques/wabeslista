'use client';
import Link from 'next/link';
import { UserNav } from '@/components/user-nav';
import { Button } from './ui/button';
import { useEffect, useState } from 'react';
import { isPlatformDomain } from '@/lib/utils';

export function Header({ title }: { title?: string }) {
  const [isMainDomain, setIsMainDomain] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const hostname = window.location.hostname;
    setIsMainDomain(isPlatformDomain(hostname));
  }, []);

  return (
    <header className="py-4 bg-background">
      <div className="container mx-auto flex items-center justify-between px-4">
        <div className="flex items-center gap-6">
          <Link href="/">
            <div className="text-2xl font-bold tracking-wider text-white transition-opacity hover:opacity-80">
              {title || 'CLUB'}
            </div>
          </Link>
          <nav className="hidden md:flex items-center gap-4">
              <Link href="/eventos">
                  <Button variant="link" className="text-muted-foreground hover:text-white">Eventos</Button>
              </Link>
              {/* Oculta o link do diretório geral em domínios personalizados para manter o foco no clube */}
              {mounted && isMainDomain && (
                <Link href="/clubes">
                    <Button variant="link" className="text-muted-foreground hover:text-white">Clubes</Button>
                </Link>
              )}
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <UserNav />
        </div>
      </div>
    </header>
  );
}
