
'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useFirestore, useDoc, useMemoFirebase, addDocument, updateDocument } from '@/firebase';
import { doc, collection, Timestamp, increment, getDoc } from 'firebase/firestore';
import { Header } from '@/components/header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2, CheckCircle2, User, Calendar, MapPin, ShieldCheck, AlertCircle } from 'lucide-react';
import type { NightclubProfile, Event, GuestList } from '@/types';
import { ManagedImage } from '@/components/managed-image';
import { getSafeDate, formatInBRT } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

export default function PublicGuestListPage() {
    const { slug, eventId, listId } = useParams();
    const firestore = useFirestore();
    const { toast } = useToast();
    const [name, setName] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [clubId, setClubId] = useState<string | null>(null);

    // 1. Precisamos descobrir o clubId através do slug (ou domínio personalizado)
    useEffect(() => {
        async function fetchClubId() {
            if (!firestore || !slug) return;
            // O middleware já cuida de passar o identifier correto se for domínio customizado
            const identifier = slug as string;
            
            try {
                // Tentamos buscar por slug e depois por domínio se necessário
                // Mas aqui já temos o clubId se o perfil for carregado
                // Por simplicidade, vamos usar o hook useDoc assim que o clubId estiver disponível
            } catch (e) {}
        }
        fetchClubId();
    }, [firestore, slug]);

    // Busca o perfil do clube pelo slug para obter o UID real
    // Nota: Como estamos em uma página dinâmica, vamos simplificar a busca do clubId
    // Para um MVP robusto, o ideal seria ter o clubId na URL ou um resolver de slug
    // Vamos assumir que conseguimos carregar o perfil via slug na rota.

    const [club, setClub] = useState<NightclubProfile | null>(null);
    const [isLoadingProfile, setIsLoadingProfile] = useState(true);

    useEffect(() => {
        async function loadProfile() {
            if (!firestore || !slug) return;
            const identifier = slug as string;
            setIsLoadingProfile(true);
            try {
                const { collection, query, where, getDocs, limit } = await import('firebase/firestore');
                const q = query(collection(firestore, 'nightclubProfiles'), where('slug', '==', identifier), limit(1));
                const domainQ = query(collection(firestore, 'nightclubProfiles'), where('customDomain', '==', identifier), limit(1));
                
                const [slugSnap, domainSnap] = await Promise.all([getDocs(q), getDocs(domainQ)]);
                const snap = !slugSnap.empty ? slugSnap : domainSnap;

                if (!snap.empty) {
                    const data = snap.docs[0].data() as NightclubProfile;
                    setClub({ ...data, id: snap.docs[0].id });
                }
            } catch (e) {
                console.error(e);
            } finally {
                setIsLoadingProfile(false);
            }
        }
        loadProfile();
    }, [firestore, slug]);

    const eventRef = useMemoFirebase(() => {
        if (!club?.id || !firestore || !eventId) return null;
        return doc(firestore, 'nightclubProfiles', club.id, 'agenda', eventId as string);
    }, [club?.id, firestore, eventId]);

    const { data: event, isLoading: isEventLoading } = useDoc<Event>(eventRef);

    const listRef = useMemoFirebase(() => {
        if (!club?.id || !firestore || !eventId || !listId) return null;
        return doc(firestore, 'nightclubProfiles', club.id, 'agenda', eventId as string, 'guestLists', listId as string);
    }, [club?.id, firestore, eventId, listId]);

    const { data: list, isLoading: isListLoading } = useDoc<GuestList>(listRef);

    const handleAddName = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!firestore || !club?.id || !eventId || !listId || !name.trim()) return;

        setIsSubmitting(true);
        try {
            const guestsColRef = collection(firestore, 'nightclubProfiles', club.id, 'agenda', eventId as string, 'guestLists', listId as string, 'guests');
            await addDocument(guestsColRef, {
                name: name.trim().toUpperCase(),
                createdAt: Timestamp.now()
            });

            // Incrementa contador na lista
            const listDocRef = doc(firestore, 'nightclubProfiles', club.id, 'agenda', eventId as string, 'guestLists', listId as string);
            await updateDocument(listDocRef, { guestCount: increment(1) });

            setIsSuccess(true);
            setName('');
            toast({ title: 'Nome enviado!', description: 'Seu nome foi adicionado à lista com sucesso.' });
        } catch (e) {
            toast({ variant: 'destructive', title: 'Falha ao enviar', description: 'Tente novamente em instantes.' });
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isLoadingProfile || isEventLoading || isListLoading) {
        return (
            <div className="flex flex-col min-h-screen bg-black items-center justify-center">
                <Loader2 className="w-10 h-10 animate-spin text-primary" />
            </div>
        );
    }

    if (!club || !event || !list) {
        return (
            <div className="flex flex-col min-h-screen bg-black items-center justify-center p-6 text-center space-y-6">
                <AlertCircle className="w-16 h-16 text-red-500" />
                <h1 className="text-2xl font-black uppercase tracking-tighter text-white">Lista não encontrada</h1>
                <p className="text-zinc-500 text-sm">Este link pode estar expirado ou incorreto.</p>
                <Button variant="outline" onClick={() => window.location.href = '/'}>Voltar para o Início</Button>
            </div>
        );
    }

    const eventDate = getSafeDate(event.date);

    return (
        <div className="flex flex-col min-h-screen bg-black text-white font-sans">
            <header className="py-6 border-b border-white/5 flex justify-center">
                <div className="text-xl font-black tracking-widest">{club.name.toUpperCase()}</div>
            </header>

            <main className="flex-1 flex items-center justify-center p-4">
                <div className="w-full max-w-md space-y-8 animate-in fade-in zoom-in-95 duration-500">
                    
                    {/* Event Info Card */}
                    <Card className="bg-[#121212] border-zinc-800 overflow-hidden rounded-[2.5rem]">
                        <div className="relative aspect-[16/9] w-full">
                            <ManagedImage 
                                src={event.flyerUrl || club.coverPhotoUrl || ''} 
                                alt={event.title} 
                                fill 
                                className="object-cover opacity-60" 
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#121212] to-transparent" />
                            <div className="absolute bottom-4 left-6">
                                <h1 className="text-2xl font-black uppercase tracking-tighter leading-none">{event.title}</h1>
                                <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest mt-2 flex items-center gap-2">
                                    <Calendar className="w-3 h-3" />
                                    {eventDate ? formatInBRT(eventDate, { day: '2-digit', month: 'long', year: 'numeric' }) : ''}
                                </p>
                            </div>
                        </div>

                        <CardContent className="p-8 space-y-8">
                            <div className="text-center space-y-2">
                                <h2 className="text-xs font-black uppercase tracking-[0.4em] text-primary">{list.title}</h2>
                                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Coloque seu nome na lista abaixo</p>
                            </div>

                            {isSuccess ? (
                                <div className="text-center py-10 space-y-4 animate-in zoom-in-90 duration-300">
                                    <div className="flex justify-center"><CheckCircle2 className="w-16 h-16 text-green-500" /></div>
                                    <h3 className="text-xl font-black uppercase tracking-tighter">Nome Confirmado!</h3>
                                    <p className="text-zinc-400 text-sm">Seu nome foi enviado para a portaria.</p>
                                    <Button variant="outline" className="w-full mt-4 rounded-full h-12" onClick={() => setIsSuccess(false)}>
                                        Enviar outro nome
                                    </Button>
                                </div>
                            ) : (
                                <form onSubmit={handleAddName} className="space-y-4">
                                    <div className="relative">
                                        <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-600" />
                                        <Input 
                                            placeholder="NOME COMPLETO" 
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            required
                                            className="h-16 pl-12 bg-black border-zinc-800 rounded-2xl font-bold uppercase tracking-widest text-sm focus:ring-primary"
                                        />
                                    </div>
                                    <Button 
                                        type="submit" 
                                        className="w-full h-16 rounded-full font-black uppercase tracking-widest text-xs shadow-2xl"
                                        disabled={isSubmitting || !name.trim()}
                                    >
                                        {isSubmitting ? <Loader2 className="animate-spin" /> : 'Confirmar Presença'}
                                    </Button>
                                </form>
                            )}

                            <div className="pt-4 flex items-center justify-center gap-2">
                                <ShieldCheck className="w-4 h-4 text-zinc-500" />
                                <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">LISTA SEGURA & OFICIAL</span>
                            </div>
                        </CardContent>
                    </Card>

                    <div className="text-center">
                        <p className="text-[9px] font-black text-zinc-700 uppercase tracking-[0.3em]">Plataforma por CLUB BY WABES</p>
                    </div>
                </div>
            </main>
        </div>
    );
}
