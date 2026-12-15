'use client';

import { useState } from 'react';
import { doc } from 'firebase/firestore';
import { BadgePercent, BellRing, Eye, Loader2, Wine } from 'lucide-react';
import { IconSwitch } from '@/components/icon-switch';
import { EditButton, RemoveButton, ReorderArrows } from '@/components/card-controls';
import { updateDocument, useFirestore, useUser } from '@/firebase';
import { Switch } from '@/components/ui/switch';
import { clubSiteUrl, pushResultText, sendClubPush } from '@/lib/push-send';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EditorPanel } from '@/components/editor-panel';
import { AdminGroup } from '@/components/admin-group';
import { PromoDayBadge, PromoPrice, PromoSchedule, useNow } from '@/components/club/promotions';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { formatPrice, menuCategories, parsePrice, priceToInput } from '@/lib/menu';
import { formatPromotionSchedule, promotionDayLabel, WEEKDAY_ORDER, WEEKDAY_SHORT } from '@/lib/promotions';
import type { MenuItem, NightclubProfile, Promotion } from '@/types';
import { confirmAction } from '@/components/confirm-dialog';

/** null = fechado; { id: '' } = nova promoção; { id } = editar. */
export type PromoDialogState = { id: string } | null;

type PromoDraft = { id: string; itemId: string; price: string; days: number[]; start: string; end: string };

const newPromoId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
const isTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

/** Só os campos da promoção (o Firestore não aceita undefined). */
const cleanPromo = (p: Promotion): Promotion => ({
    id: p.id, itemId: p.itemId, price: p.price, days: [...p.days].sort(), start: p.start, end: p.end,
    ...(p.active === false ? { active: false } : {}),
});

/**
 * Promoções do cardápio no admin: lista (acima dos destaques) e o formulário de criar/editar.
 * Cada promoção é um item do cardápio com outro preço em dias e horários escolhidos.
 */
export function PromotionsManager({ club, items, dialog, onDialog, showList }: {
    club: NightclubProfile;
    items: MenuItem[];
    dialog: PromoDialogState;
    onDialog: (state: PromoDialogState) => void;
    /** false: com busca/categoria ativa a lista some (o formulário continua funcionando) */
    showList: boolean;
}) {
    const firestore = useFirestore();
    const { user } = useUser();
    const { toast } = useToast();
    const now = useNow();
    // Promoção nova: avisa quem ativou as notificações do clube (dá para desligar antes de criar)
    const [notifyClients, setNotifyClients] = useState(true);
    const promotions = club.promotions || [];
    const itemById = new Map(items.map(i => [i.id, i]));
    const categories = menuCategories(items);

    const [draft, setDraft] = useState<PromoDraft | null>(null);
    const [openedFor, setOpenedFor] = useState<PromoDialogState>(null);
    const [isSaving, setIsSaving] = useState(false);

    // Abriu o formulário (botão "Criar promoção" ou o lápis da lista): monta o rascunho
    if (dialog !== openedFor) {
        setOpenedFor(dialog);
        const editing = dialog?.id ? promotions.find(p => p.id === dialog.id) : undefined;
        setNotifyClients(true);
        setDraft(!dialog ? null : editing
            ? { id: editing.id, itemId: editing.itemId, price: priceToInput(editing.price), days: editing.days, start: editing.start, end: editing.end }
            : { id: '', itemId: '', price: '', days: [5, 6], start: '22:00', end: '00:00' });
    }

    const [listOpen, setListOpen] = useState(false);

    const savePromotions = async (next: Promotion[], message?: string) => {
        if (!firestore) return false;
        try {
            await updateDocument(doc(firestore, 'nightclubProfiles', club.id), { promotions: next.map(cleanPromo) });
            if (message) toast({ title: message });
            return true;
        } catch (e) {
            console.error(e);
            toast({ variant: 'destructive', title: 'Falha ao salvar', description: 'Não foi possível salvar a promoção. Tente novamente.' });
            return false;
        }
    };

    const handleSave = async () => {
        if (!draft) return;
        const price = parsePrice(draft.price);
        if (!itemById.has(draft.itemId)) { toast({ variant: 'destructive', title: 'Escolha o item do cardápio' }); return; }
        if (price == null) { toast({ variant: 'destructive', title: 'Informe o preço da promoção' }); return; }
        if (!draft.days.length) { toast({ variant: 'destructive', title: 'Escolha pelo menos um dia' }); return; }
        if (!isTime(draft.start) || !isTime(draft.end)) { toast({ variant: 'destructive', title: 'Horário inválido' }); return; }
        const previous = draft.id ? promotions.find(p => p.id === draft.id) : undefined;
        const promo: Promotion = { id: draft.id || newPromoId(), itemId: draft.itemId, price, days: draft.days, start: draft.start, end: draft.end, active: previous?.active };
        const next = draft.id ? promotions.map(p => (p.id === draft.id ? promo : p)) : [...promotions, promo];
        setIsSaving(true);
        const ok = await savePromotions(next, draft.id ? 'Promoção atualizada!' : 'Promoção criada!');
        setIsSaving(false);
        if (ok) onDialog(null);

        // Notificação automática da promoção nova (o resultado vem num aviso)
        if (ok && !draft.id && notifyClients && user && firestore) {
            const item = itemById.get(promo.itemId)!;
            sendClubPush(firestore, user, club, {
                title: `Promoção: ${item.name} por ${formatPrice(promo.price)}`.slice(0, 80),
                body: formatPromotionSchedule(promo),
                url: `${clubSiteUrl(club)}/cardapio`,
                image: item.photoUrl && /^https?:\/\//.test(item.photoUrl) ? item.photoUrl : undefined,
                tag: `promo-${promo.id}`,
            })
                .then(result => { if (!('error' in result && result.error === 'none')) toast({ title: pushResultText(result) }); })
                .catch(err => {
                  // O motivo fica no console e no aviso, para dar para descobrir o que houve
                  console.error('Notificação da promoção:', err);
                  const detail = String((err as { code?: string; message?: string })?.code || (err as Error)?.message || '').slice(0, 120);
                  toast({ variant: 'destructive', title: 'A notificação da promoção não foi enviada', description: detail ? `Tente de novo pela tela Notificações. (${detail})` : 'Tente de novo pela tela Notificações.' });
              });
        }
    };

    const remove = async (promo: Promotion) => {
        const name = itemById.get(promo.itemId)?.name || 'este item';
        if (!(await confirmAction({ title: `Remover a promoção de "${name}"?`, confirmText: 'Remover', destructive: true }))) return;
        onDialog(null); // fecha o painel de edição
        savePromotions(promotions.filter(p => p.id !== promo.id), 'Promoção removida.');
    };

    // Liga/desliga (pausa sem apagar) e muda a ordem das promoções
    const setActive = (promo: Promotion, active: boolean) =>
        savePromotions(promotions.map(p => (p.id === promo.id ? { ...p, active } : p)), active ? 'Promoção ligada.' : 'Promoção pausada: não aparece mais.');
    const move = (index: number, delta: number) => {
        const target = index + delta;
        if (target < 0 || target >= promotions.length) return;
        const next = [...promotions];
        [next[index], next[target]] = [next[target], next[index]];
        savePromotions(next);
    };

    const toggleDay = (day: number) => draft && setDraft({
        ...draft,
        days: draft.days.includes(day) ? draft.days.filter(d => d !== day) : [...draft.days, day],
    });

    const selectedItem = draft ? itemById.get(draft.itemId) : undefined;
    const crossesMidnight = !!draft && isTime(draft.start) && isTime(draft.end) && draft.end <= draft.start;

    return (
        <>
            {showList && promotions.length > 0 && (
                <AdminGroup title="Promoções" icon={BadgePercent} count={promotions.length} open={listOpen} onOpenChange={setListOpen}>
                    {promotions.map((promo, index) => {
                        const item = itemById.get(promo.itemId);
                        const paused = promo.active === false;
                        const hidden = !item || item.available === false || paused;
                        return (
                            <div key={promo.id} className="rounded-2xl bg-card p-3">
                                <div className={cn('flex items-center gap-3', hidden && 'opacity-60')}>
                                    <div className="flex shrink-0 flex-col items-center gap-1.5">
                                    {!hidden && <PromoDayBadge label={now && promotionDayLabel(promo, now)} />}
                                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-zinc-800">
                                        {item?.photoUrl ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={item.photoUrl} alt={item.name} className="h-full w-full object-cover" />
                                        ) : (
                                            <div className="flex h-full w-full items-center justify-center"><Wine className="h-5 w-5 text-zinc-600" /></div>
                                        )}
                                    </div>
                                    </div>
                                    <div className="min-w-0 flex-1 space-y-1">
                                        <p className="truncate text-sm font-bold uppercase">{item?.name || 'Item removido do cardápio'}</p>
                                        <PromoPrice promo={promo} originalPrice={item?.price} className="text-base" />
                                        <PromoSchedule promo={promo} />
                                        {paused ? <p className="text-[11px] text-zinc-400">Pausada: a promoção não aparece.</p>
                                            : hidden && item && <p className="text-[11px] text-zinc-400">Item sem estoque: a promoção não aparece.</p>}
                                    </div>
                                    <ReorderArrows label="promoção" onUp={() => move(index, -1)} onDown={() => move(index, 1)} canUp={index > 0} canDown={index < promotions.length - 1} />
                                </div>
                                <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-800 pt-3">
                                    <IconSwitch icon={Eye} label="Promoção ligada (aparece no site)" checked={!paused} onChange={(v) => setActive(promo, v)} />
                                    <EditButton label="Editar promoção" onClick={() => onDialog({ id: promo.id })} />
                                </div>
                            </div>
                        );
                    })}
                </AdminGroup>
            )}

            <EditorPanel
                    open={!!dialog}
                    onOpenChange={(open) => !open && !isSaving && onDialog(null)}
                    title={draft?.id ? 'Editar promoção' : 'Nova promoção'}
                    footer={<>
                        <Button onClick={handleSave} disabled={isSaving} className="h-12 w-full rounded-full bg-white text-black hover:bg-zinc-200 text-xs font-black uppercase tracking-[0.06em]">
                            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {draft?.id ? 'Salvar promoção' : 'Criar promoção'}
                        </Button>
                        {draft?.id && (
                            <RemoveButton label="Remover promoção" disabled={isSaving} onClick={() => { const p = promotions.find(x => x.id === draft.id); if (p) remove(p); }} />
                        )}
                    </>}
                >
                    {draft && (
                        <div className="space-y-5">
                            <div className="space-y-2">
                                <Label htmlFor="promo-item">Item do cardápio</Label>
                                <select
                                    id="promo-item"
                                    value={draft.itemId}
                                    onChange={(e) => setDraft({ ...draft, itemId: e.target.value })}
                                    className="h-12 w-full rounded-md border border-input bg-background px-3 text-sm text-white"
                                >
                                    <option value="">Escolha um item</option>
                                    {categories.map(c => (
                                        <optgroup key={c} label={c}>
                                            {items.filter(i => i.category.toLowerCase() === c.toLowerCase()).map(i => (
                                                <option key={i.id} value={i.id}>
                                                    {i.name}{i.price != null ? ` · ${formatPrice(i.price)}` : ''}{i.available === false ? ' (sem estoque)' : ''}
                                                </option>
                                            ))}
                                        </optgroup>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="promo-price">Preço na promoção</Label>
                                <Input id="promo-price" className="h-12" inputMode="decimal" placeholder="Ex: 19,90" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />
                                {selectedItem?.price != null && (
                                    <p className="text-xs text-muted-foreground">Preço normal: {formatPrice(selectedItem.price)}</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label>Dias</Label>
                                    <button
                                        type="button"
                                        onClick={() => setDraft({ ...draft, days: draft.days.length === 7 ? [] : [0, 1, 2, 3, 4, 5, 6] })}
                                        className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-400 hover:text-white"
                                    >
                                        {draft.days.length === 7 ? 'Limpar' : 'Todos os dias'}
                                    </button>
                                </div>
                                <div className="grid grid-cols-7 gap-1.5">
                                    {WEEKDAY_ORDER.map(d => (
                                        <button
                                            key={d}
                                            type="button"
                                            onClick={() => toggleDay(d)}
                                            aria-pressed={draft.days.includes(d)}
                                            className={cn(
                                                'h-11 rounded-full text-[11px] font-bold uppercase tracking-[0.04em] transition-colors',
                                                draft.days.includes(d) ? 'bg-white text-black' : 'bg-zinc-800 text-white hover:bg-zinc-700',
                                            )}
                                        >
                                            {WEEKDAY_SHORT[d]}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label>Horário</Label>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1">
                                        <span className="text-[11px] text-muted-foreground">Começa</span>
                                        <Input type="time" className="h-12" value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} />
                                    </div>
                                    <div className="space-y-1">
                                        <span className="text-[11px] text-muted-foreground">Termina</span>
                                        <Input type="time" className="h-12" value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} />
                                    </div>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    {draft.start === draft.end
                                        ? 'Mesmo horário de início e fim: vale o dia todo.'
                                        : crossesMidnight
                                            ? 'Termina na madrugada do dia seguinte.'
                                            : 'Horário de Brasília.'}
                                </p>
                            </div>
                        </div>
                    )}
                    {draft && !draft.id && (
                        <div className="flex items-start justify-between gap-4 rounded-2xl bg-zinc-900 p-4">
                            <div className="space-y-1">
                                <p className="flex items-center gap-2 text-sm font-medium">
                                    <BellRing className="h-4 w-4" /> Notificar os clientes
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {notifyClients
                                        ? 'Ao criar, quem ativou as notificações do clube recebe a promoção no celular.'
                                        : 'Desligado: a promoção entra no cardápio sem notificação.'}
                                </p>
                            </div>
                            <Switch checked={notifyClients} onCheckedChange={setNotifyClients} className="data-[state=checked]:bg-white data-[state=unchecked]:bg-zinc-700" />
                        </div>
                    )}
                </EditorPanel>
        </>
    );
}
