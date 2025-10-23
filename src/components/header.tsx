'use client';
import Link from 'next/link';
import Image from 'next/image';
import { UserNav } from '@/components/user-nav';
import { Button } from './ui/button';

export function Header() {
  return (
    <header className="py-4 bg-background">
      <div className="container mx-auto flex items-center justify-between px-4">
        <div className="flex items-center gap-6">
          <Link href="/">
            <Image 
                src="/logo.png" 
                alt="Logo GoDJ" 
                width={100} 
                height={33}
                priority
                className="transition-opacity hover:opacity-80"
                style={{ height: 'auto', width: 'auto' }}
            />
          </Link>
          <nav className="hidden md:flex items-center gap-4">
              <Link href="/eventos">
                  <Button variant="link" className="text-muted-foreground hover:text-white">Eventos</Button>
              </Link>
              <Link href="/djs">
                  <Button variant="link" className="text-muted-foreground hover:text-white">Deejays</Button>
              </Link>
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <UserNav />
        </div>
      </div>
    </header>
  );
}

    