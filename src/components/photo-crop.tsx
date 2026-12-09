'use client';

import { useCallback, useRef, useState } from 'react';
import ReactCrop, { centerCrop, makeAspectCrop, type PercentCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { fileToDataUrl, PHOTO_PRESETS, renderPhoto, type PhotoPreset } from '@/lib/photo';

/**
 * Ajuste de foto: a pessoa arrasta e redimensiona o recorte (em bolinha quando a foto
 * aparece redonda no site) e a foto sai no tamanho e formato padrão do tipo dela.
 *
 *   const cropper = usePhotoCropper();
 *   const data = await cropper.pick(file, 'birthday'); // null = cancelou
 *   ...
 *   {cropper.dialog}
 */
export function usePhotoCropper() {
    const [state, setState] = useState<{ src: string; preset: PhotoPreset } | null>(null);
    const [crop, setCrop] = useState<PercentCrop>();
    const [busy, setBusy] = useState(false);
    const resolver = useRef<((data: string | null) => void) | null>(null);

    const finish = (data: string | null) => {
        resolver.current?.(data);
        resolver.current = null;
        setState(null);
        setCrop(undefined);
        setBusy(false);
    };

    /** Abre o ajuste da foto escolhida e devolve a foto pronta (ou null se cancelar). */
    const pick = useCallback(async (file: File, preset: PhotoPreset): Promise<string | null> => {
        if (!file.type.startsWith('image/')) throw new Error('Escolha uma imagem.');
        if (file.size > 15 * 1024 * 1024) throw new Error('Imagem muito grande (máx. 15 MB).');
        const src = await fileToDataUrl(file);
        // Sem recorte (flyer): só reduz e comprime
        if (!PHOTO_PRESETS[preset].aspect) return renderPhoto(src, preset);
        resolver.current?.(null);
        return new Promise(resolve => {
            resolver.current = resolve;
            setState({ src, preset });
        });
    }, []);

    const config = state ? PHOTO_PRESETS[state.preset] : null;

    const onImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
        if (!config?.aspect) return;
        const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
        // Começa com o maior recorte possível, centralizado
        setCrop(centerCrop(makeAspectCrop({ unit: '%', width: 100 }, config.aspect, w, h), w, h));
    };

    const confirm = async () => {
        if (!state || !crop) return;
        setBusy(true);
        try {
            finish(await renderPhoto(state.src, state.preset, crop));
        } catch {
            finish(null);
        }
    };

    const dialog = (
        <Dialog open={!!state} onOpenChange={open => !open && !busy && finish(null)}>
            <DialogContent className="max-w-md rounded-3xl border-white/10 bg-zinc-950 text-white">
                <DialogTitle className="text-lg font-black uppercase tracking-tight">{config?.title}</DialogTitle>
                <p className="-mt-2 text-sm text-zinc-400">Arraste para posicionar e puxe os cantos para aproximar ou afastar.</p>
                {state && config && (
                    <div className="flex justify-center">
                        <ReactCrop
                            crop={crop}
                            onChange={(_, percent) => setCrop(percent)}
                            aspect={config.aspect}
                            circularCrop={config.circular}
                            keepSelection
                            ruleOfThirds
                        >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={state.src} alt="" onLoad={onImageLoad} style={{ maxHeight: '60vh' }} />
                        </ReactCrop>
                    </div>
                )}
                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={() => finish(null)}
                        disabled={busy}
                        className="h-12 flex-1 rounded-full border border-white/20 text-xs font-bold uppercase tracking-[0.06em] hover:bg-white/5"
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        onClick={confirm}
                        disabled={busy || !crop}
                        className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-white text-xs font-bold uppercase tracking-[0.06em] text-black active:scale-95 disabled:opacity-50"
                    >
                        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Usar foto
                    </button>
                </div>
            </DialogContent>
        </Dialog>
    );

    return { pick, dialog };
}
