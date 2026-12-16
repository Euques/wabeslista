'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, orderBy, query, Timestamp, where } from 'firebase/firestore';
import { Check, Copy, Link as LinkIcon, Loader2 } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { EVENT_QUERY_LOOKBACK_MS, getClubUrl, getEventUrl, isEventOver } from '@/lib/utils';
import { getBirthdayPath, getGuestListPath } from '@/lib/guest-list';
import type { Event, GuestList, NightclubProfile } from '@/types';

type Preview = { title: string; description: string; image: string | null };
type Item = { key: string; label: string; url: string; params: Record<string, string> };

/** Mostra só um aniversariante no painel (o da festa mais próxima), como exemplo. */
const MAX_BIRTHDAYS = 1;

/** Endereço completo para copiar (o domínio próprio quando a casa tem um). */
const absolute = (path: string) => (path.startsWith('http') ? path : `${window.location.origin}${path}`);

/** Um link como ele chega no WhatsApp: imagem, título, texto e o endereço. */
function PreviewCard({ item, slug }: { item: Item; slug: string }) {
    const { toast } = useToast();
    const [preview, setPreview] = useState<Preview | null | undefined>(undefined);
    const [copied, setCopied] = useState(false);
    useEffect(() => {
        const qs = new URLSearchParams({ slug, ...item.params });
        fetch(`/api/og/meta?${qs}`, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(setPreview).catch(() => setPreview(null));
    }, [slug, item]);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(item.url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
            toast({ title: 'Link copiado!' });
        } catch { /* sem permissão */ }
    };

    let host = '';
    try { host = new URL(item.url).hostname; } catch { /* */ }

    return (
        <div className="min-w-0 space-y-2">
            <p className="truncate text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">{item.label}</p>
            <div className="overflow-hidden rounded-2xl bg-[#005c4b]/90 text-white shadow-lg">
                {preview === undefined ? (
                    <div className="flex aspect-[1200/630] items-center justify-center bg-black/30"><Loader2 className="h-6 w-6 animate-spin text-white/60" /></div>
                ) : preview?.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={preview.image} alt="" className="aspect-[1200/630] w-full bg-black object-cover" loading="lazy" />
                ) : (
                    <div className="flex aspect-[1200/630] items-center justify-center bg-black/30 text-xs text-white/60">Sem prévia</div>
                )}
                <div className="space-y-1 bg-black/20 px-3 py-2.5">
                    <p className="line-clamp-2 break-words text-sm font-bold">{preview?.title || ' '}</p>
                    <p className="line-clamp-3 whitespace-pre-line break-words text-xs text-white/70">{preview?.description?.replace(/ \n/g, '\n') || ' '}</p>
                    <p className="flex min-w-0 items-center gap-1.5 pt-1 text-xs text-white/60"><LinkIcon className="h-3 w-3 shrink-0" /> <span className="truncate">{host}</span></p>
                </div>
            </div>
            <button type="button" onClick={copy} className="flex h-10 w-full items-center gap-2 rounded-full bg-zinc-800 px-4 text-left text-xs text-zinc-200 hover:bg-zinc-700">
                <span className="min-w-0 flex-1 truncate">{item.url}</span>
                {copied ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
            </button>
        </div>
    );
}

/**
 * Painel de links: como os links da casa chegam no WhatsApp (perfil, próxima festa,
 * lista da próxima festa e aniversário), com o botão de copiar cada um.
 */
export function LinkPreviews({ club }: { club: NightclubProfile }) {
    const firestore = useFirestore();
    const [items, setItems] = useState<Item[] | null>(null);
    const [birthdays, setBirthdays] = useState<Item[]>([]);

    useEffect(() => {
        if (!firestore || !club.id || !club.slug) return;
        let cancelled = false;
        (async () => {
            const host = window.location.hostname;
            const list: Item[] = [
                { key: 'profile', label: 'Perfil da casa', url: absolute(getClubUrl(club, host)), params: { kind: 'profile' } },
            ];
            // Próxima festa e a primeira lista dela
            const since = Timestamp.fromMillis(Date.now() - EVENT_QUERY_LOOKBACK_MS);
            const agenda = await getDocs(query(collection(firestore, 'nightclubProfiles', club.id, 'agenda'), where('date', '>=', since), orderBy('date', 'asc'), limit(20))).catch(() => null);
            const upcoming = (agenda?.docs.map(d => ({ ...(d.data() as Event), id: d.id })) ?? []).filter(ev => !isEventOver(ev));
            const next = upcoming[0];
            if (next) {
                list.push({ key: 'event', label: `Próxima festa · ${next.title}`, url: absolute(getEventUrl(club, next.id, next.title, host, next.date)), params: { kind: 'event', e: next.id } });
                const lists = await getDocs(collection(firestore, 'nightclubProfiles', club.id, 'agenda', next.id, 'guestLists')).catch(() => null);
                const vip = lists?.docs.map(d => ({ ...(d.data() as GuestList), id: d.id })).find(l => l.type !== 'birthday' && l.isActive !== false);
                if (vip) list.push({ key: 'list', label: `${vip.title} · ${next.title}`, url: absolute(getGuestListPath(club.slug, next.id, vip.id, host)), params: { kind: 'list', e: next.id, l: vip.id } });
            }
            list.push({ key: 'birthday', label: 'Comemorar aniversário', url: absolute(getBirthdayPath(club.slug, host)), params: { kind: 'birthday' } });
            if (!cancelled) setItems(list);

            // Link individual de cada aniversariante (prévia com a foto e o nome dele)
            const bdays: Item[] = [];
            for (const ev of upcoming) {
                if (bdays.length >= MAX_BIRTHDAYS) break;
                const snap = await getDocs(query(collection(firestore, 'nightclubProfiles', club.id, 'agenda', ev.id, 'guestLists'), where('type', '==', 'birthday'))).catch(() => null);
                for (const d of snap?.docs ?? []) {
                    const gl = d.data() as GuestList;
                    if (!gl.birthday?.name || bdays.length >= MAX_BIRTHDAYS) continue;
                    bdays.push({ key: `bday-${d.id}`, label: `${gl.birthday.name} · ${ev.title}`, url: absolute(getGuestListPath(club.slug, ev.id, d.id, host)), params: { kind: 'list', e: ev.id, l: d.id } });
                }
            }
            if (!cancelled) setBirthdays(bdays);
        })();
        return () => { cancelled = true; };
    }, [firestore, club]);

    return (
        <section className="min-w-0 space-y-4 overflow-hidden rounded-2xl bg-card p-4 lg:p-6">
            <div>
                <h2 className="text-lg font-black uppercase tracking-tight">Como seus links chegam no WhatsApp</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                    A prévia muda sozinha quando você muda a festa, o flyer ou o perfil. O link do promoter sai com o convite dele.
                </p>
            </div>
            {!items ? (
                <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-zinc-500" /></div>
            ) : (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 [&>*]:min-w-0">
                    {items.map(item => <PreviewCard key={item.key} item={item} slug={club.slug} />)}
                </div>
            )}
            {birthdays.length > 0 && (
                <div className="space-y-4 border-t border-white/10 pt-6">
                    <div>
                        <h3 className="text-base font-black uppercase tracking-tight">Link do aniversariante</h3>
                        <p className="mt-1 text-sm text-muted-foreground">Cada aniversariante tem um link que sai com a foto e o nome dele. Este é o da festa mais próxima.</p>
                    </div>
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 [&>*]:min-w-0">
                        {birthdays.map(item => <PreviewCard key={item.key} item={item} slug={club.slug} />)}
                    </div>
                </div>
            )}
        </section>
    );
}
