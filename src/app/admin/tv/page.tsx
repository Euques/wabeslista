'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { doc } from 'firebase/firestore';
import { Copy, ExternalLink, Loader2, Minus, Plus, Star, Tv } from 'lucide-react';
import { useDoc, useFirestore, useMemoFirebase, useUser, updateDocument } from '@/firebase';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { cn, getClubUrl } from '@/lib/utils';
import { TV_SECONDS_OPTIONS, TV_SLIDES, tvItemCount, tvSeconds, tvSlideEnabled } from '@/lib/tv';
import type { NightclubProfile, TvSettings, TvSlideKind } from '@/types';
import { useManagedClub } from '@/hooks/use-managed-club';
import { useNow } from '@/hooks/use-now';
import { useTvContent } from '@/hooks/use-tv-content';

/** Contador "− 5 +". */
function Stepper({ value, onDown, onUp, canDown, canUp, label }: { value: number; onDown: () => void; onUp: () => void; canDown: boolean; canUp: boolean; label: string }) {
    const button = 'flex h-9 w-9 items-center justify-center rounded-full bg-zinc-700 text-white transition-colors hover:bg-zinc-600 active:scale-95 disabled:opacity-30';
    return (
        <div role="group" aria-label={label} className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={onDown} disabled={!canDown} aria-label={`Diminuir: ${label}`} className={button}><Minus className="h-4 w-4" /></button>
            <span aria-live="polite" className="min-w-10 text-center text-base font-black tabular-nums">{value}</span>
            <button type="button" onClick={onUp} disabled={!canUp} aria-label={`Aumentar: ${label}`} className={button}><Plus className="h-4 w-4" /></button>
        </div>
    );
}

/** Card de duas linhas: título e número em cima; barra; controles embaixo. */
function TvCard({ title, aside, off, children }: { title: string; aside: ReactNode; off?: boolean; children: ReactNode }) {
    return (
        <div className="rounded-2xl bg-card px-4">
            <div className={cn('flex items-center justify-between gap-4 py-3', off && 'opacity-50')}>
                <h3 className="min-w-0 truncate text-sm font-bold uppercase tracking-[0.04em]">{title}</h3>
                <span className="shrink-0 text-xs font-bold tabular-nums text-zinc-400">{aside}</span>
            </div>
            <div className="flex min-h-[60px] items-center justify-between gap-4 border-t border-white/10 py-3">{children}</div>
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

    // Quantos itens cada categoria tem agora (o mesmo que a TV usa)
    const now = useNow(30_000);
    const { totals } = useTvContent(club && clubId ? { ...club, id: clubId } : null, now);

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
    const seconds = tvSeconds(settings);
    const setSeconds = (value: number) => save({ ...settings, seconds: value });
    const setItemCount = (kind: TvSlideKind, n: number) => save({ ...settings, itemsPerSlide: { ...settings.itemsPerSlide, [kind]: n } });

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
                    {/* Slides e tempo: um card para cada */}
                    <section className="space-y-3">
                        {TV_SLIDES.map(({ kind, label }) => {
                            const on = tvSlideEnabled(settings, kind);
                            const total = totals[kind];
                            const shown = total ? Math.min(tvItemCount(settings, kind), total) : tvItemCount(settings, kind);
                            return (
                                <TvCard key={kind} title={label} off={!on} aside={`${total} ${total === 1 ? 'item' : 'itens'}`}>
                                    <Switch
                                        checked={on}
                                        onCheckedChange={v => toggleSlide(kind, v)}
                                        className="data-[state=checked]:bg-white data-[state=unchecked]:bg-zinc-700"
                                        aria-label={label}
                                    />
                                    {/* Sem destaque marcado, o caminho para marcar */}
                                    {on && kind === 'menu' && total === 0 ? (
                                        <Link href="/admin/cardapio" className="inline-flex h-9 items-center gap-2 rounded-full bg-zinc-700 px-4 text-[11px] font-bold uppercase tracking-[0.06em] text-white hover:bg-zinc-600">
                                            <Star className="h-3.5 w-3.5" /> Escolher destaques
                                        </Link>
                                    ) : on && (
                                        <div className="flex items-center gap-3">
                                            <span className="text-xs text-zinc-400">na TV</span>
                                            <Stepper
                                                label={`Itens na TV: ${label}`}
                                                value={shown}
                                                onDown={() => setItemCount(kind, shown - 1)}
                                                onUp={() => setItemCount(kind, shown + 1)}
                                                canDown={total > 0 && shown > 1}
                                                canUp={shown < total}
                                            />
                                        </div>
                                    )}
                                </TvCard>
                            );
                        })}
                        <TvCard title="Tempo por slide" aside="segundos">
                            <div role="group" aria-label="Tempo por slide, em segundos" className="flex w-full items-center justify-between">
                                {TV_SECONDS_OPTIONS.map(s => (
                                    <button
                                        key={s}
                                        type="button"
                                        aria-pressed={seconds === s}
                                        onClick={() => setSeconds(s)}
                                        className={cn(
                                            'flex h-11 w-11 items-center justify-center rounded-full text-sm font-black tabular-nums transition-colors active:scale-95',
                                            seconds === s ? 'bg-white text-black' : 'bg-zinc-700 text-white hover:bg-zinc-600',
                                        )}
                                    >
                                        {s}
                                    </button>
                                ))}
                            </div>
                        </TvCard>
                    </section>

                    {/* Prévia */}
                    <section className="h-fit space-y-3 rounded-2xl bg-card p-4">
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
