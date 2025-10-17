import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Waveform } from "./waveform";
import { Avatar, AvatarFallback } from "./ui/avatar";

export function LiveStreamSheet({ children }: { children: React.ReactNode }) {
  const chatMessages = [
    { user: 'GrooveFan', message: 'Esse mix está incrível! 🔥' },
    { user: 'BeatHead', message: 'Qual é essa faixa?' },
    { user: 'RaveQueen', message: 'Siiim! 🙌' },
  ];

  return (
    <Sheet>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent className="w-full sm:max-w-lg bg-background/90 backdrop-blur-sm">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-3">
             <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-accent"></span>
            </span>
            Transmissão Ao Vivo
          </SheetTitle>
          <SheetDescription>Você está ao vivo para sua audiência.</SheetDescription>
        </SheetHeader>
        <div className="h-[calc(100%-8rem)] flex flex-col">
            <div className="my-4 rounded-lg bg-muted flex items-center justify-center aspect-video p-4">
                <Waveform progress={50} color="hsl(var(--accent))" />
            </div>
            
            <div className="flex-1 overflow-y-auto pr-4 space-y-4">
                {chatMessages.map((msg, index) => (
                    <div key={index} className="flex items-start gap-2 text-sm">
                        <Avatar className="w-8 h-8">
                            <AvatarFallback>{msg.user.substring(0,2)}</AvatarFallback>
                        </Avatar>
                        <div>
                            <p className="font-bold text-primary">{msg.user}</p>
                            <p className="text-muted-foreground">{msg.message}</p>
                        </div>
                    </div>
                ))}
            </div>

            <div className="mt-4 flex items-center gap-2">
                <Input placeholder="Converse com seus fãs..." />
                <Button size="icon" className="bg-accent hover:bg-accent/90">
                    <Send className="w-4 h-4" />
                </Button>
            </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
