'use client';

import type { NightclubProfile } from '@/types';
import { Header } from '@/components/header';
import { Loader2, ShieldCheck, Edit, Calendar, Copy, Search, X, Trash2, Plus, UserRound, LayoutDashboard, Ticket } from 'lucide-react';
import { openClubAsSuperAdmin } from '@/hooks/use-managed-club';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useUser, useFirestore, useDoc, useMemoFirebase, updateDocument } from '@/firebase';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { collection, doc, getDocs, type DocumentReference } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { useClubEventCounts } from '@/hooks/use-club-event-counts';
import { EditorPanel } from '@/components/editor-panel';
import { confirmAction } from '@/components/confirm-dialog';
import { createClub, setClubOwners } from '@/lib/club-admin';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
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
import { cn } from '@/lib/utils';
import { formatFee, MAX_TICKET_FEE, parseFee } from '@/lib/ticket-fee';


const SUPER_ADMIN_EMAIL = "euques@gmail.com";
const CLUBS_PER_PAGE = 10;
const STATUS_LABEL = { isActive: 'Perfil ativo', verified: 'Verificado', isSuperAdmin: 'Super admin' } as const;

type Person = { uid: string; name: string; email: string };
const personName = (p: Person) => p.name || p.email || `conta ${p.uid.slice(0, 6)}…`;

/** Quem administra a casa: a lista escolhida pelo super admin, ou (casa antiga) a conta com o ID da casa. */
const clubAdmins = (club: NightclubProfile) => club.adminUids ?? [club.id];

type StatusField = 'verified' | 'isSuperAdmin' | 'isActive';

const isActiveClub = (club: NightclubProfile) => club.isActive !== false; // ausente = ativo

type Section = 'ativas' | 'inativas';

/** Taxa da plataforma sobre os ingressos desta casa. */
function TicketFeeRow({ club }: { club: NightclubProfile }) {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [saved, setSaved] = useState(club.ticketFeePercent || 0);
    const [text, setText] = useState(String(saved).replace('.', ','));
    const [saving, setSaving] = useState(false);
    const value = parseFee(text);
    const changed = value !== saved;

    const save = async () => {
        if (!firestore || value === null) return;
        setSaving(true);
        try {
            await updateDocument(doc(firestore, 'nightclubProfiles', club.id) as DocumentReference<NightclubProfile>, { ticketFeePercent: value });
            setSaved(value);
            toast({ title: 'Taxa salva', description: `${club.name}: ${formatFee(value)} por ingresso.` });
        } catch {
            toast({ variant: 'destructive', title: 'Não foi possível salvar a taxa', description: 'Tente de novo.' });
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={e => { e.preventDefault(); save(); }} className="flex items-center gap-3 rounded-xl bg-zinc-900 px-3 py-2.5">
            <Ticket className="h-4 w-4 shrink-0 text-zinc-400" />
            <label htmlFor={`fee-${club.id}`} className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-white">Sua taxa por ingresso</span>
                <span className={cn('block text-xs', value === null ? 'text-red-400' : 'text-zinc-400')}>{value === null ? `Use um número de 0 a ${MAX_TICKET_FEE}` : value === 0 ? 'Sem taxa' : 'Somada ao preço'}</span>
            </label>
            {changed && (
                <button type="submit" disabled={saving || value === null} className="h-8 shrink-0 rounded-full bg-white px-3 text-[10px] font-bold uppercase tracking-[0.06em] text-black disabled:opacity-40">Salvar</button>
            )}
            <div className="flex shrink-0 items-center gap-1">
                <Input id={`fee-${club.id}`} inputMode="decimal" value={text} onChange={e => setText(e.target.value)} className="h-9 w-14 text-center font-bold" />
                <span className="text-sm font-bold text-zinc-400">%</span>
            </div>
        </form>
    );
}

/** Uma casa na lista: fechada mostra só o resumo; aberta, o dono, as ações e a situação. */
function ClubAdminItem({ club, currentUser, onStatusChange, onClubDeleted, owners, ownerLines, onPickOwner }: {
    club: NightclubProfile;
    currentUser: User;
    onStatusChange: (clubId: string, field: StatusField, value: boolean) => void;
    onClubDeleted: (clubId: string) => void;
    owners: string;
    /** Cada dono em duas linhas: nome e e-mail. */
    ownerLines: { uid: string; name: string; detail: string }[];
    onPickOwner: () => void;
}) {
    const firestore = useFirestore();
    const { toast } = useToast();
    const counts = useClubEventCounts(club.id);
    const [isPending, startTransition] = useTransition();
    // Vem da lista do painel: ao ligar/desligar "Perfil ativo" a casa muda de seção (e este item é recriado)
    const status: Record<StatusField, boolean> = {
        isActive: isActiveClub(club),
        verified: !!club.verified,
        isSuperAdmin: !!club.isSuperAdmin,
    };

    const handleStatusChange = (field: StatusField, value: boolean) => {
        if (!firestore) return;
        onStatusChange(club.id, field, value);
        startTransition(async () => {
            try {
                if (field === 'isSuperAdmin') await setAdminClaim(await currentUser.getIdToken(), club.id, value);
                await updateDocument(doc(firestore, 'nightclubProfiles', club.id) as DocumentReference<NightclubProfile>, { [field]: value });
                // Mudou o próprio acesso de super admin: renova o token
                if (field === 'isSuperAdmin' && club.id === currentUser.uid) await getAuth().currentUser?.getIdToken(true);
                toast({ title: 'Casa atualizada', description: `${club.name}: ${STATUS_LABEL[field]} ${value ? 'ligado' : 'desligado'}.` });
            } catch (error) {
                console.error(`Falha ao alterar ${field}:`, error);
                onStatusChange(club.id, field, !value);
                toast({ variant: 'destructive', title: 'Não foi possível alterar', description: (error as Error)?.message || 'Tente de novo.' });
            }
        });
    };

    const copyId = () => {
        navigator.clipboard.writeText(club.id).then(() => toast({ title: 'UID copiado' }));
    };

    const handleDelete = () => {
        startTransition(async () => {
            try {
                await deleteDj(await currentUser.getIdToken(), club.id);
                toast({ title: 'Casa excluída', description: `${club.name} foi removida da plataforma.` });
                onClubDeleted(club.id);
            } catch (error) {
                console.error('Falha ao excluir casa:', error);
                toast({ variant: 'destructive', title: 'Não foi possível excluir', description: (error as Error)?.message || 'Tente de novo.' });
            }
        });
    };

    return (
        <AccordionItem value={club.id} className="rounded-2xl border-0 bg-card">
            <AccordionTrigger className="px-4 py-3 text-left hover:no-underline">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar className={cn('h-11 w-11 border-2 border-zinc-700', !status.isActive && 'opacity-60 grayscale')}>
                        <AvatarImage src={club.profilePictureUrl} alt={club.name} className="object-cover" />
                        <AvatarFallback>{club.name ? club.name.substring(0, 2).toUpperCase() : 'CL'}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                            {status.verified && <ShieldCheck className="h-4 w-4 shrink-0 text-blue-500" />}
                            <span className="truncate text-sm font-bold text-white">{club.name || 'Casa sem nome'}</span>
                            {status.isSuperAdmin && <span className="shrink-0 rounded bg-primary/10 px-2 py-0.5 text-[10px] font-black uppercase text-primary">Super admin</span>}
                        </div>
                        <span className="block truncate text-xs font-normal text-zinc-400">
                            {owners || 'sem dono'}
                            {counts && ` · ${counts.upcoming} na agenda`}
                        </span>
                    </div>
                </div>
            </AccordionTrigger>
            <AccordionContent className="flex flex-col gap-4 px-4 pt-1">
                <div className="min-w-0">
                    {club.email && <p className="truncate text-sm text-muted-foreground">{club.email}</p>}
                    <button type="button" onClick={copyId} className="mt-1 flex max-w-full items-center gap-1.5 text-xs text-muted-foreground/60 hover:text-muted-foreground" aria-label="Copiar UID">
                        <span className="truncate font-mono">UID: {club.id}</span>
                        <Copy className="h-3 w-3 shrink-0" />
                    </button>
                </div>

                {/* Dono */}
                <div className="flex items-center gap-3 rounded-xl bg-zinc-900 px-3 py-2.5">
                    <UserRound className="h-4 w-4 shrink-0 text-zinc-400" />
                    {/* Duas linhas: nome em cima, e-mail embaixo (sem nome, "Dono" em cima) */}
                    <div className="min-w-0 flex-1 space-y-1">
                        {ownerLines.length === 0 && (
                            <p>
                                <span className="block text-sm font-semibold text-white">Sem dono</span>
                                <span className="block text-xs text-zinc-400">Só você administra</span>
                            </p>
                        )}
                        {ownerLines.map(o => (
                            <p key={o.uid}>
                                <span className="block truncate text-sm font-semibold text-white">{o.name || 'Dono'}</span>
                                <span className="block break-words text-xs text-zinc-400">{o.detail}</span>
                            </p>
                        ))}
                    </div>
                    <button type="button" onClick={onPickOwner} className="h-8 shrink-0 rounded-full bg-zinc-700 px-3 text-[10px] font-bold uppercase tracking-[0.06em] text-white hover:bg-zinc-600">
                        {owners ? 'Trocar' : 'Escolher dono'}
                    </button>
                </div>

                <TicketFeeRow club={club} />

                {/* Ações */}
                <div className="grid grid-cols-2 gap-2">
                    <Link href={`/super-admin/agenda/${club.id}`} className="flex h-10 items-center justify-center gap-2 rounded-full border border-white/15 px-3 text-[11px] font-bold uppercase tracking-[0.06em] text-white hover:bg-white/10">
                        <Calendar className="h-4 w-4 shrink-0" />
                        <span className="truncate">
                            {counts ? `Eventos (${counts.total})` : 'Eventos'}
                        </span>
                    </Link>
                    <Link href={`/super-admin/perfil/${club.id}`} className="flex h-10 items-center justify-center gap-2 rounded-full border border-white/15 px-3 text-[11px] font-bold uppercase tracking-[0.06em] text-white hover:bg-white/10">
                        <Edit className="h-4 w-4 shrink-0" /> Editar perfil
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

                {/* Situação da casa */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
                    {(Object.keys(STATUS_LABEL) as StatusField[]).map(field => (
                        <div key={field} className="flex items-center gap-2">
                            <Switch
                                id={`${field}-${club.id}`}
                                checked={status[field]}
                                onCheckedChange={value => handleStatusChange(field, value)}
                                disabled={isPending || (field === 'isSuperAdmin' && club.email === SUPER_ADMIN_EMAIL)}
                            />
                            <Label htmlFor={`${field}-${club.id}`} className="text-xs font-bold uppercase tracking-[0.06em]">{STATUS_LABEL[field]}</Label>
                        </div>
                    ))}

                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="destructive" size="icon" className="ml-auto h-10 w-10 shrink-0 rounded-full" disabled={isPending} aria-label={`Excluir ${club.name}`}>
                                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>Excluir {club.name}?</AlertDialogTitle>
                                <AlertDialogDescription>
                                    Todos os dados da casa (perfil, eventos, listas e arquivos como fotos e flyers) serão apagados e o acesso será revogado. <strong>Esta ação não pode ser desfeita.</strong>
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction onClick={handleDelete} disabled={isPending}>
                                    {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Excluir casa
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </div>
            </AccordionContent>
        </AccordionItem>
    );
}

function SuperAdminDashboard({ currentUser }: { currentUser: User }) {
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

    // Casas em duas seções, por nome
    const sections = useMemo(() => {
        const byName = [...filteredClubs].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'pt-BR'));
        return [
            { id: 'ativas' as Section, title: 'Perfis ativos', clubs: byName.filter(isActiveClub) },
            { id: 'inativas' as Section, title: 'Perfis inativos', clubs: byName.filter(c => !isActiveClub(c)) },
        ];
    }, [filteredClubs]);
    const [openSections, setOpenSections] = useState<string[]>(['ativas']);
    const [openClub, setOpenClub] = useState('');
    const searching = !!searchTerm.trim();

    const handleStatusChange = (clubId: string, field: StatusField, value: boolean) => {
        setClubs(prev => prev.map(c => (c.id === clubId ? { ...c, [field]: value } : c)));
        // A casa mudou de seção: abre a seção nova para ela não sumir da tela
        if (field === 'isActive') {
            const target: Section = value ? 'ativas' : 'inativas';
            setOpenSections(prev => (prev.includes(target) ? prev : [...prev, target]));
        }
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

            {/* Na busca, as seções com resultado ficam abertas */}
            {!isLoading && filteredClubs.length > 0 && (
                <Accordion
                    type="multiple"
                    value={searching ? sections.map(x => x.id) : openSections}
                    onValueChange={value => { if (!searching) setOpenSections(value); }}
                    className="space-y-4"
                >
                    {sections.filter(x => !searching || x.clubs.length > 0).map(section => (
                        <AccordionItem key={section.id} value={section.id} className="border-0">
                            <AccordionTrigger className="py-3 hover:no-underline">
                                <span className="flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.06em] text-white">
                                    <span className={cn('h-2 w-2 rounded-full', section.id === 'ativas' ? 'bg-green-500' : 'bg-zinc-500')} />
                                    {section.title}
                                    <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs tabular-nums text-zinc-300">{section.clubs.length}</span>
                                </span>
                            </AccordionTrigger>
                            <AccordionContent>
                                {section.clubs.length === 0 ? (
                                    <p className="py-2 text-sm text-zinc-500">{section.id === 'ativas' ? 'Nenhuma casa ativa.' : 'Nenhuma casa inativa.'}</p>
                                ) : (
                                    <Accordion type="single" collapsible value={openClub} onValueChange={setOpenClub} className="space-y-2">
                                        {section.clubs.slice(0, visibleCount).map(club => (
                                            <ClubAdminItem
                                                key={club.id}
                                                club={club}
                                                currentUser={currentUser}
                                                onStatusChange={handleStatusChange}
                                                onClubDeleted={handleClubDeleted}
                                                owners={clubAdmins(club).map(uid => personLabel(uid, club)).join(', ')}
                                                ownerLines={clubAdmins(club).map(uid => {
                                                    const p = people.find(x => x.uid === uid);
                                                    return { uid, name: p?.name || '', detail: p?.email || (p?.name ? '' : personLabel(uid, club)) };
                                                })}
                                                onPickOwner={() => { setPickFor(club); setPickSearch(''); }}
                                            />
                                        ))}
                                    </Accordion>
                                )}
                                {visibleCount < section.clubs.length && (
                                    <div className="pt-4 text-center">
                                        <Button onClick={() => setVisibleCount(prev => prev + CLUBS_PER_PAGE)}>Carregar mais</Button>
                                    </div>
                                )}
                            </AccordionContent>
                        </AccordionItem>
                    ))}
                </Accordion>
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
