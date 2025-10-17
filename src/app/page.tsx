import { Header } from '@/components/header';
import { Mixer } from '@/components/mixer';
import { TrackLibrary } from '@/components/track-library';
import { AiSuggestions } from '@/components/ai-suggestions';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Music, Wand2 } from 'lucide-react';
import { allTracks } from '@/data/tracks';
import { FeaturedDjs } from '@/components/featured-djs';
import { FirebaseClientProvider } from '@/firebase';

export default function DjStudioPage() {
  return (
    <FirebaseClientProvider>
      <div className="flex flex-col h-screen bg-background bg-grid-zinc-700/[0.2]">
        <Header />
        <main className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 p-4 lg:p-6 overflow-hidden">
          <div className="lg:col-span-2 h-full flex flex-col gap-6">
            <Mixer initialTracks={[allTracks[0], allTracks[1]]} />
            <FeaturedDjs />
          </div>
          <div className="h-full flex flex-col">
            <Tabs defaultValue="library" className="flex flex-col flex-1 h-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="library">
                  <Music className="w-4 h-4 mr-2" />
                  Library
                </TabsTrigger>
                <TabsTrigger value="ai">
                  <Wand2 className="w-4 h-4 mr-2" />
                  AI Suggestions
                </TabsTrigger>
              </TabsList>
              <TabsContent value="library" className="flex-1 overflow-auto mt-4">
                <TrackLibrary />
              </TabsContent>
              <TabsContent value="ai" className="flex-1 overflow-auto mt-4">
                <AiSuggestions />
              </TabsContent>
            </Tabs>
          </div>
        </main>
      </div>
    </FirebaseClientProvider>
  );
}
