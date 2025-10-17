import Link from 'next/link';
import Image from 'next/image';
import { ProfileSheet } from '@/components/profile-sheet';

export function Header() {
  return (
    <header className="flex items-center justify-between p-4 border-b border-white/10 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
      <Link href="/" className="flex items-center gap-3">
        <Image 
            src="/logo.png" 
            alt="Logo GoDJ" 
            width={120} 
            height={40}
            className="drop-shadow-[0_0_8px_hsl(var(--primary))]"
            priority
        />
      </Link>
      <div className="flex items-center gap-4">
        <ProfileSheet />
      </div>
    </header>
  );
}
