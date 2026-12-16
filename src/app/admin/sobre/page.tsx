'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { doc } from 'firebase/firestore';
import { ref as storageRef, uploadString, getDownloadURL } from 'firebase/storage';
import { Building2, Camera, ExternalLink, Loader2, MessageCircle, Plus, X } from 'lucide-react';
import { updateDocument, useDoc, useFirestore, useMemoFirebase, useStorage } from '@/firebase';
import type { ClubAbout, ClubAboutAction, ClubAboutFact, NightclubProfile } from '@/types';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ReorderArrows } from '@/components/card-controls';
import { usePhotoCropper } from '@/components/photo-crop';
import { useToast } from '@/hooks/use-toast';
import { useManagedClub } from '@/hooks/use-managed-club';
import { deleteStoredImage } from '@/lib/storage-cleanup';
import { getClubUrl } from '@/lib/utils';
import {
    ABOUT_ACTION_SUGGESTIONS, ABOUT_FACT_SUGGESTIONS, ABOUT_MAX_ACTIONS, ABOUT_MAX_FACTS, ABOUT_MAX_PHOTOS,
} from '@/lib/club-about';

const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

/** Troca a posição de dois itens da lista. */
function swap<T>(list: T[], i: number, j: number): T[] {
    if (j < 0 || j >= list.length) return list;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
}

function Block({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
    return (
        <section className="space-y-4 rounded-3xl bg-card p-4 sm:p-5">
            <div>
                <h2 className="text-base font-black uppercase tracking-tight">{title}</h2>
                <p className="text-sm text-zinc-400">{hint}</p>
            </div>
            {children}
        </section>
    );
}

function AboutEditor({ club }: { club: NightclubProfile }) {
    const firestore = useFirestore();
    const storage = useStorage();
    const { toast } = useToast();
    const cropper = usePhotoCropper();
    const fileInput = useRef<HTMLInputElement>(null);
    const [photos, setPhotos] = useState<string[]>(club.about?.photos || []);
    const [actions, setActions] = useState<ClubAboutAction[]>(club.about?.actions || []);
    const [facts, setFacts] = useState<ClubAboutFact[]>(club.about?.facts || []);
    const [picking, setPicking] = useState(false);
    const [saving, setSaving] = useState(false);

    const pickPhoto = async (file?: File) => {
        if (!file) return;
        setPicking(true);
        try {
            const data = await cropper.pick(file, 'gallery');
            if (data) setPhotos(p => [...p, data].slice(0, ABOUT_MAX_PHOTOS));
        } catch (e) {
            toast({ variant: 'destructive', title: 'Foto inválida', description: (e as Error).message });
        } finally {
            setPicking(false);
            if (fileInput.current) fileInput.current.value = '';
        }
    };

    const setAction = (i: number, patch: Partial<ClubAboutAction>) => setActions(list => list.map((a, j) => (j === i ? { ...a, ...patch } : a)));
    const setFact = (i: number, patch: Partial<ClubAboutFact>) => setFacts(list => list.map((f, j) => (j === i ? { ...f, ...patch } : f)));

    const save = async () => {
        if (!firestore) return;
        setSaving(true);
        try {
            // Fotos novas sobem para o Storage na hora de salvar
            const uploaded: string[] = [];
            for (const p of photos) {
                if (!p.startsWith('data:image')) { uploaded.push(p); continue; }
                if (!storage) throw new Error('storage');
                const fileRef = storageRef(storage, `clubes/${club.id}/sobre/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`);
                await uploadString(fileRef, p, 'data_url');
                uploaded.push(await getDownloadURL(fileRef));
            }
            const about: ClubAbout = {
                photos: uploaded,
                actions: actions
                    .map(a => {
                        const item: ClubAboutAction = { id: a.id || newId(), label: a.label.trim() };
                        if (a.url?.trim()) item.url = a.url.trim();
                        else if (a.message?.trim()) item.message = a.message.trim();
                        return item;
                    })
                    .filter(a => a.label),
                facts: facts.map(f => ({ label: f.label.trim(), value: f.value.trim() })).filter(f => f.label && f.value),
            };
            await updateDocument(doc(firestore, 'nightclubProfiles', club.id), { about });
            // Fotos tiradas saem do servidor
            for (const old of club.about?.photos || []) if (!uploaded.includes(old)) deleteStoredImage(storage, old, club.id);
            setPhotos(uploaded);
            setActions(about.actions!);
            setFacts(about.facts!);
            toast({ title: 'Sobre atualizado!', description: 'Já aparece na página da casa.' });
        } catch (e) {
            console.error(e);
            toast({ variant: 'destructive', title: 'Falha ao salvar', description: 'Tente novamente.' });
        } finally {
            setSaving(false);
        }
    };

    const usedSuggestions = new Set(actions.map(a => a.label.trim().toLowerCase()));
    const usedFacts = new Set(facts.map(f => f.label.trim().toLowerCase()));

    return (
        <div className="mx-auto max-w-2xl space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-black uppercase tracking-tight">Sobre a casa</h1>
                    <p className="text-sm text-zinc-400">Fotos, botões e dados que aparecem no &quot;Sobre&quot; da página. Só aparece o que você preencher.</p>
                </div>
                <a href={getClubUrl(club)} target="_blank" rel="noopener noreferrer"
                    className="flex h-9 items-center gap-1.5 rounded-full bg-zinc-800 px-4 text-xs font-bold uppercase tracking-[0.06em] hover:bg-zinc-700">
                    <ExternalLink className="h-3.5 w-3.5" /> Ver página
                </a>
            </div>

            <Block title="Fotos da casa" hint={`Viram um slide no topo do Sobre. Até ${ABOUT_MAX_PHOTOS} fotos.`}>
                {photos.length > 0 && (
                    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {photos.map((p, i) => (
                            <li key={p.slice(-40) + i} className="overflow-hidden rounded-2xl bg-zinc-900">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={p} alt="" className="aspect-[4/3] w-full object-cover" />
                                <div className="flex items-center justify-between px-1 py-1">
                                    <ReorderArrows label="foto" canUp={i > 0} canDown={i < photos.length - 1}
                                        onUp={() => setPhotos(l => swap(l, i, i - 1))} onDown={() => setPhotos(l => swap(l, i, i + 1))} />
                                    <button type="button" aria-label="Remover foto" onClick={() => setPhotos(l => l.filter((_, j) => j !== i))}
                                        className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-red-400">
                                        <X className="h-4 w-4" />
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
                <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={e => pickPhoto(e.target.files?.[0])} />
                {cropper.dialog}
                {photos.length < ABOUT_MAX_PHOTOS && (
                    <Button type="button" variant="outline" className="rounded-full" disabled={picking} onClick={() => fileInput.current?.click()}>
                        {picking ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />} Adicionar foto
                    </Button>
                )}
            </Block>

            <Block title="Botões de contato" hint={club.whatsapp
                ? 'Ex.: Locação, Confraternização, Parcerias. Abrem o WhatsApp da casa com a mensagem pronta (ou um link, se preencher).'
                : 'A casa não tem WhatsApp no perfil: preencha um link em cada botão, ou cadastre o WhatsApp em Editar perfil.'}>
                {actions.map((a, i) => (
                    <div key={a.id || i} className="space-y-2 rounded-2xl bg-zinc-900/70 p-3">
                        <div className="flex items-center gap-2">
                            <Input className="h-11 flex-1 font-semibold" maxLength={30} placeholder="Nome do botão (ex.: Locação)" value={a.label} onChange={e => setAction(i, { label: e.target.value })} />
                            <ReorderArrows label="botão" canUp={i > 0} canDown={i < actions.length - 1}
                                onUp={() => setActions(l => swap(l, i, i - 1))} onDown={() => setActions(l => swap(l, i, i + 1))} />
                            <button type="button" aria-label="Remover botão" onClick={() => setActions(l => l.filter((_, j) => j !== i))}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-red-400">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <Textarea rows={2} maxLength={300} className="resize-none text-sm" placeholder="Mensagem que já vai escrita no WhatsApp"
                            value={a.message || ''} disabled={!!a.url?.trim()} onChange={e => setAction(i, { message: e.target.value })} />
                        <Input className="h-10 text-sm" maxLength={300} placeholder="Ou um link (ex.: formulário de orçamento) — opcional"
                            value={a.url || ''} onChange={e => setAction(i, { url: e.target.value })} />
                    </div>
                ))}
                {actions.length < ABOUT_MAX_ACTIONS && (
                    <div className="flex flex-wrap gap-2">
                        {ABOUT_ACTION_SUGGESTIONS.filter(s => !usedSuggestions.has(s.label.toLowerCase())).map(s => (
                            <button key={s.label} type="button" onClick={() => setActions(l => [...l, { id: newId(), label: s.label, message: s.message }])}
                                className="flex h-9 items-center gap-1.5 rounded-full bg-zinc-800 px-3.5 text-xs font-bold uppercase tracking-[0.06em] hover:bg-zinc-700">
                                <MessageCircle className="h-3.5 w-3.5" /> {s.label}
                            </button>
                        ))}
                        <button type="button" onClick={() => setActions(l => [...l, { id: newId(), label: '', message: '' }])}
                            className="flex h-9 items-center gap-1.5 rounded-full border border-zinc-700 px-3.5 text-xs font-bold uppercase tracking-[0.06em] hover:bg-zinc-800">
                            <Plus className="h-3.5 w-3.5" /> Outro
                        </button>
                    </div>
                )}
            </Block>

            <Block title="Dados da casa" hint="Ex.: Capacidade — 400 pessoas; Fundada em — 2015; Ambientes — 2 pistas e terraço.">
                {facts.map((f, i) => (
                    <div key={i} className="flex items-center gap-2">
                        <Input className="h-11 w-[38%] font-semibold" maxLength={30} placeholder="Ex.: Capacidade" value={f.label} onChange={e => setFact(i, { label: e.target.value })} />
                        <Input className="h-11 flex-1" maxLength={60} placeholder="Ex.: 400 pessoas" value={f.value} onChange={e => setFact(i, { value: e.target.value })} />
                        <button type="button" aria-label="Remover dado" onClick={() => setFacts(l => l.filter((_, j) => j !== i))}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-red-400">
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                ))}
                {facts.length < ABOUT_MAX_FACTS && (
                    <div className="flex flex-wrap gap-2">
                        {ABOUT_FACT_SUGGESTIONS.filter(s => !usedFacts.has(s.toLowerCase())).map(s => (
                            <button key={s} type="button" onClick={() => setFacts(l => [...l, { label: s, value: '' }])}
                                className="h-9 rounded-full bg-zinc-800 px-3.5 text-xs font-bold uppercase tracking-[0.06em] hover:bg-zinc-700">
                                {s}
                            </button>
                        ))}
                        <button type="button" onClick={() => setFacts(l => [...l, { label: '', value: '' }])}
                            className="flex h-9 items-center gap-1.5 rounded-full border border-zinc-700 px-3.5 text-xs font-bold uppercase tracking-[0.06em] hover:bg-zinc-800">
                            <Plus className="h-3.5 w-3.5" /> Outro
                        </button>
                    </div>
                )}
            </Block>

            <div className="sticky bottom-3 z-10">
                <Button onClick={save} disabled={saving || picking} className="h-12 w-full rounded-full bg-white text-xs font-black uppercase tracking-[0.06em] text-black shadow-xl hover:bg-zinc-200">
                    {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Salvar
                </Button>
            </div>
        </div>
    );
}

export default function AdminAboutPage() {
    // Casa ativa do painel (a conta pode administrar mais de uma casa)
    const { user, isLoading: isUserLoading, clubId } = useManagedClub();
    const firestore = useFirestore();
    const router = useRouter();
    const ref = useMemoFirebase(() => (user && firestore && clubId ? doc(firestore, 'nightclubProfiles', clubId) : null), [user, firestore, clubId]);
    const { data: club, isLoading } = useDoc<NightclubProfile>(ref);

    useEffect(() => {
        if (!isUserLoading && !user) router.push('/login');
    }, [isUserLoading, user, router]);

    return (
        <div className="flex min-h-screen flex-col bg-background text-white">
            <Header />
            <main className="container mx-auto flex-1 p-4 lg:p-6">
                {isUserLoading || isLoading || !club ? (
                    <div className="flex justify-center py-20">
                        {isUserLoading || isLoading ? <Loader2 className="h-10 w-10 animate-spin text-zinc-500" />
                            : <p className="flex items-center gap-2 text-zinc-400"><Building2 className="h-5 w-5" /> Nenhuma casa aberta.</p>}
                    </div>
                ) : (
                    <AboutEditor key={club.id} club={{ ...club, id: club.id || clubId! }} />
                )}
            </main>
            <Footer />
        </div>
    );
}
