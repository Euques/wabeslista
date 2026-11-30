
'use client';

import { useMemoFirebase, useCollection, useUser, useFirestore, useDoc, addDocument, deleteDocument } from '@/firebase';
import { doc, collection, query, orderBy, getDocs, serverTimestamp } from 'firebase/firestore';
import { useRouter, useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Loader2, ListPlus, Trash2, ExternalLink, Users, ArrowLeft, Copy, Download } from 'lucide-react';
import { Header } from '@/components/header';
import type { NightclubProfile, Event, GuestList } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { getSafeDate, formatInBRT } from '@/lib/utils';

export default function EventListsPage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const router = useRouter();
    const { eventId } = useParams();
    const { toast } = useToast();

    const [newListTitle, setNewListTitle] = useState('');
    const [isCreating, setIsCreating] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    const clubProfileRef = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        return doc(firestore, 'nightclubProfiles', user.uid);
    }, [user, firestore]);

    const { data: clubProfile } = useDoc<NightclubProfile>(clubProfileRef);

    const eventRef = useMemoFirebase(() => {
        if (!user || !firestore || !eventId) return null;
        return doc(firestore, 'nightclubProfiles', user.uid, 'agenda', eventId as string);
    }, [user, firestore, eventId]);

    const { data: event, isLoading: isEventLoading } = useDoc<Event>(eventRef);

    const listsQuery = useMemoFirebase(() => {
        if (!firestore || !user?.uid || !eventId) return null;
        return query(
            collection(firestore, 'nightclubProfiles', user.uid, 'agenda', eventId as string, 'guestLists'),
            orderBy('createdAt', 'desc')
        );
    }, [firestore, user?.uid, eventId]);

    const { data: lists, isLoading: areListsLoading } = useCollection<GuestList>(listsQuery);

    useEffect(() => {
        if (!isUserLoading && !user) router.push('/login');
    }, [user, isUserLoading, router]);

    const handleCreateList = async () => {
        if (!firestore || !user?.uid || !eventId || !newListTitle) return;
        setIsCreating(true);
        try {
            const colRef = collection(firestore, 'nightclubProfiles', user.uid, 'agenda', eventId as string, 'guestLists');
            await addDocument(colRef, {
                title: newListTitle,
                isActive: true,
                createdAt: serverTimestamp(),
                guestCount: 0
            });
            setNewListTitle('');
            setIsDialogOpen(false);
            toast({ title: 'Lista Criada!', description: 'O link já está pronto para ser compartilhado.' });
        } catch (e) {
            console.error("Erro ao criar lista:", e);
            toast({ variant: 'destructive', title: 'Erro', description: 'Não foi possível criar a lista.' });
        } finally {
            setIsCreating(false);
        }
    };

    const handleDeleteList = async (listId: string) => {
        if (!firestore || !user?.uid || !eventId || !listId) return;
        try {
            const listRef = doc(firestore, 'nightclubProfiles', user.uid, 'agenda', eventId as string, 'guestLists', listId);
            await deleteDocument(listRef);
            toast({ title: 'Lista Removida' });
        } catch (e) {
            toast({ variant: 'destructive', title: 'Erro ao remover' });
        }
    };

    const copyListUrl = (listId: string) => {
        if (!clubProfile) return;
        const hostname = window.location.hostname;
        const isPlatform = hostname.includes('club.wabes.com.br') || hostname.includes('localhost');
        
        let url = '';
        if (isPlatform) {
            url = `${window.location.origin}/clubes/${clubProfile.slug}/listas/${eventId}/${listId}`;
        } else {
            url = `${window.location.origin}/listas/${eventId}/${listId}`;
        }

        navigator.clipboard.writeText(url).then(() => {
            toast({ title: 'Link Copiado!', description: 'Envie para seus promoters ou convidados.' });
        });
    };

    const exportGuests = async (list: GuestList) => {
        if (!firestore || !user?.uid || !eventId) return;
        setIsExporting(true);
        try {
            const guestsRef = collection(firestore, 'nightclubProfiles', user.uid, 'agenda', eventId as string, 'guestLists', list.id, 'guests');
            const q = query(guestsRef, orderBy('name', 'asc'));
            const snap = await getDocs(q);
            
            const names = snap.docs.map(doc => doc.data().name).join('\n');
            const blob = new Blob([names], { type: 'text/plain' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Lista_${list.title}_${event?.title}.txt`;
            a.click();
            window.URL.revokeObjectURL(url);
        } catch (e) {
            toast({ variant: 'destructive', title: 'Erro ao exportar nomes' });
        } finally {
            setIsExporting(false);
        }
    };

    if (isUserLoading || isEventLoading || !event) {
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
            <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-8">
                <div className="space-y-4">
                    <Button variant="ghost" onClick={() => router.push('/admin/listas')} className="mb-2">
                        <ArrowLeft className="mr-2 h-4 w-4" /> Voltar
                    </Button>
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div>
                            <h1 className="text-3xl font-black uppercase tracking-tighter">{event.title}</h1>
                            <p className="text-muted-foreground text-sm uppercase tracking-widest mt-1">Gerenciamento de Listas de Convidados</p>
                        </div>
                        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                            <DialogTrigger asChild>
                                <Button className="h-12 rounded-full px-6 font-black uppercase text-xs tracking-widest">
                                    <ListPlus className="mr-2 h-5 w-5" /> Nova Lista
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="bg-zinc-900 border-zinc-800">
                                <DialogHeader>
                                    <DialogTitle className="uppercase tracking-widest font-black">Criar Nova Lista</DialogTitle>
                                </DialogHeader>
                                <div className="space-y-4 py-4">
                                    <Input 
                                        placeholder="Ex: Lista VIP, Promoter João, etc." 
                                        value={newListTitle}
                                        onChange={(e) => setNewListTitle(e.target.value)}
                                        className="h-12 bg-black border-zinc-800"
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && newListTitle && !isCreating) {
                                                handleCreateList();
                                            }
                                        }}
                                    />
                                </div>
                                <DialogFooter>
                                    <Button onClick={handleCreateList} disabled={isCreating || !newListTitle} className="w-full h-12">
                                        {isCreating ? <Loader2 className="animate-spin" /> : 'Confirmar e Criar'}
                                    </Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </div>
                </div>

                <div className="grid gap-4">
                    {areListsLoading ? (
                        <div className="flex justify-center py-12"><Loader2 className="animate-spin" /></div>
                    ) : lists && lists.length > 0 ? (
                        lists.map((list) => (
                            <Card key={list.id} className="bg-card border-zinc-800 overflow-hidden">
                                <CardContent className="p-0">
                                    <div className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0">
                                                <Users className="w-6 h-6 text-zinc-500" />
                                            </div>
                                            <div>
                                                <h3 className="font-bold text-lg uppercase tracking-tight">{list.title}</h3>
                                                <p className="text-xs text-muted-foreground font-black uppercase tracking-widest mt-0.5">
                                                    {list.guestCount || 0} CONVIDADOS NA LISTA
                                                </p>
                                            </div>
                                        </div>
                                        
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Button variant="outline" size="sm" onClick={() => copyListUrl(list.id)} className="rounded-full border-zinc-800 text-[10px] uppercase font-black tracking-widest h-10 px-4">
                                                <Copy className="mr-2 h-3.5 w-3.5" /> Copiar Link
                                            </Button>
                                            <Button variant="secondary" size="sm" onClick={() => exportGuests(list)} disabled={isExporting} className="rounded-full text-[10px] uppercase font-black tracking-widest h-10 px-4">
                                                <Download className="mr-2 h-3.5 w-3.5" /> Exportar TXT
                                            </Button>
                                            <Button variant="ghost" size="icon" onClick={() => handleDeleteList(list.id)} className="text-destructive hover:bg-destructive/10 rounded-full h-10 w-10">
                                                <Trash2 className="h-5 w-5" />
                                            </Button>
                                        </div>
                                    </div>
                                    <div className="bg-zinc-900/50 px-6 py-2 flex items-center justify-between">
                                         <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em]">Status: {list.isActive ? 'Ativa' : 'Encerrada'}</span>
                                         <a 
                                            href={clubProfile ? `/clubes/${clubProfile.slug}/listas/${eventId}/${list.id}` : '#'} 
                                            target="_blank" 
                                            rel="noopener noreferrer"
                                            className="text-[9px] font-bold text-primary flex items-center gap-1 hover:underline uppercase tracking-widest"
                                         >
                                             Visualizar página <ExternalLink className="w-2.5 h-2.5" />
                                         </a>
                                    </div>
                                </CardContent>
                            </Card>
                        ))
                    ) : (
                        <div className="text-center py-20 bg-zinc-900/10 rounded-3xl border border-dashed border-zinc-800">
                            <Users className="w-12 h-12 text-zinc-800 mx-auto mb-4" />
                            <h3 className="text-sm font-black uppercase text-zinc-500 tracking-[0.3em]">Nenhuma lista ativa</h3>
                            <p className="text-xs text-muted-foreground mt-2">Clique em "Nova Lista" para começar a receber nomes.</p>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
