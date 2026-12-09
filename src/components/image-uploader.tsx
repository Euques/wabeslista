'use client';

import React from 'react';
import { Button } from './ui/button';
import { UploadCloud, RotateCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Label } from './ui/label';
import { usePhotoCropper } from '@/components/photo-crop';
import type { PhotoPreset } from '@/lib/photo';

interface ImageUploaderProps {
    onUploadComplete: (url: string | null) => void;
    initialImageUrl?: string;
    /** Tipo da foto: define o recorte (ou nenhum, no flyer) e o tamanho final. */
    preset: PhotoPreset;
    className?: string;
}

/** Botão "Enviar/Alterar imagem" do painel: ajuste da foto e tamanho padrão automáticos. */
export function ImageUploader({ onUploadComplete, initialImageUrl = '', preset, className }: ImageUploaderProps) {
    const fileInputId = React.useRef(`file-input-${Math.random().toString(36).substring(2, 9)}`).current;
    const { toast } = useToast();
    const cropper = usePhotoCropper();

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        try {
            const dataUrl = await cropper.pick(file, preset);
            if (dataUrl) onUploadComplete(dataUrl);
        } catch (err) {
            toast({ variant: 'destructive', title: 'Não foi possível usar esta imagem', description: (err as Error).message });
        }
    };

    const hasImage = !!initialImageUrl;
    return (
        <div className={cn('w-full', className)}>
            <input type="file" id={fileInputId} accept="image/*" onChange={handleFileSelect} className="hidden" />
            {cropper.dialog}
            <Button asChild className="w-full cursor-pointer" variant={hasImage ? 'secondary' : 'default'}>
                <Label htmlFor={fileInputId} className="cursor-pointer">
                    {hasImage ? <RotateCw /> : <UploadCloud />}
                    {hasImage ? 'Alterar Imagem' : 'Enviar Imagem'}
                </Label>
            </Button>
        </div>
    );
}
