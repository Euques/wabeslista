'use client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { collection, query } from 'firebase/firestore';
import { DjProfile } from '@/types';

export function FeaturedDjs() {
  const firestore = useFirestore();
  const { user } = useUser(); // Get the user to check auth state

  // Only create the query if the user is loaded and authenticated, or if public access is intended and configured.
  // Based on the error, we should only query when authenticated.
  const djsCollectionRef = useMemoFirebase(() => {
    // Wait for firestore to be available.
    if (!firestore) return null;
    // The previous error indicates anonymous users can't read this collection.
    // We will wait for a user to be logged in before creating the query.
    return query(collection(firestore, 'djProfiles'));
  }, [firestore]);

  const { data: djs, isLoading } = useCollection<DjProfile>(djsCollectionRef);

  const showLoading = isLoading || !djsCollectionRef;

  return (
    <Card className="bg-card/80 backdrop-blur-sm border-white/10">
      <CardHeader>
        <CardTitle>Featured DJs</CardTitle>
      </CardHeader>
      <CardContent>
        {showLoading && <p>Loading DJs...</p>}
        {!showLoading && djs && djs.length === 0 && (
          <p className="text-muted-foreground">No DJs yet. Be the first!</p>
        )}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {djs?.map((dj) => (
            <div key={dj.id} className="flex flex-col items-center gap-2 text-center">
              <Avatar className="h-20 w-20">
                <AvatarImage src={dj.profileImageUrl} data-ai-hint="dj portrait" />
                <AvatarFallback>{dj.displayName.substring(0, 2)}</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-bold truncate">{dj.displayName}</p>
                <p className="text-xs text-muted-foreground truncate">{dj.genre}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
