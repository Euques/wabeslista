import { Wand2, Plus } from 'lucide-react';
import Image from 'next/image';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { allTracks } from '@/data/tracks';

export function AiSuggestions() {
  // In a real app, you would call your GenAI flow here.
  const suggestedTracks = [...allTracks].reverse().slice(0, 4);

  return (
    <Card className="h-full flex flex-col bg-card/80 backdrop-blur-sm border-white/10">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
            <Wand2 className="w-6 h-6 text-accent drop-shadow-[0_0_5px_hsl(var(--accent))]" />
            Sugestões da IA
        </CardTitle>
        <CardDescription>Faixas que podem combinar bem com seu set atual.</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 overflow-y-auto">
        <div className="space-y-3 pr-2">
            {suggestedTracks.map((track) => (
                <div key={track.id} className="flex items-center gap-4 p-2 rounded-md hover:bg-white/5 transition-colors">
                    <Image src={track.coverArt} alt={track.title} width={48} height={48} className="rounded-md w-12 h-12 object-cover" data-ai-hint="audio waveform" />
                    <div className="flex-1 min-w-0">
                        <p className="font-semibold truncate">{track.title}</p>
                        <p className="text-sm text-muted-foreground truncate">{track.artist}</p>
                    </div>
                    <Button variant="ghost" size="icon" className="shrink-0">
                        <Plus className="w-4 h-4" />
                    </Button>
                </div>
            ))}
        </div>
      </CardContent>
    </Card>
  );
}
