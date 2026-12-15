'use client';

import { Plus, Ticket, Trash2 } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { cleanLots, formatBRL, TICKET_MAX_LOTS, TICKET_MAX_PRICE, TICKET_MIN_PRICE, type TicketLot } from '@/lib/tickets';

/** Lote em edição: os números ficam como texto até salvar. */
export type LotDraft = { id: string; name: string; price: string; quantity: string; endsAt: string };

const newId = () => Math.random().toString(36).slice(2, 10);
const inputClass = 'h-11 w-full rounded-xl border border-white/10 bg-black px-3 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-white/40';

/** Data ISO → valor do campo "datetime-local" (horário de Brasília, como no resto do formulário). */
function toLocalInput(iso?: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return new Date(d.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

export const lotsToDrafts = (lots?: TicketLot[]): LotDraft[] => (lots || []).map(l => ({
    id: l.id, name: l.name, price: String(l.price).replace('.', ','), quantity: String(l.quantity), endsAt: toLocalInput(l.endsAt),
}));

export const emptyLot = (n: number): LotDraft => ({ id: newId(), name: `${n}º lote`, price: '', quantity: '', endsAt: '' });

/** Rascunho → lotes salvos. Devolve o primeiro problema, se houver. */
export function draftsToLots(drafts: LotDraft[]): { lots: TicketLot[]; error?: string } {
    for (const [i, d] of drafts.entries()) {
        const label = d.name.trim() || `Lote ${i + 1}`;
        const price = Number(d.price.replace(/\./g, '').replace(',', '.'));
        const quantity = Number(d.quantity);
        if (!d.name.trim()) return { lots: [], error: `Dê um nome ao lote ${i + 1}.` };
        if (!(price >= TICKET_MIN_PRICE && price <= TICKET_MAX_PRICE)) return { lots: [], error: `${label}: o preço vai de ${formatBRL(TICKET_MIN_PRICE)} a ${formatBRL(TICKET_MAX_PRICE)}.` };
        if (!(Number.isInteger(quantity) && quantity >= 1)) return { lots: [], error: `${label}: diga quantos ingressos ele tem.` };
    }
    const lots = cleanLots(drafts.map(d => ({
        id: d.id, name: d.name, quantity: Number(d.quantity),
        price: Number(d.price.replace(/\./g, '').replace(',', '.')),
        // O campo está no horário de Brasília
        endsAt: d.endsAt ? new Date(`${d.endsAt}:00-03:00`).toISOString() : null,
    })));
    return { lots };
}

/** Venda de ingressos na edição da festa: liga a venda e monta os lotes. */
export function TicketLotsEditor({ enabled, onEnabledChange, lots, onLotsChange }: {
    enabled: boolean;
    onEnabledChange: (v: boolean) => void;
    lots: LotDraft[];
    onLotsChange: (lots: LotDraft[]) => void;
}) {
    const update = (id: string, patch: Partial<LotDraft>) => onLotsChange(lots.map(l => (l.id === id ? { ...l, ...patch } : l)));
    const toggle = (v: boolean) => {
        onEnabledChange(v);
        if (v && !lots.length) onLotsChange([emptyLot(1)]);
    };

    return (
        <div className="space-y-4 rounded-2xl bg-card p-4">
            <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                    <p className="flex items-center gap-2 text-base font-medium"><Ticket className="h-4 w-4 text-white" /> Vender ingressos</p>
                    <p className="text-sm text-muted-foreground">
                        {enabled
                            ? 'O cliente compra na página da festa, com Pix ou cartão, e o dinheiro cai no Mercado Pago da casa.'
                            : 'Desligado: a festa não vende ingresso por aqui.'}
                    </p>
                </div>
                <Switch checked={enabled} onCheckedChange={toggle} className="data-[state=checked]:bg-white data-[state=unchecked]:bg-zinc-700" />
            </div>

            {enabled && (
                <>
                    <p className="text-xs text-zinc-400">Abre um lote por vez, na ordem: quando um esgota ou passa da data, o próximo entra.</p>
                    <div className="space-y-3">
                        {lots.map((lot, i) => (
                            <div key={lot.id} className="space-y-3 rounded-xl border border-white/10 p-3">
                                <div className="flex items-center gap-2">
                                    <input className={inputClass} value={lot.name} maxLength={40} placeholder="Ex.: 1º lote, Pista, Meia-entrada"
                                        onChange={e => update(lot.id, { name: e.target.value })} aria-label={`Nome do lote ${i + 1}`} />
                                    <button type="button" aria-label="Tirar este lote" onClick={() => onLotsChange(lots.filter(l => l.id !== lot.id))}
                                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 text-zinc-400 hover:text-white">
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <label className="space-y-1">
                                        <span className="text-[11px] uppercase tracking-[0.08em] text-zinc-400">Preço (R$)</span>
                                        <input className={inputClass} inputMode="decimal" value={lot.price} placeholder="40,00"
                                            onChange={e => update(lot.id, { price: e.target.value.replace(/[^\d,.]/g, '') })} />
                                    </label>
                                    <label className="space-y-1">
                                        <span className="text-[11px] uppercase tracking-[0.08em] text-zinc-400">Quantidade</span>
                                        <input className={inputClass} inputMode="numeric" value={lot.quantity} placeholder="100"
                                            onChange={e => update(lot.id, { quantity: e.target.value.replace(/\D/g, '').slice(0, 6) })} />
                                    </label>
                                </div>
                                <label className="block space-y-1">
                                    <span className="text-[11px] uppercase tracking-[0.08em] text-zinc-400">Vende até (opcional)</span>
                                    <input type="datetime-local" className={inputClass} value={lot.endsAt} onChange={e => update(lot.id, { endsAt: e.target.value })} />
                                </label>
                            </div>
                        ))}
                    </div>
                    {lots.length < TICKET_MAX_LOTS && (
                        <button type="button" onClick={() => onLotsChange([...lots, emptyLot(lots.length + 1)])}
                            className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-white/15 text-xs font-bold uppercase tracking-[0.06em] text-white hover:bg-white/5">
                            <Plus className="h-4 w-4" /> Adicionar lote
                        </button>
                    )}
                    <p className="text-xs text-zinc-500">A tarifa do Mercado Pago sai do valor que a casa recebe. A casa precisa estar conectada em &quot;Configurar pagamento&quot;.</p>
                </>
            )}
        </div>
    );
}
