'use client';

import { useMemoFirebase, useUser, useFirestore, useDoc } from '@/firebase';
import { doc } from 'firebase/firestore';
import { useRouter, useParams } from 'next/navigation';
import { useEffect } from 'react';
import { Loader2, ArrowLeft } from 'lucide-react';
import { Header } from '@/components/header';
import type { Event } from '@/types';
import { Button } from '@/components/ui/button';
import { DoorCheckIn } from '@/components/club/door-check-in';
import { useManagedClub } from '@/hooks/use-managed-club';

/** Portaria de um evento só (dentro do admin do clube). */
export default function DoorCheckInPage() {
    // Casa ativa do painel (a conta pode administrar mais de uma casa)
    const { user, isLoading: isUserLoading, clubId } = useManagedClub();
    const firestore = useFirestore();
    const router = useRouter();
    const { eventId } = useParams();

    useEffect(() => {
        if (!isUserLoading && !user) router.push('/login');
    }, [user, isUserLoading, router]);

    const eventRef = useMemoFirebase(() => {
        if (!user || !firestore || !eventId) return null;
        return doc(firestore, 'nightclubProfiles', clubId!, 'agenda', eventId as string);
    }, [user, firestore, eventId]);
    const { data: event, isLoading } = useDoc<Event>(eventRef);

    if (isUserLoading || isLoading || !user) {
        return (
            <div className="flex flex-col min-h-screen bg-background">
                <Header />
                <div className="flex-1 flex justify-center items-center"><Loader2 className="w-12 h-12 animate-spin text-primary" /></div>
            </div>
        );
    }

    return (
        <div className="flex flex-col min-h-screen bg-background text-white">
            <Header />
            <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-6 max-w-xl">
                <Button variant="ghost" onClick={() => router.push(`/admin/listas/${eventId}`)}>
                    <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para as listas
                </Button>

                <div>
                    <p className="text-muted-foreground text-xs uppercase tracking-[0.06em]">Portaria</p>
                    <h1 className="text-3xl font-black uppercase tracking-tighter">{event?.title}</h1>
                </div>

                {event ? (
                    <DoorCheckIn clubId={clubId!} events={[event]} />
                ) : (
                    <p className="text-muted-foreground">Evento não encontrado.</p>
                )}
            </main>
        </div>
    );
}
