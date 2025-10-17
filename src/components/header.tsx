import { Headphones } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProfileSheet } from '@/components/profile-sheet';

export function Header() {
  return (
    <header className="flex items-center justify-between p-4 border-b border-white/10 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
      <div className="flex items-center gap-3">
        <Headphones className="h-8 w-8 text-primary drop-shadow-[0_0_8px_hsl(var(--primary))]" />
        <h1 className="text-2xl font-bold text-white tracking-wider font-headline">
          Agenda de DJs
        </h1>
      </div>
      <div className="flex items-center gap-4">
        <ProfileSheet />
      </div>
    </header>
  );
}
