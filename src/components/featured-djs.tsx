'use client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, query, limit } from 'firebase/firestore';
import type { DjProfile } from '@/types';
import { Loader2 } from 'lucide-react';

export function FeaturedDjs() {
  const { firestore, isUserLoading } = useFirebase();

  const djsCollectionRef = useMemoFirebase(() => {
    // Wait for firebase to be initialized
    if (!firestore || isUserLoading) return null;
    return query(collection(firestore, 'djProfiles'), limit(10));
  }, [firestore, isUserLoading]);

  const { data: djs, isLoading: isDjsLoading } = useCollection<DjProfile>(djsCollectionRef);
  
  const showLoading = isUserLoading || isDjsLoading;

  return (
    <Card className="bg-card/80 backdrop-blur-sm border-white/10">
      <CardHeader>
        <CardTitle>DJs em Destaque</CardTitle>
      </CardHeader>
      <CardContent>
        {showLoading && (
            <div className="flex justify-center items-center h-24">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
        )}
        {!showLoading && djs && djs.length === 0 && (
          <p className="text-muted-foreground text-center py-4">Nenhum DJ ainda. Seja o primeiro!</p>
        )}
        <div className="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-4">
          {djs?.map((dj) => (
            <div key={dj.id} className="flex flex-col items-center gap-2 text-center">
              <Avatar className="h-20 w-20">
                <AvatarImage src={dj.profilePictureUrl} data-ai-hint="dj portrait" />
                <AvatarFallback>{dj.name ? dj.name.substring(0, 2) : 'DJ'}</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-bold truncate">{dj.name || 'DJ sem nome'}</p>
                <p className="text-xs text-muted-foreground truncate">{dj.location}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
