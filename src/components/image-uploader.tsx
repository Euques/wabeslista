'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from './ui/button';
import { UploadCloud, Edit } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerFooter } from './ui/drawer';
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Label } from './ui/label';
import { ManagedImage } from './managed-image';


interface ImageUploaderProps {
    onUploadComplete: (url: string) => void;
    initialImageUrl?: string | null;
    aspect?: number;
    cropEnabled?: boolean;
    circularCrop?: boolean;
    className?: string;
}

export function ImageUploader({
    onUploadComplete,
    initialImageUrl,
    aspect,
    cropEnabled = true,
    circularCrop = false,
    className
}: ImageUploaderProps) {
    const [isProcessing, setIsProcessing] = useState(false);
    
    // For the crop tool
    const [cropSource, setCropSource] = useState('');
    const [crop, setCrop] = useState<Crop>();
    const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
    const [isCropping, setIsCropping] = useState(false);
    
    const imgRef = useRef<HTMLImageElement>(null);
    const fileInputId = useRef(`file-input-${Math.random().toString(36).substring(2, 9)}`).current;
    const { toast } = useToast();

    // The URL to be displayed (can be remote or local data URI)
    const [previewUrl, setPreviewUrl] = useState(initialImageUrl || '');

    useEffect(() => {
        // When the initialImageUrl from props changes (e.g., loading an existing event),
        // update the previewUrl state.
        setPreviewUrl(initialImageUrl || '');
    }, [initialImageUrl]);


    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const input = e.target;
        if (input.files && input.files.length > 0) {
            const file = input.files[0];
            setCrop(undefined); 
            const reader = new FileReader();
            reader.addEventListener('load', () => {
                const result = reader.result?.toString() || '';
                if (cropEnabled) {
                    setCropSource(result);
                    setIsCropping(true);
                } else {
                    // For non-cropped images (like flyers), update preview and parent immediately
                    setPreviewUrl(result);
                    onUploadComplete(result);
                }
            });
            reader.readAsDataURL(file);
        }
        input.value = ''; // Reset input for re-selection of the same file
    };

    const handleSaveCrop = async () => {
        setIsProcessing(true);
        if (!cropSource || !completedCrop) {
            toast({
                variant: 'destructive',
                title: 'Erro de Corte',
                description: 'Nenhuma área de corte foi selecionada.',
            });
            setIsProcessing(false);
            return;
        }
        
        const canvas = document.createElement('canvas');
        const image = imgRef.current!;
        const scaleX = image.naturalWidth / image.width;
        const scaleY = image.naturalHeight / image.height;
        canvas.width = completedCrop.width;
        canvas.height = completedCrop.height;
        const ctx = canvas.getContext('2d');
         if (!ctx) {
             toast({ variant: 'destructive', title: 'Erro', description: 'Não foi possível processar a imagem.' });
             setIsProcessing(false);
             return;
         }
        ctx.drawImage(
            image,
            completedCrop.x * scaleX,
            completedCrop.y * scaleY,
            completedCrop.width * scaleX,
            completedCrop.height * scaleY,
            0,
            0,
            completedCrop.width,
            completedCrop.height
        );
        const croppedDataUrl = canvas.toDataURL('image/webp', 0.8);
        setPreviewUrl(croppedDataUrl); // Update the preview with the cropped image
        onUploadComplete(croppedDataUrl); // Notify parent component
        setIsCropping(false);
        setCropSource('');
        setIsProcessing(false);
        toast({
            title: 'Sucesso!',
            description: 'A imagem foi recortada. Salve o formulário para confirmar.',
        });
    };
    

    function onImageLoad(e: React.SyntheticEvent<HTMLImageElement>) {
      if (aspect) {
        const { width, height } = e.currentTarget;
        const newCrop = centerCrop(
          makeAspectCrop(
            {
              unit: '%',
              width: 90,
            },
            aspect,
            width,
            height,
          ),
          width,
          height,
        );
        setCrop(newCrop);
      }
    }

    return (
        <div className={cn("space-y-4", className)}>
            <input
                type="file"
                id={fileInputId}
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
                disabled={isProcessing}
            />

            {isCropping && cropSource && (
                 <Drawer open={isCropping} onOpenChange={(open) => !open && setIsCropping(false)}>
                    <DrawerContent className="max-h-[90vh] flex flex-col bg-card">
                        <DrawerHeader className="p-4 border-b">
                            <DrawerTitle>Recortar Imagem</DrawerTitle>
                        </DrawerHeader>
                        <div className="flex-1 min-h-0 p-4 flex items-center justify-center bg-[#151515]/80">
                             <ReactCrop
                                crop={crop}
                                onChange={(_, percentCrop) => setCrop(percentCrop)}
                                onComplete={(c) => setCompletedCrop(c)}
                                aspect={aspect}
                                circularCrop={circularCrop}
                                className="max-w-full max-h-full"
                            >
                                <img
                                    ref={imgRef}
                                    alt="Crop me"
                                    src={cropSource}
                                    onLoad={onImageLoad}
                                    style={{ maxHeight: 'calc(90vh - 200px)' }}
                                />
                            </ReactCrop>
                        </div>
                        <DrawerFooter className="p-4 border-t bg-card flex-col">
                            <Button onClick={handleSaveCrop} disabled={!completedCrop || isProcessing}>
                                {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Salvar Imagem
                            </Button>
                            <Button variant="outline" onClick={() => setIsCropping(false)}>Cancelar</Button>
                        </DrawerFooter>
                    </DrawerContent>
                </Drawer>
            )}
            
            <Label
                htmlFor={fileInputId}
                className={cn(
                    "group relative flex items-center justify-center w-full h-full min-h-[140px] rounded-md overflow-hidden border-2 border-dashed border-zinc-700 bg-zinc-900/50 transition-colors",
                    (isProcessing) ? "cursor-wait" : "cursor-pointer hover:bg-zinc-800/50 hover:border-zinc-600",
                    circularCrop && "rounded-full"
                )}
                style={{ aspectRatio: previewUrl ? undefined : (aspect || 'auto') }}
            >
                {previewUrl && (
                    <>
                        <ManagedImage src={previewUrl} alt="Imagem selecionada" layout="fill" objectFit="cover" unoptimized />
                        <div className="absolute inset-0 z-10 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-zinc-800 text-white border-2 border-white">
                                <Edit />
                            </div>
                        </div>
                    </>
                )}
                
                {!previewUrl && (
                    <div className="flex flex-col items-center justify-center text-muted-foreground p-4">
                        {isProcessing ? (
                            <Loader2 className="w-10 h-10 animate-spin" />
                        ) : (
                            <>
                                <UploadCloud className="w-10 h-10" />
                                <span className="mt-2 text-sm font-semibold text-center">Clique para adicionar imagem</span>
                            </>
                        )}
                    </div>
                )}
            </Label>
        </div>
    );
}
