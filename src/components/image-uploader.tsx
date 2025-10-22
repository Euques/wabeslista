'use client';

import React from 'react';
import { Button } from './ui/button';
import { UploadCloud, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Label } from './ui/label';

interface ImageUploaderProps {
    onUploadComplete: (url: string | null) => void;
    cropEnabled?: boolean;
    className?: string;
    isLoading?: boolean;
    hasImage?: boolean;
}

export function ImageUploader({
    onUploadComplete,
    cropEnabled = true, // Though we don't use it now, keep for API consistency
    className,
    isLoading = false,
    hasImage = false,
}: ImageUploaderProps) {
    const fileInputId = React.useRef(`file-input-${Math.random().toString(36).substring(2, 9)}`).current;
    const { toast } = useToast();

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const input = e.target;
        if (input.files && input.files.length > 0) {
            const file = input.files[0];

            if (file.size > 5 * 1024 * 1024) { // 5MB limit
                toast({
                    variant: 'destructive',
                    title: 'Arquivo muito grande',
                    description: 'Por favor, selecione uma imagem com menos de 5MB.',
                });
                input.value = '';
                return;
            }

            const reader = new FileReader();
            reader.onload = (loadEvent) => {
                const result = loadEvent.target?.result?.toString() || '';
                onUploadComplete(result);
            };
            reader.onerror = () => {
                 toast({
                    variant: 'destructive',
                    title: 'Erro de Leitura',
                    description: 'Não foi possível ler o arquivo selecionado.',
                });
            }
            reader.readAsDataURL(file);
        }
        input.value = '';
    };
    
    return (
        <div className={cn("w-full", className)}>
            <input
                type="file"
                id={fileInputId}
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileSelect}
                className="hidden"
                disabled={isLoading}
            />

            <Button asChild className="w-full cursor-pointer bg-white text-black hover:bg-neutral-200 hover:text-black" disabled={isLoading}>
                 <Label htmlFor={fileInputId} className="cursor-pointer">
                    {isLoading ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                       <UploadCloud className="mr-2 h-4 w-4" />
                    )}
                    {isLoading ? "Enviando..." : hasImage ? "Alterar Flyer" : "Adicionar Flyer"}
                </Label>
            </Button>
        </div>
    );
}
