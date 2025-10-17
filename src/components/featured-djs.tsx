'use client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useCollection, useFirebase, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, query } from 'firebase/firestore';
import type { DjProfile } from '@/types';

export function FeaturedDjs() {
  const { firestore, isUserLoading } = useFirebase();

  const djsCollectionRef = useMemoFirebase(() => {
    // Wait for firebase to be initialized
    if (!firestore) return null;
    return query(collection(firestore, 'djProfiles'));
  }, [firestore]);

  const { data: djs, isLoading: isDjsLoading } = useCollection<DjProfile>(djsCollectionRef);
  const showLoading = isUserLoading || isDjsLoading;

  return (
    <Card className="bg-card/80 backdrop-blur-sm border-white/10">
      <CardHeader>
        <CardTitle>DJs em Destaque</CardTitle>
      </CardHeader>
      <CardContent>
        {showLoading && <p>Carregando DJs...</p>}
        {!showLoading && djs && djs.length === 0 && (
          <p className="text-muted-foreground">Nenhum DJ ainda. Seja o primeiro!</p>
        )}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {djs?.map((dj) => (
            <div key={dj.id} className="flex flex-col items-center gap-2 text-center">
              <Avatar className="h-20 w-20">
                <AvatarImage src={dj.coverPhotoUrl} data-ai-hint="dj portrait" />
                <AvatarFallback>{dj.displayName?.substring(0, 2) || 'DJ'}</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-bold truncate">{dj.displayName || 'DJ sem nome'}</p>
                <p className="text-xs text-muted-foreground truncate">{dj.genre}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
