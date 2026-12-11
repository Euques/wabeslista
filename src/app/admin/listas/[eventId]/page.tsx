'use client';

import { useMemoFirebase, useCollection, useUser, useFirestore, useDoc, addDocument, updateDocument } from '@/firebase';
import { doc, collection, query, orderBy, getDocs, serverTimestamp, Timestamp } from 'firebase/firestore';
import { useRouter, useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Loader2, ListPlus, Trash2, ExternalLink, Users, ArrowLeft, Copy, Download, ScanLine, ListChecks, Timer, Settings2, Cake, Camera, Crown } from 'lucide-react';
import { Header } from '@/components/header';
import type { NightclubProfile, Event, GuestList } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { usePhotoCropper } from '@/components/photo-crop';
import { brtInputToDate, dateToBrtInput, deleteGuestList, formatCountdown, getGuestListPath, getListClosesAt, useNow } from '@/lib/guest-list';
import { formatInBRT, getSafeDate, listDisplayTitle } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { confirmAction } from '@/components/confirm-dialog';
import { usePanelClub } from '@/hooks/use-panel-club';

function parseLimit(value: string): number | null {
    const n = parseInt(value.trim(), 10);
    return Number.isFinite(n) && n > 0 ? n : null;
}

/** Valor do campo de timer -> Timestamp (ou null = sem timer). Retorna undefined se inválido. */
function parseClosesAt(value: string): Timestamp | null | undefined {
    if (!value.trim()) return null;
    const date = brtInputToDate(value);
    return date ? Timestamp.fromDate(date) : undefined;
}

/** Campo de data/hora do timer, com atalhos. */
function ClosesAtField({ id, value, onChange, eventDate }: { id: string; value: string; onChange: (v: string) => void; eventDate: Date | null }) {
    return (
        <div className="space-y-2">
            <Label htmlFor={id} className="text-xs uppercase tracking-[0.06em] text-muted-foreground">
                Encerrar automaticamente em (horário de Brasília, opcional)
            </Label>
            <Input
                id={id}
                type="datetime-local"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="h-12"
            />
            <div className="flex flex-wrap gap-2">
                {eventDate && (
                    <Button type="button" variant="outline" size="sm" className="rounded-full text-[10px] uppercase tracking-[0.06em]" onClick={() => onChange(dateToBrtInput(eventDate))}>
                        No horário do evento
                    </Button>
                )}
                {value && (
                    <Button type="button" variant="ghost" size="sm" className="rounded-full text-[10px] uppercase tracking-[0.06em] text-zinc-400" onClick={() => onChange('')}>
                        Sem timer
                    </Button>
                )}
            </div>
            <p className="text-xs text-muted-foreground">
                {value ? 'Nesse horário a lista para de aceitar nomes sozinha.' : 'Sem timer: a lista fica aberta até você encerrar.'}
            </p>
        </div>
    );
}

export default function EventListsPage() {
    // Casa ativa do painel (a conta pode administrar mais de uma casa)
    const { user, isLoading: isUserLoading, clubId, base, producerUid } = usePanelClub();
    const firestore = useFirestore();
    const router = useRouter();
    const { eventId } = useParams();
    const { toast } = useToast();

    const [newListTitle, setNewListTitle] = useState('');
    const [newListLimit, setNewListLimit] = useState('');
    const [newListPublic, setNewListPublic] = useState(false);
    const [isCreating, setIsCreating] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [newListClosesAt, setNewListClosesAt] = useState('');

    // Edição de limite e timer de uma lista existente
    const [editingList, setEditingList] = useState<GuestList | null>(null);
    const [editLimit, setEditLimit] = useState('');
    const [editClosesAt, setEditClosesAt] = useState('');
    const [editTitle, setEditTitle] = useState('');
    const [editPhoto, setEditPhoto] = useState<string | null>(null);
    const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
    const [isSavingEdit, setIsSavingEdit] = useState(false);
    const now = useNow(1000);

    const clubProfileRef = useMemoFirebase(() => {
        if (!user || !firestore || !clubId) return null;
        return doc(firestore, 'nightclubProfiles', clubId!);
    }, [user, firestore, clubId]);

    const { data: clubProfile } = useDoc<NightclubProfile>(clubProfileRef);

    const eventRef = useMemoFirebase(() => {
        if (!user || !firestore || !eventId || !clubId) return null;
        return doc(firestore, 'nightclubProfiles', clubId!, 'agenda', eventId as string);
    }, [user, firestore, eventId, clubId]);

    const { data: event, isLoading: isEventLoading } = useDoc<Event>(eventRef);
    // Produtor: só os eventos dele
    useEffect(() => {
        if (producerUid && event && event.producerUid !== producerUid) router.replace(`${base}/listas`);
    }, [producerUid, event, base, router]);

    const listsQuery = useMemoFirebase(() => {
        if (!firestore || !clubId || !eventId) return null;
        return query(
            collection(firestore, 'nightclubProfiles', clubId!, 'agenda', eventId as string, 'guestLists'),
            orderBy('createdAt', 'desc')
        );
    }, [firestore, clubId, eventId]);

    const { data: lists, isLoading: areListsLoading } = useCollection<GuestList>(listsQuery);

    useEffect(() => {
        if (!isUserLoading && !user) router.push('/login');
    }, [user, isUserLoading, router]);

    const listDocRef = (listId: string) => {
        if (!firestore || !clubId || !eventId) return null;
        return doc(firestore, 'nightclubProfiles', clubId!, 'agenda', eventId as string, 'guestLists', listId);
    };

    const handleCreateList = async () => {
        if (!firestore || !clubId || !eventId || !newListTitle.trim()) return;
        const closesAt = parseClosesAt(newListClosesAt);
        if (closesAt === undefined) {
            toast({ variant: 'destructive', title: 'Horário inválido', description: 'Confira a data e a hora do timer.' });
            return;
        }
        if (closesAt && closesAt.toMillis() <= Date.now()) {
            toast({ variant: 'destructive', title: 'Horário no passado', description: 'O timer precisa terminar no futuro.' });
            return;
        }
        setIsCreating(true);
        try {
            const colRef = collection(firestore, 'nightclubProfiles', clubId!, 'agenda', eventId as string, 'guestLists');
            await addDocument(colRef, {
                title: newListTitle.trim(),
                isActive: true,
                createdAt: serverTimestamp(),
                guestCount: 0,
                maxGuests: parseLimit(newListLimit),
                isPublic: newListPublic,
                closesAt,
            });
            setNewListTitle('');
            setNewListLimit('');
            setNewListPublic(false);
            setNewListClosesAt('');
            setIsDialogOpen(false);
            toast({ title: 'Lista Criada!', description: 'O link já está pronto para ser compartilhado.' });
        } catch (e) {
            console.error("Erro ao criar lista:", e);
            toast({ variant: 'destructive', title: 'Erro', description: 'Não foi possível criar a lista.' });
        } finally {
            setIsCreating(false);
        }
    };

    const handleToggleActive = async (list: GuestList, isActive: boolean) => {
        const ref = listDocRef(list.id);
        if (!ref) return;
        // Reabrir uma lista cujo timer já passou: remove o timer, senão ela continuaria fechada.
        const closesAt = getListClosesAt(list);
        const clearTimer = isActive && !!closesAt && closesAt.getTime() <= Date.now();
        try {
            await updateDocument(ref, clearTimer ? { isActive, closesAt: null } : { isActive });
            toast({
                title: isActive ? 'Lista reaberta' : 'Lista encerrada',
                description: isActive
                    ? (clearTimer ? 'O timer já tinha terminado e foi removido. O link voltou a aceitar nomes.' : 'O link voltou a aceitar nomes.')
                    : 'O link não aceita mais nomes.',
            });
        } catch (e) {
            toast({ variant: 'destructive', title: 'Erro ao atualizar a lista' });
        }
    };

    const handleTogglePublic = async (list: GuestList, isPublic: boolean) => {
        const ref = listDocRef(list.id);
        if (!ref) return;
        try {
            await updateDocument(ref, { isPublic });
            toast({
                title: isPublic ? 'Lista pública' : 'Lista privada',
                description: isPublic ? 'O botão da lista aparece na página do evento.' : 'Só quem tiver o link consegue acessar.',
            });
        } catch (e) {
            toast({ variant: 'destructive', title: 'Erro ao atualizar a lista' });
        }
    };

    const openEdit = (list: GuestList) => {
        setEditingList(list);
        setEditLimit(list.maxGuests != null ? String(list.maxGuests) : '');
        setEditClosesAt(dateToBrtInput(getListClosesAt(list)));
        setEditTitle(list.title);
        setEditPhoto(list.photo || null);
    };

    const cropper = usePhotoCropper();
    const handlePickPhoto = async (file: File | undefined) => {
        if (!file) return;
        setIsProcessingPhoto(true);
        try {
            const data = await cropper.pick(file, 'list');
            if (data) setEditPhoto(data);
        } catch (e: any) {
            toast({ variant: 'destructive', title: 'Foto inválida', description: e?.message || 'Tente outra imagem.' });
        } finally {
            setIsProcessingPhoto(false);
        }
    };

    const handleSaveEdit = async () => {
        if (!editingList) return;
        const ref = listDocRef(editingList.id);
        if (!ref) return;
        const maxGuests = parseLimit(editLimit);
        if (editLimit.trim() !== '' && maxGuests === null) {
            toast({ variant: 'destructive', title: 'Limite inválido', description: 'Use um número inteiro maior que zero, ou deixe vazio para sem limite.' });
            return;
        }
        const closesAt = parseClosesAt(editClosesAt);
        if (closesAt === undefined) {
            toast({ variant: 'destructive', title: 'Horário inválido', description: 'Confira a data e a hora do timer.' });
            return;
        }
        const isBirthday = editingList.type === 'birthday';
        const title = editTitle.trim();
        if (!isBirthday && !title) {
            toast({ variant: 'destructive', title: 'Nome da lista', description: 'Dê um nome para a lista.' });
            return;
        }
        setIsSavingEdit(true);
        try {
            // Lista de aniversário: nome e foto são do próprio aniversariante
            await updateDocument(ref, isBirthday ? { maxGuests, closesAt } : { maxGuests, closesAt, title, photo: editPhoto });
            setEditingList(null);
            const parts = [
                maxGuests ? `Máximo de ${maxGuests} nomes` : 'Nomes ilimitados',
                closesAt ? `encerra em ${formatInBRT(closesAt.toDate(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : 'sem timer',
            ];
            toast({ title: 'Lista atualizada', description: parts.join(' · ') + '.' });
        } catch (e) {
            toast({ variant: 'destructive', title: 'Erro ao atualizar a lista' });
        } finally {
            setIsSavingEdit(false);
        }
    };

    const handleDeleteList = async (listId: string) => {
        if (!firestore || !clubId || !eventId) return;
        if (!(await confirmAction({
            title: 'Remover esta lista e todos os nomes dela?',
            description: 'O link e os QR codes deixarão de funcionar.',
            confirmText: 'Remover lista',
            destructive: true,
        }))) return;
        try {
            await deleteGuestList(firestore, clubId!, eventId as string, listId);
            toast({ title: 'Lista Removida' });
        } catch (e) {
            toast({ variant: 'destructive', title: 'Erro ao remover' });
        }
    };

    const copyListUrl = (listId: string) => {
        if (!clubProfile) return;
        const url = `${window.location.origin}${getGuestListPath(clubProfile.slug, eventId as string, listId, window.location.hostname)}`;

        navigator.clipboard.writeText(url).then(() => {
            toast({ title: 'Link Copiado!', description: 'Envie para seus promoters ou convidados.' });
        });
    };

    const exportGuests = async (list: GuestList) => {
        if (!firestore || !clubId || !eventId) return;
        setIsExporting(true);
        try {
            const guestsRef = collection(firestore, 'nightclubProfiles', clubId!, 'agenda', eventId as string, 'guestLists', list.id, 'guests');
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

    const eventDate = getSafeDate(event.date);

    return (
        <div className="flex flex-col min-h-screen bg-background text-white">
            <Header />
            <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-8">
                <div className="space-y-4">
                    <Button variant="ghost" onClick={() => router.push(`${base}/listas`)} className="mb-2">
                        <ArrowLeft className="mr-2 h-4 w-4" /> Voltar
                    </Button>
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div>
                            <h1 className="text-3xl font-black uppercase tracking-tighter">{event.title}</h1>
                            <p className="text-muted-foreground text-sm uppercase tracking-[0.06em] mt-1">Gerenciamento de Listas de Convidados</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                variant="outline"
                                onClick={() => router.push(`${base}/listas/${eventId}/portaria`)}
                                className="h-12 rounded-full px-6 font-black uppercase text-xs tracking-[0.06em]"
                            >
                                <ScanLine className="mr-2 h-5 w-5" /> Portaria / Check-in
                            </Button>
                            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                                <DialogTrigger asChild>
                                    <Button className="h-12 rounded-full px-6 font-black uppercase text-xs tracking-[0.06em]">
                                        <ListPlus className="mr-2 h-5 w-5" /> Nova Lista
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="bg-card">
                                    <DialogHeader>
                                        <DialogTitle className="uppercase tracking-[0.06em] font-black">Criar Nova Lista</DialogTitle>
                                    </DialogHeader>
                                    <div className="space-y-4 py-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="list-title" className="text-xs uppercase tracking-[0.06em] text-muted-foreground">Nome da lista</Label>
                                            <Input
                                                id="list-title"
                                                placeholder="Ex: Lista VIP, Promoter João, etc."
                                                value={newListTitle}
                                                onChange={(e) => setNewListTitle(e.target.value)}
                                                className="h-12"
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' && newListTitle.trim() && !isCreating) {
                                                        handleCreateList();
                                                    }
                                                }}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="list-limit" className="text-xs uppercase tracking-[0.06em] text-muted-foreground">Limite de nomes (opcional)</Label>
                                            <Input
                                                id="list-limit"
                                                type="number"
                                                min={1}
                                                inputMode="numeric"
                                                placeholder="Sem limite"
                                                value={newListLimit}
                                                onChange={(e) => setNewListLimit(e.target.value)}
                                                className="h-12"
                                            />
                                            <p className="text-xs text-muted-foreground">Deixe vazio para aceitar nomes ilimitados.</p>
                                        </div>
                                        <ClosesAtField id="list-closes-at" value={newListClosesAt} onChange={setNewListClosesAt} eventDate={eventDate} />
                                        <label className="flex items-start gap-3 rounded-xl bg-black p-4 cursor-pointer">
                                            <Switch checked={newListPublic} onCheckedChange={setNewListPublic} className="mt-0.5" />
                                            <span className="space-y-1">
                                                <span className="block text-sm font-bold">Lista pública</span>
                                                <span className="block text-xs text-muted-foreground">
                                                    {newListPublic
                                                        ? 'O botão da lista aparece na página do evento, junto com os outros botões.'
                                                        : 'Não aparece na página do evento: só quem receber o link consegue colocar nomes.'}
                                                </span>
                                            </span>
                                        </label>
                                    </div>
                                    <DialogFooter>
                                        <Button onClick={handleCreateList} disabled={isCreating || !newListTitle.trim()} className="w-full h-12">
                                            {isCreating ? <Loader2 className="animate-spin" /> : 'Confirmar e Criar'}
                                        </Button>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                        </div>
                    </div>
                </div>

                <div className="grid gap-4">
                    {areListsLoading ? (
                        <div className="flex justify-center py-12"><Loader2 className="animate-spin" /></div>
                    ) : lists && lists.length > 0 ? (
                        lists.map((list) => {
                            const closesAt = getListClosesAt(list);
                            const timerExpired = !!closesAt && closesAt.getTime() <= now;
                            const acceptingNames = !!list.isActive && !timerExpired;
                            return (
                            <Card key={list.id} className="bg-card overflow-hidden">
                                <CardContent className="p-0">
                                    <div className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
                                        <div className="flex items-center gap-4">
                                            {list.type === 'birthday' && list.birthday?.photo ? (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img src={list.birthday.photo} alt="" className="w-12 h-12 rounded-full object-cover border-2 border-pink-400 shrink-0" />
                                            ) : list.photo ? (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img src={list.photo} alt="" className="w-12 h-12 rounded-full object-cover shrink-0" />
                                            ) : (
                                                <div className="w-12 h-12 rounded-full bg-card flex items-center justify-center shrink-0">
                                                    <Users className="w-6 h-6 text-zinc-500" />
                                                </div>
                                            )}
                                            <div>
                                                {list.type === 'birthday' && (
                                                    <p className="flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.06em] text-pink-400">
                                                        <Cake className="w-3 h-3" /> Aniversário · criada pelo cliente
                                                    </p>
                                                )}
                                                <h3 className="font-bold text-lg uppercase tracking-tight">{listDisplayTitle(list)}</h3>
                                                <p className="text-xs text-muted-foreground font-black uppercase tracking-[0.06em] mt-0.5">
                                                    {list.guestCount || 0}{list.maxGuests ? ` / ${list.maxGuests}` : ' (ilimitado)'} convidados na lista
                                                </p>
                                                {closesAt && (
                                                    <p className={`mt-1 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.06em] ${timerExpired ? 'text-zinc-500' : 'text-primary'}`}>
                                                        <Timer className="w-3 h-3" />
                                                        {timerExpired
                                                            ? `Timer encerrou em ${formatInBRT(closesAt, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`
                                                            : `Encerra em ${formatCountdown(closesAt.getTime() - now)} · ${formatInBRT(closesAt, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2">
                                            <Button size="sm" onClick={() => router.push(`${base}/listas/${eventId}/${list.id}`)} className="rounded-full text-[10px] uppercase font-black tracking-[0.06em] h-10 px-4">
                                                <ListChecks className="mr-2 h-3.5 w-3.5" /> Ver nomes
                                            </Button>
                                            <Button variant="outline" size="sm" onClick={() => copyListUrl(list.id)} className="rounded-full text-[10px] uppercase font-black tracking-[0.06em] h-10 px-4">
                                                <Copy className="mr-2 h-3.5 w-3.5" /> Copiar Link
                                            </Button>
                                            <Button variant="secondary" size="sm" onClick={() => exportGuests(list)} disabled={isExporting} className="rounded-full text-[10px] uppercase font-black tracking-[0.06em] h-10 px-4">
                                                <Download className="mr-2 h-3.5 w-3.5" /> Exportar TXT
                                            </Button>
                                            <Button variant="ghost" size="icon" onClick={() => handleDeleteList(list.id)} className="text-destructive hover:bg-destructive/10 rounded-full h-10 w-10" aria-label="Remover lista">
                                                <Trash2 className="h-5 w-5" />
                                            </Button>
                                        </div>
                                    </div>
                                    <div className="bg-card px-6 py-3 flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex flex-wrap items-center gap-5">
                                            <label className="flex items-center gap-2 cursor-pointer">
                                                <Switch checked={acceptingNames} onCheckedChange={(v) => handleToggleActive(list, v)} />
                                                <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-[0.06em]">
                                                    {acceptingNames ? 'Aberta para nomes' : timerExpired && list.isActive ? 'Encerrada pelo timer' : 'Encerrada'}
                                                </span>
                                            </label>
                                            <label className="flex items-center gap-2 cursor-pointer">
                                                <Switch checked={!!list.isPublic} onCheckedChange={(v) => handleTogglePublic(list, v)} />
                                                <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-[0.06em]">
                                                    {list.isPublic ? 'Pública (na página do evento)' : 'Privada (só com link)'}
                                                </span>
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => openEdit(list)}
                                                className="flex items-center gap-1.5 text-[9px] font-bold text-zinc-400 uppercase tracking-[0.06em] hover:text-white underline-offset-4 hover:underline"
                                            >
                                                <Settings2 className="w-3 h-3" />
                                                Limite: {list.maxGuests ? list.maxGuests : 'ilimitado'} · Timer: {closesAt ? formatInBRT(closesAt, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'sem timer'} · alterar
                                            </button>
                                        </div>
                                        <a
                                            href={clubProfile ? getGuestListPath(clubProfile.slug, eventId as string, list.id) : '#'}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-[9px] font-bold text-primary flex items-center gap-1 hover:underline uppercase tracking-[0.06em]"
                                        >
                                            Visualizar página <ExternalLink className="w-2.5 h-2.5" />
                                        </a>
                                    </div>
                                </CardContent>
                            </Card>
                            );
                        })
                    ) : (
                        <div className="text-center py-20 rounded-3xl bg-card">
                            <Users className="w-12 h-12 text-zinc-500 mx-auto mb-4" />
                            <h3 className="text-sm font-black uppercase text-zinc-500 tracking-[0.06em]">Nenhuma lista ativa</h3>
                            <p className="text-xs text-muted-foreground mt-2">Clique em "Nova Lista" para começar a receber nomes.</p>
                        </div>
                    )}
                </div>
            </main>

            {/* Editar limite e timer de uma lista */}
            <Dialog open={!!editingList} onOpenChange={(open) => { if (!open) setEditingList(null); }}>
                <DialogContent className="bg-card">
                    <DialogHeader>
                        <DialogTitle className="uppercase tracking-[0.06em] font-black">{editingList?.title}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        {editingList?.type !== 'birthday' && (
                            <>
                                {/* Foto e nome: aparecem na página da lista e no ingresso com QR */}
                                <div className="flex items-center gap-4">
                                    <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-black ring-4 ring-zinc-700">
                                        {editPhoto ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={editPhoto} alt="" className="h-full w-full object-cover" />
                                        ) : clubProfile?.profilePictureUrl ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={clubProfile.profilePictureUrl} alt="" className="h-full w-full object-cover opacity-60" />
                                        ) : (
                                            <Crown className="h-8 w-8 text-zinc-400" />
                                        )}
                                    </div>
                                    <div className="space-y-2">
                                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-white px-4 py-2 text-[10px] font-black uppercase tracking-[0.06em] text-black hover:bg-zinc-200">
                                            {isProcessingPhoto ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
                                            {editPhoto ? 'Trocar foto' : 'Escolher foto'}
                                            <input type="file" accept="image/*" className="hidden" onChange={(e) => { handlePickPhoto(e.target.files?.[0]); e.target.value = ''; }} />
                                            {cropper.dialog}
                                        </label>
                                        {editPhoto && (
                                            <button type="button" onClick={() => setEditPhoto(null)} className="block text-[10px] uppercase tracking-[0.06em] text-zinc-400 hover:text-white">
                                                Remover foto
                                            </button>
                                        )}
                                        <p className="text-xs text-muted-foreground">{editPhoto ? 'Foto da lista.' : 'Sem foto: usa a foto do clube.'}</p>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="edit-title" className="text-xs uppercase tracking-[0.06em] text-muted-foreground">Nome da lista</Label>
                                    <Input
                                        id="edit-title"
                                        placeholder="Ex: VIP até meia-noite"
                                        value={editTitle}
                                        onChange={(e) => setEditTitle(e.target.value)}
                                        maxLength={60}
                                        className="h-12"
                                    />
                                </div>
                            </>
                        )}
                        <div className="space-y-2">
                            <Label htmlFor="edit-limit" className="text-xs uppercase tracking-[0.06em] text-muted-foreground">Limite de nomes</Label>
                            <Input
                                id="edit-limit"
                                type="number"
                                min={1}
                                inputMode="numeric"
                                placeholder="Sem limite"
                                value={editLimit}
                                onChange={(e) => setEditLimit(e.target.value)}
                                className="h-12"
                            />
                            <p className="text-xs text-muted-foreground">Deixe vazio para aceitar nomes ilimitados.</p>
                        </div>
                        <ClosesAtField id="edit-closes-at" value={editClosesAt} onChange={setEditClosesAt} eventDate={eventDate} />
                    </div>
                    <DialogFooter>
                        <Button onClick={handleSaveEdit} disabled={isSavingEdit} className="w-full h-12">
                            {isSavingEdit ? <Loader2 className="animate-spin" /> : 'Salvar'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
