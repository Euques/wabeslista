
'use client';

import { useMemoFirebase, useCollection, useUser, useFirestore, useDoc } from '@/firebase';
import { doc, collection, query, orderBy, Timestamp, where } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useMemo } from 'react';
import { Loader2, Users, Calendar, ArrowRight, Search, ListFilter } from 'lucide-react';
import { Header } from '@/components/header';
import type { NightclubProfile, Event } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { getSafeDate, formatInBRT } from '@/lib/utils';
import { Separator } from '@/components/ui/separator';
import { StaffManager } from '@/components/club/staff-manager';
import { Footer } from '@/components/footer';
import { usePanelClub } from '@/hooks/use-panel-club';

export default function AdminListManagerPage() {
    // Casa ativa do painel (a conta pode administrar mais de uma casa)
    const { user, isLoading: isUserLoading, clubId, base, producerUid } = usePanelClub();
    const firestore = useFirestore();
    const router = useRouter();
    const [searchTerm, setSearchTerm] = useState('');

    const clubProfileRef = useMemoFirebase(() => {
        if (!user || !firestore || !clubId) return null;
        return doc(firestore, 'nightclubProfiles', clubId);
    }, [user, firestore, clubId]);

    const { data: clubProfile, isLoading: isProfileLoading } = useDoc<NightclubProfile>(clubProfileRef);
    
    const agendaQuery = useMemoFirebase(() => {
        if (!firestore || !clubId) return null;
        // Buscamos apenas eventos futuros ou recentes (últimos 3 dias) para gerenciar listas
        const threeDaysAgo = new Date();
        threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
        
        return query(
            collection(firestore, 'nightclubProfiles', clubId!, 'agenda'), 
            where('date', '>=', Timestamp.fromDate(threeDaysAgo)),
            orderBy('date', 'asc')
        );
    }, [firestore, clubId]);

    const { data: events, isLoading: areEventsLoading } = useCollection<Event>(agendaQuery);

    const filteredEvents = useMemo(() => {
        if (!events) return [];
        // Produtor: só os eventos dele
        const mine = producerUid ? events.filter(e => e.producerUid === producerUid) : events;
        if (!searchTerm) return mine;
        const term = searchTerm.toLowerCase();
        return mine.filter(e => e.title.toLowerCase().includes(term));
    }, [events, searchTerm, producerUid]);

    useEffect(() => {
        if (!isUserLoading && !user) {
            router.push('/login');
        } else if (!isUserLoading && user && !clubId) {
            // Produtor sem casa
            router.push(base);
        }
    }, [user, isUserLoading, router, clubId, base]);

    if (isUserLoading || isProfileLoading || !user || !clubProfile) {
        return (
            <div className="flex flex-col min-h-screen bg-background">
                <Header />
                <div className="flex-1 flex justify-center items-center">
                    <Loader2 className="w-12 h-12 animate-spin text-primary" />
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col min-h-screen bg-background text-white">
            <Header />
            <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-8">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="text-left">
                        <h1 className="text-3xl font-bold flex items-center gap-2">
                            <Users className="w-8 h-8 text-primary" />
                            Gerenciador de Listas
                        </h1>
                        <p className="text-muted-foreground mt-2">
                            Selecione um evento para gerenciar ou criar listas de convidados.
                        </p>
                    </div>
                </div>

                <StaffManager clubId={clubId!} clubName={clubProfile.name} clubSlug={clubProfile.slug} adminUids={clubProfile.adminUids} producerUid={producerUid} />

                <div className="relative max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                    <Input 
                        placeholder="Buscar evento..." 
                        className="pl-10 h-11"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>

                <div className="grid gap-4">
                    {areEventsLoading ? (
                        <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin" /></div>
                    ) : filteredEvents.length > 0 ? (
                        filteredEvents.map((event) => {
                            const date = getSafeDate(event.date);
                            return (
                                <Card key={event.id} className="bg-card hover:bg-zinc-800/50 transition-colors">
                                    <CardContent className="p-6 flex items-center justify-between gap-4">
                                        <div className="flex items-center gap-6 min-w-0">
                                            <div className="hidden sm:flex flex-col items-center justify-center w-16 h-16 rounded-xl bg-card shrink-0">
                                                <span className="text-[10px] font-black uppercase text-zinc-500">
                                                    {date ? formatInBRT(date, { month: 'short' }).toUpperCase() : '...'}
                                                </span>
                                                <span className="text-xl font-black">
                                                    {date ? formatInBRT(date, { day: '2-digit' }) : '--'}
                                                </span>
                                            </div>
                                            <div className="min-w-0">
                                                <h3 className="font-bold text-lg truncate uppercase tracking-tight">{event.title}</h3>
                                                <p className="text-sm text-muted-foreground flex items-center gap-2 mt-1">
                                                    <Calendar className="w-3 h-3" />
                                                    {date ? formatInBRT(date, { day: '2-digit', month: 'long', year: 'numeric' }) : 'Data não informada'}
                                                </p>
                                            </div>
                                        </div>
                                        <Button 
                                            variant="secondary" 
                                            onClick={() => router.push(`${base}/listas/${event.id}`)}
                                            className="shrink-0"
                                        >
                                            Gerenciar Listas
                                            <ArrowRight className="ml-2 h-4 w-4" />
                                        </Button>
                                    </CardContent>
                                </Card>
                            )
                        })
                    ) : (
                        <div className="text-center py-20 rounded-2xl bg-card">
                            <Calendar className="w-12 h-12 text-zinc-500 mx-auto mb-4" />
                            <p className="text-muted-foreground uppercase text-xs font-black tracking-[0.06em]">Nenhum evento futuro encontrado</p>
                            <Button className="mt-4" variant="outline" onClick={() => router.push(`${base}/agenda`)}>
                                Cadastrar novo evento
                            </Button>
                        </div>
                    )}
                </div>
            </main>
            <Footer />
        </div>
    );
}
