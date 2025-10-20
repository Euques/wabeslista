'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { Button } from './ui/button';
import { UploadCloud, Edit } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Label } from './ui/label';
import { useStorage } from '@/firebase';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';


interface ImageUploaderProps {
    onUploadComplete: (url: string) => void;
    storagePath: string;
    fileName: string;
    initialImageUrl?: string | null;
    aspect?: number;
    cropEnabled?: boolean;
    className?: string;
}

async function canvasToBlob(canvas: HTMLCanvasElement, type?: string, quality?: number): Promise<Blob> {
    return new Promise((resolve, reject) => {
        canvas.toBlob(blob => {
            if (!blob) {
                reject(new Error('Canvas to Blob conversion failed'));
                return;
            }
            resolve(blob);
        }, type, quality);
    });
}


export function ImageUploader({
    onUploadComplete,
    storagePath,
    fileName,
    initialImageUrl,
    aspect,
    cropEnabled = true,
    className
}: ImageUploaderProps) {
    const storage = useStorage();
    const [currentImageUrl, setCurrentImageUrl] = useState(initialImageUrl);
    const [isUploading, setIsUploading] = useState(false);
    
    const [imgSrc, setImgSrc] = useState('');
    const [crop, setCrop] = useState<Crop>();
    const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
    const [isCropping, setIsCropping] = useState(false);
    
    const imgRef = useRef<HTMLImageElement>(null);
    const previewCanvasRef = useRef<HTMLCanvasElement>(null);
    const fileInputId = useRef(`file-input-${Math.random().toString(36).substring(2, 9)}`).current;
    const { toast } = useToast();

    useEffect(() => {
        setCurrentImageUrl(initialImageUrl);
    }, [initialImageUrl]);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const input = e.target;
        if (input.files && input.files.length > 0) {
            const file = input.files[0];
            setCrop(undefined); 
            const reader = new FileReader();
            reader.addEventListener('load', () => {
                const result = reader.result?.toString() || '';
                setImgSrc(result);
                if (cropEnabled) {
                    setIsCropping(true);
                } else {
                    // Directly use the image data URI without cropping dialog
                    handleUpload(result);
                }
            });
            reader.readAsDataURL(file);
        }
        input.value = '';
    };

    const handleUpload = useCallback(async (imageDataUri: string, cropData?: PixelCrop) => {
        setIsUploading(true);
        setIsCropping(false);
        setImgSrc('');

        try {
            let imageBlob: Blob;

            // data:image/jpeg;base64,...
            const imageType = imageDataUri.substring(imageDataUri.indexOf(':') + 1, imageDataUri.indexOf(';'));
            const base64Data = imageDataUri.split(',')[1];
            const byteCharacters = atob(base64Data);
            const byteNumbers = new Array(byteCharacters.length);
            for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
            }
            const byteArray = new Uint8Array(byteNumbers);
            imageBlob = new Blob([byteArray], {type: imageType});


            if (cropEnabled && cropData && imgRef.current) {
                const canvas = document.createElement('canvas');
                const image = imgRef.current;
                const scaleX = image.naturalWidth / image.width;
                const scaleY = image.naturalHeight / image.height;
                canvas.width = cropData.width;
                canvas.height = cropData.height;
                const ctx = canvas.getContext('2d');
                if (!ctx) throw new Error("Could not get canvas context");
                
                ctx.drawImage(
                    image,
                    cropData.x * scaleX,
                    cropData.y * scaleY,
                    cropData.width * scaleX,
                    cropData.height * scaleY,
                    0,
                    0,
                    cropData.width,
                    cropData.height
                );
                imageBlob = await canvasToBlob(canvas, 'image/webp', 0.8);
            } else if (!cropEnabled) {
                // For non-cropped images, we still convert to webp if possible
                const image = new window.Image();
                image.src = imageDataUri;
                await new Promise(resolve => image.onload = resolve);
                const canvas = document.createElement('canvas');
                canvas.width = image.naturalWidth;
                canvas.height = image.naturalHeight;
                const ctx = canvas.getContext('2d');
                if (!ctx) throw new Error("Could not get canvas context");
                ctx.drawImage(image, 0, 0);
                imageBlob = await canvasToBlob(canvas, 'image/webp', 0.8);
            }
           
            const filePath = `${storagePath}${fileName}`;
            const fileRef = storageRef(storage, filePath);
            
            await uploadBytes(fileRef, imageBlob);
            const url = await getDownloadURL(fileRef);

            onUploadComplete(url);
            setCurrentImageUrl(url);
            toast({
                title: 'Sucesso!',
                description: 'A imagem foi enviada.',
            });

        } catch (error: any) {
            console.error("Image upload failed", error);
            toast({
                variant: 'destructive',
                title: 'Falha no Upload',
                description: error.message || "Não foi possível enviar a imagem.",
            });
        } finally {
            setIsUploading(false);
        }
    }, [storage, storagePath, fileName, cropEnabled, onUploadComplete, toast]);

    const handleSaveCrop = async () => {
        if (!imgSrc || !completedCrop) {
            toast({
                variant: 'destructive',
                title: 'Erro de Corte',
                description: 'Nenhuma área de corte foi selecionada.',
            });
            return;
        }
        await handleUpload(imgSrc, completedCrop);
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
                disabled={isUploading || isCropping}
            />

            {isCropping && imgSrc && (
                 <Dialog open={isCropping} onOpenChange={(open) => !open && setIsCropping(false)}>
                    <DialogContent className="max-w-md h-[80vh] flex flex-col p-0 gap-0">
                        <DialogHeader className="p-6 pb-4 border-b">
                            <DialogTitle>Recortar Imagem</DialogTitle>
                        </DialogHeader>
                        <div className="flex-1 min-h-0 p-6 flex items-center justify-center bg-zinc-900">
                             <ReactCrop
                                crop={crop}
                                onChange={(_, percentCrop) => setCrop(percentCrop)}
                                onComplete={(c) => setCompletedCrop(c)}
                                aspect={aspect}
                                className="max-w-full max-h-full"
                            >
                                <img
                                    ref={imgRef}
                                    alt="Crop me"
                                    src={imgSrc}
                                    onLoad={onImageLoad}
                                    style={{ maxHeight: 'calc(80vh - 150px)', objectFit: 'contain' }}
                                />
                            </ReactCrop>
                        </div>
                        <DialogFooter className="p-4 border-t shrink-0 bg-background">
                            <Button variant="outline" onClick={() => setIsCropping(false)}>Cancelar</Button>
                            <Button onClick={handleSaveCrop} disabled={!completedCrop || isUploading}>
                                {isUploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Salvar Imagem
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}
            
            <Label 
                htmlFor={fileInputId}
                className={cn(
                  "relative block w-full h-full rounded-md overflow-hidden border border-zinc-700 group bg-zinc-900",
                  (isUploading || isCropping) ? "cursor-wait" : "cursor-pointer"
                )}
                style={{ aspectRatio: aspect || 'auto' }}
            >
                {currentImageUrl && !isUploading && (
                    <div className="absolute inset-0">
                        <Image src={currentImageUrl} alt="Imagem atual" layout="fill" objectFit="cover" unoptimized/>
                    </div>
                )}
                
                {isUploading && (
                  <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center z-10 p-4 gap-4">
                    <div className="flex flex-col items-center gap-2 text-white">
                        <Loader2 className="w-8 h-8 animate-spin" />
                        <p className="text-sm font-semibold mt-2">Processando...</p>
                    </div>
                  </div>
                )}
                
                {!(isUploading || isCropping) && (
                    <div className="absolute inset-0 flex items-center justify-center">
                        {currentImageUrl ? (
                             <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-zinc-800 text-white border-2 border-white">
                                    <Edit />
                                </div>
                            </div>
                        ) : (
                             <div className="w-full h-full border-2 border-dashed border-zinc-700 rounded-md flex flex-col items-center justify-center text-muted-foreground hover:bg-zinc-800/50 hover:border-zinc-600 transition-colors p-4">
                                <UploadCloud className="w-10 h-10" />
                                <span className="mt-2 text-sm font-semibold text-center">Clique para adicionar imagem</span>
                            </div>
                        )}
                    </div>
                )}
            </Label>
        </div>
    );
}
