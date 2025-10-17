import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export function ProfileSheet({ children }: { children: React.ReactNode }) {
  return (
    <Sheet>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent className="bg-background/90 backdrop-blur-sm">
        <SheetHeader>
          <SheetTitle>My Profile</SheetTitle>
          <SheetDescription>Your personal space on DJ Studio.</SheetDescription>
        </SheetHeader>
        <div className="py-8 flex flex-col items-center gap-4">
          <Avatar className="h-24 w-24">
            <AvatarImage src="https://picsum.photos/seed/avatar/200" data-ai-hint="dj portrait" />
            <AvatarFallback>DJ</AvatarFallback>
          </Avatar>
          <div className="text-center">
            <h2 className="text-2xl font-bold">DJ Sparkle</h2>
            <p className="text-muted-foreground">Master of the Digital Decks</p>
          </div>
        </div>
        <div>
          <h3 className="text-lg font-semibold mb-4">My Mixes</h3>
          <div className="space-y-4">
            {['Sunrise Set', 'After Hours Session', 'Techno Journey'].map((mix) => (
              <div key={mix} className="p-3 bg-muted/50 rounded-md">
                <p className="font-medium">{mix}</p>
                <p className="text-sm text-muted-foreground">3 tracks - 15:30</p>
              </div>
            ))}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
