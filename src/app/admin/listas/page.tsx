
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

export default function AdminListManagerPage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const router = useRouter();
    const [searchTerm, setSearchTerm] = useState('');

    const clubProfileRef = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        return doc(firestore, 'nightclubProfiles', user.uid);
    }, [user, firestore]);

    const { data: clubProfile, isLoading: isProfileLoading } = useDoc<NightclubProfile>(clubProfileRef);
    
    const agendaQuery = useMemoFirebase(() => {
        if (!firestore || !user?.uid) return null;
        // Buscamos apenas eventos futuros ou recentes (últimos 3 dias) para gerenciar listas
        const threeDaysAgo = new Date();
        threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
        
        return query(
            collection(firestore, 'nightclubProfiles', user.uid, 'agenda'), 
            where('date', '>=', Timestamp.fromDate(threeDaysAgo)),
            orderBy('date', 'asc')
        );
    }, [firestore, user?.uid]);

    const { data: events, isLoading: areEventsLoading } = useCollection<Event>(agendaQuery);

    const filteredEvents = useMemo(() => {
        if (!events) return [];
        if (!searchTerm) return events;
        const term = searchTerm.toLowerCase();
        return events.filter(e => e.title.toLowerCase().includes(term));
    }, [events, searchTerm]);

    useEffect(() => {
        if (!isUserLoading && !user) {
            router.push('/login');
        }
    }, [user, isUserLoading, router]);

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

                <StaffManager clubId={user.uid} clubName={clubProfile.name} clubSlug={clubProfile.slug} />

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
                                <Card key={event.id} className="bg-card hover:bg-zinc-800/50 transition-colors border-zinc-800">
                                    <CardContent className="p-6 flex items-center justify-between gap-4">
                                        <div className="flex items-center gap-6 min-w-0">
                                            <div className="hidden sm:flex flex-col items-center justify-center w-16 h-16 rounded-xl bg-zinc-900 border border-zinc-800 shrink-0">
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
                                            onClick={() => router.push(`/admin/listas/${event.id}`)}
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
                        <div className="text-center py-20 bg-zinc-900/20 rounded-2xl border border-dashed border-zinc-800">
                            <Calendar className="w-12 h-12 text-zinc-800 mx-auto mb-4" />
                            <p className="text-muted-foreground uppercase text-xs font-black tracking-widest">Nenhum evento futuro encontrado</p>
                            <Button className="mt-4" variant="outline" onClick={() => router.push('/admin/agenda')}>
                                Cadastrar novo evento
                            </Button>
                        </div>
                    )}
                </div>
            </main>
            <footer className="py-8 text-center flex flex-col items-center justify-center gap-4">
                <div className="text-2xl font-bold tracking-wider text-white">CLUB</div>
                <p className="text-[10px] text-muted-foreground/60">© {new Date().getFullYear()} - CLUB BY WABES</p>
            </footer>
        </div>
    );
}
