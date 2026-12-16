'use client';

import { useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Camera, ChevronDown, Loader2, Plus, Wine, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { usePhotoCropper } from '@/components/photo-crop';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { priceToInput } from '@/lib/menu';
import type { MenuItem } from '@/types';

/** Produto em edição (painel Cardápio e edição pelo card do cardápio público). */
export type Draft = { id: string; name: string; category: string; price: string; description: string; options: string[]; /** Opção esgotada (mesma posição de options) */ optionsOff: boolean[]; photo: string; available: boolean; featured: boolean };

/** Máximo de opções por produto */
export const MAX_OPTIONS = 20;

export const emptyDraft = (): Draft => ({ id: '', name: '', category: '', price: '', description: '', options: [], optionsOff: [], photo: '', available: true, featured: false });

/** Opções do rascunho para salvar: preenchidas, sem repetir, e quais estão esgotadas. */
export function draftOptions(draft: Draft): { options: string[]; optionsOff: string[] } {
    const options: string[] = [];
    const off: string[] = [];
    draft.options.forEach((raw, i) => {
        const o = raw.trim();
        if (!o || options.includes(o) || options.length >= MAX_OPTIONS) return;
        options.push(o);
        if (draft.optionsOff[i]) off.push(o);
    });
    return { options, optionsOff: off };
}

export const itemToDraft = (item: MenuItem): Draft => ({
    id: item.id,
    name: item.name,
    category: item.category,
    price: priceToInput(item.price),
    description: item.description || '',
    options: item.options || [],
    optionsOff: (item.options || []).map(o => (item.optionsOff || []).includes(o)),
    photo: item.photoUrl || '',
    available: item.available !== false,
    featured: !!item.featured,
});

/** Campos do produto: foto, nome, categoria, preço, descrição, opções, mostrar e destaque. */
export function MenuItemFields({ draft, setDraft, categories, onProcessingChange }: {
    draft: Draft;
    setDraft: Dispatch<SetStateAction<Draft | null>>;
    categories: string[];
    /** Foto sendo preparada (o Salvar espera) */
    onProcessingChange?: (busy: boolean) => void;
}) {
    const { toast } = useToast();
    const fileInput = useRef<HTMLInputElement>(null);
    const cropper = usePhotoCropper();
    const [isProcessingPhoto, setProcessing] = useState(false);
    // Lista de categorias: fechada; abre na seta do campo e fecha ao escolher
    const [catsOpen, setCatsOpen] = useState(false);
    const setIsProcessingPhoto = (v: boolean) => { setProcessing(v); onProcessingChange?.(v); };

    const handlePickPhoto = async (file?: File) => {
        if (!file) return;
        setIsProcessingPhoto(true);
        try {
            const dataUrl = await cropper.pick(file, 'product');
            if (dataUrl) setDraft(d => d && { ...d, photo: dataUrl });
        } catch (e) {
            toast({ variant: 'destructive', title: 'Foto inválida', description: (e as Error).message });
        } finally {
            setIsProcessingPhoto(false);
            if (fileInput.current) fileInput.current.value = '';
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-4">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-zinc-800">
                    {draft.photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={draft.photo} alt="" className="h-full w-full object-cover" />
                    ) : (
                        <Wine className="h-8 w-8 text-zinc-600" />
                    )}
                </div>
                <div className="flex flex-col gap-2">
                    <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={(e) => handlePickPhoto(e.target.files?.[0])} />
                    {cropper.dialog}
                    <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => fileInput.current?.click()} disabled={isProcessingPhoto}>
                        {isProcessingPhoto ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />}
                        {draft.photo ? 'Trocar foto' : 'Escolher foto'}
                    </Button>
                    {draft.photo && (
                        <Button type="button" variant="ghost" size="sm" className="rounded-full text-zinc-400" onClick={() => setDraft({ ...draft, photo: '' })}>
                            Remover foto
                        </Button>
                    )}
                </div>
            </div>
            <div className="space-y-2">
                <Label htmlFor="menu-name">Nome</Label>
                <Input id="menu-name" className="h-12" maxLength={60} placeholder="Ex: Gin tônica" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </div>
            <div className="space-y-2">
                <Label htmlFor="menu-category">Categoria</Label>
                {/* Digita uma categoria nova ou abre a lista das que já existem */}
                <div className="relative">
                    <Input id="menu-category" className="h-12 pr-12" maxLength={30} placeholder="Ex: Drinks" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} />
                    {categories.length > 0 && (
                        <button
                            type="button"
                            onClick={() => setCatsOpen(o => !o)}
                            aria-label={catsOpen ? 'Fechar categorias' : 'Ver categorias'}
                            aria-expanded={catsOpen}
                            className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-zinc-300 hover:bg-white/10 hover:text-white"
                        >
                            <ChevronDown className={cn('h-5 w-5 transition-transform', catsOpen && 'rotate-180')} />
                        </button>
                    )}
                </div>
                {catsOpen && categories.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 rounded-xl bg-zinc-900/60 p-2">
                        {categories.map(c => (
                            <button
                                key={c}
                                type="button"
                                onClick={() => { setDraft({ ...draft, category: c }); setCatsOpen(false); }}
                                className={cn(
                                    'rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]',
                                    draft.category.trim().toLowerCase() === c.toLowerCase() ? 'bg-white text-black' : 'bg-zinc-800 text-white',
                                )}
                            >
                                {c}
                            </button>
                        ))}
                    </div>
                )}
            </div>
            <div className="space-y-2">
                <Label htmlFor="menu-price">Preço (opcional)</Label>
                <Input id="menu-price" className="h-12" inputMode="decimal" placeholder="Ex: 24,90" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />
            </div>
            <div className="space-y-2">
                <Label htmlFor="menu-description">Descrição (opcional)</Label>
                <Textarea id="menu-description" rows={3} maxLength={300} className="resize-none" placeholder="Ex: Gin, tônica, limão siciliano e alecrim." value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </div>
            {/* Opções do produto (ex.: sabores da caipirinha) */}
            <div className="space-y-2">
                <Label>Opções (opcional)</Label>
                {draft.options.map((opt, i) => (
                    <div key={i} className="flex items-center gap-3">
                        {/* Desligado = esgotada: some do cardápio até religar */}
                        <Switch
                            checked={!draft.optionsOff[i]}
                            onCheckedChange={(on) => setDraft({ ...draft, optionsOff: draft.options.map((_, j) => (j === i ? !on : !!draft.optionsOff[j])) })}
                            aria-label={draft.optionsOff[i] ? `${opt || 'Opção'}: esgotada` : `${opt || 'Opção'}: disponível`}
                            className="shrink-0 data-[state=checked]:bg-white data-[state=unchecked]:bg-zinc-700"
                        />
                    <div className="relative min-w-0 flex-1">
                        <Input
                            className={cn('h-12 pr-12', draft.optionsOff[i] && 'text-zinc-500 line-through')}
                            maxLength={40}
                            autoFocus={i === draft.options.length - 1 && !opt}
                            placeholder={i === 0 ? 'Ex: Limão' : i === 1 ? 'Ex: Abacaxi' : 'Ex: Morango'}
                            value={opt}
                            onChange={(e) => setDraft({ ...draft, options: draft.options.map((o, j) => (j === i ? e.target.value : o)) })}
                        />
                        <button
                            type="button"
                            onClick={() => setDraft({ ...draft, options: draft.options.filter((_, j) => j !== i), optionsOff: draft.options.map((_, j) => !!draft.optionsOff[j]).filter((_, j) => j !== i) })}
                            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"
                            aria-label="Remover opção"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                    </div>
                ))}
                {draft.options.length < MAX_OPTIONS && (
                    <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => setDraft({ ...draft, options: [...draft.options, ''], optionsOff: [...draft.options.map((_, j) => !!draft.optionsOff[j]), false] })}>
                        <Plus className="mr-1.5 h-4 w-4" /> Adicionar opção
                    </Button>
                )}
                <p className="text-xs text-muted-foreground">Ex.: na caipirinha, os sabores (limão, abacaxi, morango). Aparecem no card do produto separados por barra. Esgotou? Desligue a chave da opção: ela some do cardápio até você religar.</p>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-xl bg-zinc-800/50 p-3">
                <div>
                    <p className="text-sm font-medium">Mostrar no cardápio</p>
                    <p className="text-xs text-muted-foreground">Desligado: o item fica salvo, mas escondido.</p>
                </div>
                <Switch checked={draft.available} onCheckedChange={(v) => setDraft({ ...draft, available: v })} className="data-[state=checked]:bg-white data-[state=unchecked]:bg-zinc-700" />
            </div>
            <div className="flex items-center justify-between gap-4 rounded-xl bg-zinc-800/50 p-3">
                <div>
                    <p className="text-sm font-medium">Destaque</p>
                    <p className="text-xs text-muted-foreground">Aparece também no topo do cardápio, acima das categorias.</p>
                </div>
                <Switch checked={draft.featured} onCheckedChange={(v) => setDraft({ ...draft, featured: v })} className="data-[state=checked]:bg-white data-[state=unchecked]:bg-zinc-700" />
            </div>
        </div>
    );
}
