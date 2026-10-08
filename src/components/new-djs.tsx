
'use client';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel"
import Autoplay from "embla-carousel-autoplay"
import type { NightclubProfile } from '@/types';
import { Loader2 } from 'lucide-react';
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { getSafeDate } from "@/lib/utils";
import { useClubs } from "@/hooks/use-clubs";

const MAX_CLUBS = 12;

function NewClubsContent() {
    const { clubs, isLoading } = useClubs();

    // 1. Filter for ACTIVE clubs with profile picture and createdAt timestamp
    const recentClubsWithPics = (clubs || []).filter(club => club.isActive !== false && club.profilePictureUrl && club.createdAt);

    // 2. Sort by creation date (most recent first)
    recentClubsWithPics.sort((a, b) => {
        const dateA = a.createdAt ? getSafeDate(a.createdAt)!.getTime() : 0;
        const dateB = b.createdAt ? getSafeDate(b.createdAt)!.getTime() : 0;
        return dateB - dateA;
    });

    const newClubs = recentClubsWithPics.slice(0, MAX_CLUBS);
    
    return (
        <div className="space-y-8">
            <div className="text-center">
                <h2 className="text-3xl font-bold text-white tracking-wider font-headline">Novos Clubes na Área</h2>
                <p className="text-md text-muted-foreground mt-1">
                    Confira os novos locais na plataforma.
                </p>
            </div>

            {isLoading && (
                <div className="flex justify-center items-center h-24">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
            )}

            {!isLoading && newClubs.length === 0 && (
                <p className="text-muted-foreground text-center py-10">Nenhum novo clube encontrado ainda.</p>
            )}

            {!isLoading && newClubs.length > 0 && (
                <Carousel
                    opts={{
                        align: "start",
                        loop: newClubs.length > 5,
                    }}
                    plugins={[
                        Autoplay({
                          delay: 3000,
                        }),
                      ]}
                    className="w-full"
                >
                    <CarouselContent className="-ml-4 py-4">
                        {newClubs.map((club, index) => (
                           club && (
                            <CarouselItem key={club.id || index} className="basis-auto pl-4">
                                <Link href={`/clubes/${club.slug}`} className="block group">
                                     <Avatar className="h-20 w-20 border-2 border-zinc-700 transition-transform duration-300 group-hover:scale-110 group-hover:border-primary">
                                        <AvatarImage src={club.profilePictureUrl} data-ai-hint="club logo" />
                                        <AvatarFallback>{club.name ? club.name.substring(0, 2) : 'CL'}</AvatarFallback>
                                    </Avatar>
                                </Link>
                            </CarouselItem>
                           )
                        ))}
                    </CarouselContent>
                    <CarouselPrevious className="hidden sm:flex" />
                    <CarouselNext className="hidden sm:flex" />
                </Carousel>
            )}
        </div>
    );
}

export function NewClubs() {
    return <NewClubsContent />
}
