
'use client';

import { useMemo } from 'react';
import type { NightclubProfile } from '@/types';
import { Header } from '@/components/header';
import Image from 'next/image';
import { Loader2, ShieldCheck, Edit, Calendar, Copy, Search, X, Trash2, Power, Plus, UserRound, LayoutDashboard } from 'lucide-react';
import { openClubAsSuperAdmin } from '@/hooks/use-managed-club';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useUser, useFirestore, useDoc, useMemoFirebase, updateDocument } from '@/firebase';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { collection, doc, getDocs, type DocumentReference } from 'firebase/firestore';
import { EditorPanel } from '@/components/editor-panel';
import { confirmAction } from '@/components/confirm-dialog';
import { createClub, setClubOwners } from '@/lib/club-admin';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { deleteDj, setAdminClaim } from '@/firebase/admin-actions';
import { getAuth } from 'firebase/auth';
import { useClubs } from '@/hooks/use-clubs';
import { Footer } from '@/components/footer';


const SUPER_ADMIN_EMAIL = "euques@gmail.com";
const CLUBS_PER_PAGE = 10;

type Person = { uid: string; name: string; email: string };
const personName = (p: Person) => p.name || p.email || `conta ${p.uid.slice(0, 6)}…`;

/** Quem administra a casa: a lista escolhida pelo super admin, ou (casa antiga) a conta com o ID da casa. */
const clubAdmins = (club: NightclubProfile) => club.adminUids ?? [club.id];

function ClubAdminCard({ club, currentUser, onClubDeleted, owners, onPickOwner }: { club: NightclubProfile, currentUser: any, onClubDeleted: (clubId: string) => void, owners: string, onPickOwner: () => void }) {
    const firestore = useFirestore();
    const { toast } = useToast();
    const eventCount = club.eventCount || 0;
    const [isPending, startTransition] = useTransition();

    const [isVerified, setIsVerified] = useState(club.verified || false);
    const [isSuperAdmin, setIsSuperAdmin] = useState(club.isSuperAdmin || false);
    const [isActive, setIsActive] = useState(club.isActive !== false); // Default to true
    
    const handleStatusChange = async (field: 'verified' | 'isSuperAdmin' | 'isActive', value: boolean) => {
        if (!firestore) return;

        startTransition(async () => {
             try {
                if (field === 'isSuperAdmin') {
                    await setAdminClaim(club.id, value);
                }

                const clubRef = doc(firestore, 'nightclubProfiles', club.id) as DocumentReference<NightclubProfile>;
                await updateDocument(clubRef, { [field]: value });

                if (field === 'verified') setIsVerified(value);
                if (field === 'isSuperAdmin') setIsSuperAdmin(value);
                if (field === 'isActive') setIsActive(value);

                // If the current user is changing their own admin status, force a token refresh
                if (club.id === currentUser.uid && field === 'isSuperAdmin') {
                    const auth = getAuth();
                    await auth.currentUser?.getIdToken(true);
                }

                toast({
                    title: 'Status do Clube atualizado!',
                    description: `O status de ${club.name} foi alterado com sucesso.`,
                });
            } catch (error: any) {
                console.error(`Failed to update club status for field ${field}:`, error);
                toast({
                    variant: "destructive",
                    title: 'Falha ao atualizar',
                    description: error.message || `Não foi possível alterar o status do clube.`,
                });
                // Revert UI on failure
                if (field === 'verified') setIsVerified(!value);
                if (field === 'isSuperAdmin') setIsSuperAdmin(!value);
                if (field === 'isActive') setIsActive(!value);
            }
        });
    };
    
    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text).then(() => {
             toast({
                title: 'UID Copiado!',
                description: 'O UID do clube foi copiado para a área de transferência.',
            });
        });
    }

    const handleDelete = () => {
        startTransition(async () => {
            try {
                await deleteDj(club.id);
                toast({
                    title: 'Clube Excluído!',
                    description: `${club.name} foi removido(a) permanentemente da plataforma.`
                });
                onClubDeleted(club.id);
            } catch (error: any) {
                console.error("Failed to delete club:", error);
                 toast({
                    variant: "destructive",
                    title: 'Falha ao excluir clube',
                    description: error.message || 'Ocorreu um erro inesperado.',
                });
            }
        });
    }


    return (
         <Card className="bg-card hover:bg-zinc-800/50 transition-colors">
            <div className="p-4 flex flex-col gap-4">
                {/* Club Info */}
                <div className='flex items-center gap-4 min-w-0'>
                    <Avatar className="h-14 w-14 border-2 border-zinc-700">
                        <AvatarImage src={club.profilePictureUrl} data-ai-hint="club logo" />
                        <AvatarFallback>{club.name ? club.name.substring(0, 2) : 'CL'}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                           {isVerified && <ShieldCheck className="w-4 h-4 text-blue-500 shrink-0" />}
                            <h4 className="font-bold truncate text-white">{club.name || 'Clube sem nome'}</h4>
                        </div>
                        <p className="text-sm text-muted-foreground truncate">{club.email}</p>
                         <div className="flex items-center gap-2 mt-1">
                            {!isActive && <p className="text-[10px] font-black uppercase text-red-500 bg-red-500/10 px-2 py-0.5 rounded">Inativo</p>}
                            {isSuperAdmin && <p className="text-[10px] font-black uppercase text-primary bg-primary/10 px-2 py-0.5 rounded">Super Admin</p>}
                        </div>
                         <div className="flex items-center gap-2 mt-1">
                            <p className="text-xs text-muted-foreground/60 font-mono truncate">UID: {club.id}</p>
                             <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground/60 hover:text-muted-foreground" onClick={() => copyToClipboard(club.id)}>
                                <Copy className="h-3 w-3" />
                            </Button>
                        </div>
                    </div>
                </div>

                <Separator className='bg-zinc-700/50' />

                {/* Dono */}
                <div className="flex items-center gap-3 rounded-xl bg-zinc-900 px-3 py-2.5">
                    <UserRound className="h-4 w-4 shrink-0 text-zinc-400" />
                    <p className="min-w-0 flex-1 truncate text-sm">
                        <span className="text-zinc-400">Dono: </span>
                        <span className={owners ? 'font-semibold text-white' : 'text-zinc-500'}>{owners || 'sem dono (só você administra)'}</span>
                    </p>
                    <button type="button" onClick={onPickOwner} className="h-8 shrink-0 rounded-full bg-zinc-700 px-3 text-[10px] font-bold uppercase tracking-[0.06em] text-white hover:bg-zinc-600">
                        {owners ? 'Trocar' : 'Escolher dono'}
                    </button>
                </div>

                {/* Actions */}
                <div className='grid grid-cols-2 gap-2'>
                    <Link href={`/super-admin/agenda/${club.id}`} className="flex-1">
                        <Button variant="outline" size="sm" className="w-full">
                            <Calendar className="mr-2 h-4 w-4"/>
                            Eventos ({eventCount})
                        </Button>
                    </Link>
                    <Link href={`/super-admin/perfil/${club.id}`} className="flex-1">
                        <Button variant="secondary" size="sm" className="w-full">
                            <Edit className="mr-2 h-4 w-4"/>
                            Editar Perfil
                        </Button>
                    </Link>
                </div>
                {/* Painel completo da casa (cardápio, agenda, listas, equipe...) como se fosse o dono */}
                <button
                    type="button"
                    onClick={() => openClubAsSuperAdmin(club.id)}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-white text-[11px] font-bold uppercase tracking-[0.06em] text-black hover:bg-zinc-200"
                >
                    <LayoutDashboard className="h-4 w-4" /> Abrir painel da casa
                </button>
                
                {/* Status Toggles */}
                 <div className='flex flex-wrap gap-4 items-center justify-between w-full pt-2'>
                    <div className='flex flex-wrap gap-4 items-center'>
                      <div className="flex items-center space-x-2">
                          <Switch 
                              id={`active-${club.id}`} 
                              checked={isActive}
                              onCheckedChange={(value) => handleStatusChange('isActive', value)}
                              disabled={isPending}
                          />
                          <Label htmlFor={`active-${club.id}`} className="text-xs font-bold uppercase tracking-[0.06em]">Perfil Ativo</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                          <Switch 
                              id={`verified-${club.id}`} 
                              checked={isVerified}
                              onCheckedChange={(value) => handleStatusChange('verified', value)}
                              disabled={isPending}
                          />
                          <Label htmlFor={`verified-${club.id}`} className="text-xs font-bold uppercase tracking-[0.06em]">Verificado</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                          <Switch 
                              id={`superadmin-${club.id}`}
                              checked={isSuperAdmin}
                              onCheckedChange={(value) => handleStatusChange('isSuperAdmin', value)}
                              disabled={isPending || club.email === SUPER_ADMIN_EMAIL}
                          />
                          <Label htmlFor={`superadmin-${club.id}`} className="text-xs font-bold uppercase tracking-[0.06em]">Super Admin</Label>
                      </div>
                    </div>

                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="destructive" size="sm" disabled={isPending}>
                               {isPending ? <Loader2 className="w-4 h-4 animate-spin"/> : <Trash2 className="w-4 h-4"/>}
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>Confirmar Exclusão</AlertDialogTitle>
                                <AlertDialogDescription>
                                    Você tem certeza que deseja excluir permanentemente <strong>{club.name}</strong>? Todos os seus dados, incluindo perfil, eventos, e arquivos (fotos, flyers) serão apagados. O acesso será revogado. <strong>Esta ação não pode ser desfeita.</strong>
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction onClick={handleDelete} disabled={isPending}>
                                    {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Excluir Clube
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </div>
            </div>
        </Card>
    );
}

function SuperAdminDashboard({ currentUser }: { currentUser: any }) {
    const { clubs: initialClubs, isLoading } = useClubs();
    const [searchTerm, setSearchTerm] = useState('');
    const [visibleCount, setVisibleCount] = useState(CLUBS_PER_PAGE);
    const [clubs, setClubs] = useState(initialClubs);

    useEffect(() => {
        setClubs(initialClubs);
    }, [initialClubs]);

    const firestore = useFirestore();
    const router = useRouter();
    const { toast } = useToast();

    // Contas (para mostrar e escolher o dono de cada casa)
    const [people, setPeople] = useState<Person[]>([]);
    const loadPeople = async () => {
        if (!firestore) return;
        const snap = await getDocs(collection(firestore, 'accounts')).catch(() => null);
        if (!snap) return;
        const list = new Map<string, Person>();
        snap.docs
            .filter(d => d.data().role !== 'staff')
            .forEach(d => list.set(d.id, { uid: d.id, name: String(d.data().nickname || d.data().name || ''), email: String(d.data().email || '') }));
        // Contas antigas que criaram a própria casa: o e-mail fica no perfil da casa
        (clubs || []).forEach(c => {
            if (!c || c.adminUids) return;
            const p = list.get(c.id);
            if (!p) list.set(c.id, { uid: c.id, name: '', email: c.email || '' });
            else if (!p.email && !p.name) list.set(c.id, { ...p, email: c.email || '' });
        });
        setPeople([...list.values()].sort((a, b) => personName(a).localeCompare(personName(b))));
    };
    useEffect(() => { loadPeople(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [firestore, clubs.length]);
    const personLabel = (uid: string, club: NightclubProfile) => {
        const p = people.find(x => x.uid === uid);
        if (p && (p.name || p.email)) return p.name || p.email;
        return uid === club.id ? (club.email || `criador de ${club.name}`) : `conta ${uid.slice(0, 6)}…`;
    };

    // Criar casa (sem dono, ou já com o dono)
    const [creating, setCreating] = useState(false);
    const [newName, setNewName] = useState('');
    const [newOwner, setNewOwner] = useState('');
    const [busy, setBusy] = useState(false);
    const create = async () => {
        if (!firestore || newName.trim().length < 2) return;
        setBusy(true);
        try {
            const owner = people.find(p => p.uid === newOwner);
            const { id } = await createClub(firestore, newName.trim(), owner ? { uid: owner.uid, email: owner.email } : undefined);
            toast({ title: 'Casa criada!', description: owner ? `${personName(owner)} já administra.` : 'Complete o perfil e escolha o dono quando quiser.' });
            setCreating(false);
            router.push(`/super-admin/perfil/${id}`);
        } catch (err) {
            const code = (err as { code?: string })?.code;
            toast({ variant: 'destructive', title: 'Não foi possível criar', description: code === 'permission-denied' ? 'Confira se as regras do banco foram publicadas.' : 'Tente de novo.' });
        } finally {
            setBusy(false);
        }
    };

    // Escolher o dono de uma casa
    const [pickFor, setPickFor] = useState<NightclubProfile | null>(null);
    const [pickSearch, setPickSearch] = useState('');
    const pickable = useMemo(() => {
        const t = pickSearch.trim().toLowerCase();
        return people.filter(p => !t || p.name.toLowerCase().includes(t) || p.email.toLowerCase().includes(t)).slice(0, 50);
    }, [people, pickSearch]);
    const chooseOwner = async (club: NightclubProfile, person: Person | null) => {
        if (!firestore) return;
        const who = person ? personName(person) : '';
        const ok = await confirmAction({
            title: person ? `${who} vira dono de ${club.name}?` : `Deixar ${club.name} sem dono?`,
            description: person
                ? 'Quem administra hoje deixa de administrar. Agenda, listas e cardápio continuam na casa.'
                : 'Só você administra até escolher um dono. Nada é apagado.',
            confirmText: person ? 'Passar a casa' : 'Tirar o dono',
            destructive: !person,
        });
        if (!ok) return;
        setBusy(true);
        try {
            const admins = person ? [person.uid] : [];
            await setClubOwners(firestore, club.id, admins);
            setClubs(prev => prev.map(c => (c.id === club.id ? { ...c, adminUids: admins } : c)));
            toast({ title: person ? 'Dono escolhido!' : 'Casa sem dono', description: person ? `${who} já administra pelo painel.` : undefined });
            setPickFor(null);
        } catch (err) {
            const code = (err as { code?: string })?.code;
            toast({ variant: 'destructive', title: 'Não foi possível salvar', description: code === 'permission-denied' ? 'Confira se as regras do banco foram publicadas.' : 'Tente de novo.' });
        } finally {
            setBusy(false);
        }
    };

    const handleClubDeleted = (clubId: string) => {
        setClubs(prevClubs => prevClubs.filter(club => club.id !== clubId));
    };

    const filteredClubs = useMemo(() => {
        if (!clubs) return [];
        return clubs.filter(club => {
            if (!club) return false;
            const term = searchTerm.toLowerCase();
            return (
                club.name?.toLowerCase().includes(term) ||
                club.email?.toLowerCase().includes(term) ||
                club.id.toLowerCase().includes(term)
            );
        });
    }, [clubs, searchTerm]);

    const visibleClubs = useMemo(() => {
        return filteredClubs.slice(0, visibleCount);
    }, [filteredClubs, visibleCount]);

    const handleLoadMore = () => {
        setVisibleCount(prev => prev + CLUBS_PER_PAGE);
    };

    return (
        <div className="space-y-8">
            <div className="text-left">
                <h1 className="text-3xl font-bold text-white tracking-wider">Painel Super Admin</h1>
                <p className="text-md text-muted-foreground mt-1">
                    Gerencie todos os clubes da plataforma.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" onClick={() => { setCreating(true); setNewName(''); setNewOwner(''); }} className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-[11px] font-bold uppercase tracking-[0.06em] text-black">
                        <Plus className="h-4 w-4" /> Criar casa
                    </button>
                    <Link href="/super-admin/contas" className="inline-flex h-10 items-center rounded-full bg-zinc-700 px-5 text-[11px] font-bold uppercase tracking-[0.06em] text-white hover:bg-zinc-600">
                        Contas e casas
                    </Link>
                </div>
            </div>
            
            <div className="relative max-w-lg">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input 
                    placeholder="Buscar por nome, e-mail ou UID..."
                    className="pl-10 h-11"
                    value={searchTerm}
                    onChange={(e) => {
                        setSearchTerm(e.target.value);
                        setVisibleCount(CLUBS_PER_PAGE); // Reset pagination on new search
                    }}
                />
                {searchTerm && (
                    <Button 
                        variant="ghost" 
                        size="icon" 
                        className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8"
                        onClick={() => setSearchTerm('')}
                    >
                        <X className="h-5 w-5 text-muted-foreground" />
                    </Button>
                )}
            </div>

            {isLoading && (
                <div className="flex justify-center items-center h-40">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
            )}
            {!isLoading && filteredClubs.length === 0 && (
                <p className="text-muted-foreground text-center py-10">
                    {searchTerm ? `Nenhum clube encontrado para "${searchTerm}".` : "Nenhum clube cadastrado na plataforma."}
                </p>
            )}

            <div className="space-y-3">
                {!isLoading && visibleClubs.map((club) => (
                    club && (
                        <ClubAdminCard
                            key={club.id}
                            club={club}
                            currentUser={currentUser}
                            onClubDeleted={handleClubDeleted}
                            owners={clubAdmins(club).map(uid => personLabel(uid, club)).join(', ')}
                            onPickOwner={() => { setPickFor(club); setPickSearch(''); }}
                        />
                    )
                ))}
            </div>
            
            {!isLoading && visibleCount < filteredClubs.length && (
                <div className="text-center pt-8">
                    <Button onClick={handleLoadMore}>Carregar mais</Button>
                </div>
            )}

            <EditorPanel
                open={creating}
                onOpenChange={setCreating}
                title="Criar casa"
                footer={
                    <button type="button" disabled={busy || newName.trim().length < 2} onClick={create} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-bold uppercase tracking-[0.06em] text-black disabled:opacity-40">
                        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Criar casa
                    </button>
                }
            >
                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label className="text-[11px] uppercase tracking-[0.08em] text-zinc-400">Nome da casa</Label>
                        <Input value={newName} onChange={e => setNewName(e.target.value)} maxLength={60} placeholder="Ex.: O Bar" className="h-12" />
                    </div>
                    <div className="space-y-2">
                        <Label className="text-[11px] uppercase tracking-[0.08em] text-zinc-400">Dono</Label>
                        <select value={newOwner} onChange={e => setNewOwner(e.target.value)} className="h-12 w-full rounded-xl border border-white/10 bg-zinc-900 px-3 text-sm outline-none focus:border-white/40">
                            <option value="">Sem dono por enquanto (escolho depois)</option>
                            {people.map(p => <option key={p.uid} value={p.uid}>{p.name && p.email ? `${p.name} · ${p.email}` : personName(p)}</option>)}
                        </select>
                        <p className="text-xs text-zinc-500">Sem dono, só você administra. Depois é só tocar em "Escolher dono" no card da casa.</p>
                    </div>
                </div>
            </EditorPanel>

            <EditorPanel open={!!pickFor} onOpenChange={open => { if (!open) setPickFor(null); }} title={pickFor ? `Dono de ${pickFor.name}` : 'Dono'}>
                {pickFor && (
                    <div className="space-y-3">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                            <Input value={pickSearch} onChange={e => setPickSearch(e.target.value)} placeholder="Buscar por nome ou e-mail" className="h-11 pl-9" />
                        </div>
                        <p className="text-xs text-zinc-500">A pessoa precisa ter conta (ela cria em "Entrar ou criar conta", no menu de qualquer casa).</p>
                        <ul className="space-y-2">
                            {pickable.map(p => {
                                const current = clubAdmins(pickFor).includes(p.uid);
                                return (
                                    <li key={p.uid}>
                                        <button type="button" disabled={busy || current} onClick={() => chooseOwner(pickFor, p)} className="flex w-full items-center gap-3 rounded-xl bg-zinc-900 px-3 py-2.5 text-left hover:bg-zinc-800 disabled:opacity-60">
                                            <UserRound className="h-4 w-4 shrink-0 text-zinc-400" />
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate text-sm font-semibold text-white">{personName(p)}</span>
                                                {p.name && <span className="block truncate text-xs text-zinc-400">{p.email}</span>}
                                            </span>
                                            {current && <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-zinc-400">Atual</span>}
                                        </button>
                                    </li>
                                );
                            })}
                            {pickable.length === 0 && <li className="text-sm text-zinc-500">Ninguém encontrado.</li>}
                        </ul>
                        {clubAdmins(pickFor).length > 0 && (
                            <button type="button" disabled={busy} onClick={() => chooseOwner(pickFor, null)} className="w-full pt-2 text-sm text-zinc-400 underline">Deixar sem dono</button>
                        )}
                    </div>
                )}
            </EditorPanel>
        </div>
    );
}


export default function SuperAdminPage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const router = useRouter();

    const nightclubProfileRef = useMemoFirebase(() => {
        if (!isUserLoading && user && firestore) {
            return doc(firestore, 'nightclubProfiles', user.uid);
        }
        return null;
    }, [user, isUserLoading, firestore]);

    const { data: nightclubProfile, isLoading: isProfileLoading } = useDoc<NightclubProfile>(nightclubProfileRef);
    
    useEffect(() => {
        if (!isUserLoading && !isProfileLoading) {
            if (!user || (user.email !== SUPER_ADMIN_EMAIL && !nightclubProfile?.isSuperAdmin)) {
                router.push('/');
            }
        }
    }, [user, isUserLoading, nightclubProfile, isProfileLoading, router]);

    if (isUserLoading || isProfileLoading || !user) {
        return (
             <div className="flex flex-col min-h-screen bg-background">
                <Header />
                <div className="flex-1 flex justify-center items-center">
                    <Loader2 className="w-12 h-12 animate-spin text-primary" />
                </div>
            </div>
        )
    }

    return (
         <div className="flex flex-col min-h-screen bg-background">
            <Header />
            <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-12">
                 <SuperAdminDashboard currentUser={user} />
            </main>
             <Footer />
        </div>
    );
}
