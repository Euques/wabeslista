import Link from 'next/link';
import Image from 'next/image';
import { ProfileSheet } from '@/components/profile-sheet';
import { User } from 'lucide-react';

export function Header() {
  return (
    <header className="flex items-center justify-between p-4 border-b border-zinc-800/50 sticky top-0 z-50 bg-background/80 backdrop-blur-sm">
      <Link href="/" className="flex items-center gap-3">
        <Image 
            src="/logo.png" 
            alt="Logo GoDJ" 
            width={100} 
            height={33}
            priority
        />
      </Link>
      <div className="flex items-center gap-4">
        <ProfileSheet trigger={
          <div className="flex items-center gap-2 text-sm font-semibold text-white hover:text-primary transition-colors cursor-pointer">
            <User className="w-5 h-5"/>
            <span>Área do DJ</span>
          </div>
        } />
      </div>
    </header>
  );
}
