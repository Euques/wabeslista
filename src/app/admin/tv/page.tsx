'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { doc } from 'firebase/firestore';
import { Copy, ExternalLink, Loader2, Tv } from 'lucide-react';
import { useDoc, useFirestore, useMemoFirebase, useUser, updateDocument } from '@/firebase';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { cn, getClubUrl } from '@/lib/utils';
import { TV_GROUPED_SLIDES, TV_ITEMS_OPTIONS, TV_SECONDS_OPTIONS, TV_SLIDES, tvItemsPerSlide, tvSeconds, tvSlideEnabled } from '@/lib/tv';
import type { NightclubProfile, TvSettings, TvSlideKind } from '@/types';
import { useManagedClub } from '@/hooks/use-managed-club';

/** Botões pequenos de número, lado a lado (tempo do slide, itens por slide). */
function NumberPicker({ options, value, onChange, label }: { options: number[]; value: number; onChange: (n: number) => void; label: string }) {
    return (
        <div role="group" aria-label={label} className="inline-flex shrink-0 rounded-full bg-zinc-800 p-0.5">
            {options.map(n => (
                <button
                    key={n}
                    type="button"
                    aria-pressed={value === n}
                    onClick={() => onChange(n)}
                    className={cn(
                        'h-8 min-w-9 rounded-full px-2.5 text-xs font-bold tabular-nums transition-colors',
                        value === n ? 'bg-white text-black' : 'text-zinc-300 hover:text-white',
                    )}
                >
                    {n}
                </button>
            ))}
        </div>
    );
}

/** Aba "Configurar TV": link da TV da casa, slides ligados, tempo de cada slide e prévia. */
export default function TvSettingsPage() {
    // Casa ativa do painel (a conta pode administrar mais de uma casa)
    const { user, isLoading: isUserLoading, clubId } = useManagedClub();
    const firestore = useFirestore();
    const router = useRouter();
    const { toast } = useToast();

    const profileRef = useMemoFirebase(() => (user && firestore ? doc(firestore, 'nightclubProfiles', clubId!) : null), [user, firestore]);
    const { data: club, isLoading } = useDoc<NightclubProfile>(profileRef);

    useEffect(() => {
        if (!isUserLoading && !user) router.push('/login');
        else if (!isUserLoading && user && !isLoading && !club) router.push('/admin/profile');
    }, [user, isUserLoading, club, isLoading, router]);

    // Endereço da TV: domínio próprio do clube ou club.wabes.com.br/<slug>/tv
    const [tvUrl, setTvUrl] = useState('');
    const [previewPath, setPreviewPath] = useState('');
    useEffect(() => {
        if (!club?.slug) return;
        const base = getClubUrl(club, window.location.hostname);
        const full = base.startsWith('http') ? base : `${window.location.origin}${base}`;
        setTvUrl(`${full.replace(/\/$/, '')}/tv`);
        // Prévia sempre no endereço atual (mesmo site do painel)
        setPreviewPath(`${base.startsWith('http') ? `/${club.slug}` : base.replace(/\/$/, '')}/tv`);
    }, [club]);

    if (isUserLoading || isLoading || !club) {
        return (
            <div className="flex min-h-screen flex-col bg-background">
                <Header />
                <div className="flex flex-1 items-center justify-center"><Loader2 className="h-10 w-10 animate-spin text-zinc-500" /></div>
            </div>
        );
    }

    const settings: TvSettings = club.tv || {};
    const save = async (next: TvSettings) => {
        if (!profileRef) return;
        try {
            await updateDocument(profileRef, { tv: next });
        } catch {
            toast({ variant: 'destructive', title: 'Não foi possível salvar', description: 'Tente de novo.' });
        }
    };
    const toggleSlide = (kind: TvSlideKind, on: boolean) => save({ ...settings, slides: { ...settings.slides, [kind]: on } });
    const setSeconds = (seconds: number) => save({ ...settings, seconds });
    const setItemsPerSlide = (kind: TvSlideKind, n: number) => save({ ...settings, itemsPerSlide: { ...settings.itemsPerSlide, [kind]: n } });

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(tvUrl);
            toast({ title: 'Link copiado!', description: 'Abra esse endereço no navegador da TV.' });
        } catch { /* sem permissão de área de transferência */ }
    };

    return (
        <div className="flex min-h-screen flex-col bg-background text-white">
            <Header />
            <main className="container mx-auto flex-1 space-y-6 p-4 lg:p-6">
                <div className="flex items-center gap-3">
                    <Tv className="h-6 w-6" strokeWidth={1.75} />
                    <h1 className="text-2xl font-black uppercase tracking-tight">Configurar TV</h1>
                </div>
                <p className="max-w-2xl text-sm text-zinc-400">
                    Coloque as TVs da casa para passar, em tela cheia, o que já está no seu perfil: a festa de hoje,
                    as promoções, a agenda, a lista VIP e os aniversariantes. Tudo se atualiza sozinho. Funciona com
                    a TV deitada ou em pé.
                </p>

                {/* Link da TV */}
                <section className="space-y-3 rounded-2xl bg-card p-4">
                    <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Endereço da TV</h2>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <code className="min-w-0 flex-1 truncate rounded-xl bg-zinc-900 px-4 py-3 text-sm">{tvUrl || '...'}</code>
                        <div className="flex gap-2">
                            <button type="button" onClick={copyLink} className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-xs font-bold uppercase tracking-[0.06em] text-black active:scale-95">
                                <Copy className="h-4 w-4" /> Copiar
                            </button>
                            <a href={tvUrl || '#'} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full border border-white/20 px-5 text-xs font-bold uppercase tracking-[0.06em] hover:bg-white/5">
                                <ExternalLink className="h-4 w-4" /> Abrir
                            </a>
                        </div>
                    </div>
                    <p className="text-xs text-zinc-500">
                        Na TV, abra o navegador (ou use um Chromecast / Fire TV Stick), digite esse endereço e aperte OK no controle (ou Enter no teclado) para deixar em tela cheia.
                    </p>
                </section>

                <div className="grid gap-6 lg:grid-cols-2">
                    {/* Slides e tempo */}
                    <section className="space-y-4 rounded-2xl bg-card p-4">
                        <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Slides</h2>
                        <ul className="divide-y divide-white/10">
                            {TV_SLIDES.map(slide => (
                                <li key={slide.kind} className="py-3">
                                    <div className="flex items-center justify-between gap-4">
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold uppercase tracking-[0.04em]">{slide.label}</p>
                                            <p className="text-xs text-zinc-400">{slide.hint}</p>
                                        </div>
                                        <Switch
                                            checked={tvSlideEnabled(settings, slide.kind)}
                                            onCheckedChange={v => toggleSlide(slide.kind, v)}
                                            className="data-[state=checked]:bg-white data-[state=unchecked]:bg-zinc-700"
                                            aria-label={slide.label}
                                        />
                                    </div>
                                    {TV_GROUPED_SLIDES.includes(slide.kind) && tvSlideEnabled(settings, slide.kind) && (
                                        <div className="mt-2.5 flex items-center justify-between gap-4">
                                            <span className="text-xs text-zinc-300">Itens por slide</span>
                                            <NumberPicker
                                                options={TV_ITEMS_OPTIONS}
                                                value={tvItemsPerSlide(settings, slide.kind)}
                                                onChange={n => setItemsPerSlide(slide.kind, n)}
                                                label={`Itens por slide: ${slide.label}`}
                                            />
                                        </div>
                                    )}
                                </li>
                            ))}
                        </ul>
                        <p className="text-xs text-zinc-500">Slide sem conteúdo (ex.: nenhuma promoção hoje) é pulado sozinho.</p>

                        <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-4">
                            <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Tempo de slide por segundos</h2>
                            <NumberPicker options={TV_SECONDS_OPTIONS} value={tvSeconds(settings)} onChange={setSeconds} label="Tempo de slide por segundos" />
                        </div>
                    </section>

                    {/* Prévia */}
                    <section className="space-y-3 rounded-2xl bg-card p-4">
                        <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Prévia</h2>
                        {previewPath && (
                            <div className="flex items-end gap-4">
                                <div className="min-w-0 flex-[16] space-y-2">
                                    <div className="aspect-video overflow-hidden rounded-xl border border-white/10">
                                        <iframe src={previewPath} title="Prévia da TV na horizontal" className="pointer-events-none h-full w-full" />
                                    </div>
                                    <p className="text-center text-[10px] font-bold uppercase tracking-[0.08em] text-zinc-500">Horizontal</p>
                                </div>
                                <div className="min-w-0 flex-[5] space-y-2">
                                    <div className="aspect-[9/16] overflow-hidden rounded-xl border border-white/10">
                                        <iframe src={previewPath} title="Prévia da TV na vertical" className="pointer-events-none h-full w-full" />
                                    </div>
                                    <p className="text-center text-[10px] font-bold uppercase tracking-[0.08em] text-zinc-500">Vertical</p>
                                </div>
                            </div>
                        )}
                    </section>
                </div>
            </main>
            <Footer />
        </div>
    );
}
