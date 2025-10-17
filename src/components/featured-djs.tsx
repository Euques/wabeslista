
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
          {djs?.map((dj) => (
            <Link key={dj.id} href={`/dj/${dj.id}`} legacyBehavior>
                <a className="block group transform hover:scale-105 transition-transform duration-300">
                    <Card className="overflow-hidden bg-card/80 backdrop-blur-sm border-white/10 h-full">
                        <div className="relative">
                            <div className="relative h-40 w-full">
                                <Image
                                    src={dj.coverPhotoUrl || 'https://picsum.photos/seed/placeholder/400/200'}
                                    alt={dj.name || 'Capa do DJ'}
                                    fill
                                    className="object-cover"
                                    data-ai-hint="dj banner"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
                            </div>
                            <div className="absolute top-1/2 left-4">
                                <Avatar className="h-24 w-24 border-4 border-background group-hover:border-primary transition-colors">
                                    <AvatarImage src={dj.profilePictureUrl} data-ai-hint="dj portrait" />
                                    <AvatarFallback>{dj.name ? dj.name.substring(0, 2) : 'DJ'}</AvatarFallback>
                                </Avatar>
                            </div>
                        </div>
                      <CardContent className="p-4 pt-16">
                        <h3 className="text-xl font-bold truncate">{dj.name || 'DJ sem nome'}</h3>
                        {dj.location && (
                            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-1">
                                <MapPin className="w-4 h-4" />
                                <span className="truncate">{dj.location}</span>
                            </div>
                        )}
                        
                        {dj.tags && dj.tags.length > 0 && (
                            <div className="flex flex-wrap gap-2 mt-4 h-12 overflow-hidden">
                                {dj.tags.slice(0, 3).map((tag) => (
                                    <Badge key={tag} variant="secondary">{tag}</Badge>
                                ))}
                            </div>
                        )}
                      </CardContent>
                    </Card>
                </a>
            </Link>
          ))}
        </div>
    </div>
  );
}

