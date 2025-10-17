'use client';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, query, limit } from 'firebase/firestore';
import type { DjProfile } from '@/types';
import { Loader2, MapPin } from 'lucide-react';
import Image from 'next/image';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { CheckCircle } from 'lucide-react';


export function FeaturedDjs() {
  const { firestore, isUserLoading } = useFirebase();

  const djsCollectionRef = useMemoFirebase(() => {
    if (!firestore || isUserLoading) return null;
    return query(collection(firestore, 'djProfiles'), limit(12));
  }, [firestore, isUserLoading]);

  const { data: djs, isLoading: isDjsLoading } = useCollection<DjProfile>(djsCollectionRef);

  const showLoading = isUserLoading || isDjsLoading;

  return (
    <div className="space-y-4">
        <div className="text-center">
            <h2 className="text-3xl font-bold text-white tracking-wider font-headline">DJs em Destaque</h2>
            <p className="text-md text-muted-foreground mt-1">
                Conheça os artistas que estão agitando a cena.
            </p>
        </div>

        {showLoading && (
            <div className="flex justify-center items-center h-40">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
        )}
        {!showLoading && djs && djs.length === 0 && (
          <p className="text-muted-foreground text-center py-10">Nenhum DJ encontrado. Seja o primeiro a se cadastrar!</p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {djs?.filter(Boolean).map((dj) => (
            <Link key={dj.id} href={`/djs/${dj.slug}`} className="block group">
              <Card className="overflow-hidden bg-card/80 backdrop-blur-sm border-white/10 h-full transition-all duration-300 group-hover:border-primary/50 group-hover:scale-105 group-hover:shadow-2xl group-hover:shadow-primary/10">
                  <div className="relative">
                      <div className="relative h-40 w-full">
                          <Image
                              src={dj.coverPhotoUrl || 'https://picsum.photos/seed/placeholder/400/200'}
                              alt={dj.name || 'Capa do DJ'}
                              fill
                              className="object-cover"
                              data-ai-hint="dj banner"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                          {dj.verified && (
                              <div className="absolute top-2 left-2">
                                  <CheckCircle className="w-6 h-6 text-white bg-blue-500 rounded-full p-0.5" />
                              </div>
                          )}
                      </div>
                      <div className="absolute inset-x-0 -bottom-12 flex justify-center">
                          <Avatar className="h-24 w-24 border-4 border-background shadow-lg transition-transform duration-300 group-hover:scale-110">
                              <AvatarImage src={dj.profilePictureUrl} data-ai-hint="dj portrait" />
                              <AvatarFallback>{dj.name ? dj.name.substring(0, 2) : 'DJ'}</AvatarFallback>
                          </Avatar>
                      </div>
                  </div>
                <CardContent className="p-4 pt-16 text-center">
                  <h3 className="text-xl font-bold truncate text-white">{dj.name || 'DJ sem nome'}</h3>
                  {dj.location && (
                      <div className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground mt-1">
                          <MapPin className="w-4 h-4" />
                          <span className="truncate">{dj.location}</span>
                      </div>
                  )}
                  
                  {dj.tags && dj.tags.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-4 h-6 justify-center overflow-hidden opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                          {dj.tags.slice(0, 2).map((tag) => (
                              <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
                          ))}
                      </div>
                  )}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
    </div>
  );
}

    