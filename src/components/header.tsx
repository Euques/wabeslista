'use client';
import Link from 'next/link';
import Image from 'next/image';
import { UserNav } from '@/components/user-nav';
import { Button } from './ui/button';

export function Header() {
  return (
    <header className="flex items-center justify-between p-4 border-b border-zinc-800/50 bg-background">
      <div className="flex items-center gap-6">
        <Link href="/" className="flex items-center gap-3">
          <Image 
              src="/logo.png" 
              alt="Logo GoDJ" 
              width={100} 
              height={33}
              priority
          />
        </Link>
        <nav className="hidden md:flex items-center gap-4">
            <Link href="/djs">
                <Button variant="link" className="text-muted-foreground hover:text-white">DJs</Button>
            </Link>
        </nav>
      </div>
      <div className="flex items-center gap-4">
        <UserNav />
      </div>
    </header>
  );
}
