import { Headphones, Radio, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProfileSheet } from '@/components/profile-sheet';
import { LiveStreamSheet } from '@/components/live-stream-sheet';

export function Header() {
  return (
    <header className="flex items-center justify-between p-4 border-b border-white/10 bg-card/50 backdrop-blur-sm">
      <div className="flex items-center gap-3">
        <Headphones className="h-8 w-8 text-primary drop-shadow-[0_0_8px_hsl(var(--primary))]" />
        <h1 className="text-2xl font-bold text-white tracking-wider font-headline">
          DJ Studio
        </h1>
      </div>
      <div className="flex items-center gap-4">
        <LiveStreamSheet>
          <Button variant="ghost" size="sm" className="gap-2">
            <Radio className="h-5 w-5 text-accent drop-shadow-[0_0_5px_hsl(var(--accent))]" />
            <span className="hidden md:inline">Go Live</span>
          </Button>
        </LiveStreamSheet>

        <ProfileSheet>
          <Button variant="ghost" size="icon">
            <User className="h-5 w-5" />
            <span className="sr-only">Profile</span>
          </Button>
        </ProfileSheet>
      </div>
    </header>
  );
}
