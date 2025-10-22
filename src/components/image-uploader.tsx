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
import { useStorage } from '@/firebase';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { ManagedImage } from './managed-image';


interface ImageUploaderProps {
    onUploadComplete: (url: string) => void;
    storagePath: string;
    fileName: string;
    initialImageUrl?: string | null;
    aspect?: number;
    cropEnabled?: boolean;
    circularCrop?: boolean;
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
    circularCrop = false,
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
                    uploadOriginalImage(file);
                }
            });
            reader.readAsDataURL(file);
        }
        input.value = '';
    };

    const uploadOriginalImage = useCallback(async (file: File) => {
        setIsUploading(true);
        try {
            if (!storage) {
                throw new Error("Serviço de armazenamento não disponível.");
            }
            const filePath = `${storagePath}${fileName}`;
            const fileRef = storageRef(storage, filePath);
            await uploadBytes(fileRef, file);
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
    }, [storage, storagePath, fileName, onUploadComplete, toast]);

    const handleUpload = useCallback(async (imageDataUri: string, cropData?: PixelCrop) => {
        setIsUploading(true);
        setIsCropping(false);
        setImgSrc('');

        try {
            let imageBlob: Blob;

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
            } else {
                const imageType = imageDataUri.substring(imageDataUri.indexOf(':') + 1, imageDataUri.indexOf(';'));
                const base64Data = imageDataUri.split(',')[1];
                const byteCharacters = atob(base64Data);
                const byteNumbers = new Array(byteCharacters.length);
                for (let i = 0; i < byteCharacters.length; i++) {
                    byteNumbers[i] = byteCharacters.charCodeAt(i);
                }
                const byteArray = new Uint8Array(byteNumbers);
                imageBlob = new Blob([byteArray], {type: imageType});
            }
           
            if (!storage) {
              throw new Error("Serviço de armazenamento não disponível.");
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
                                    src={imgSrc}
                                    onLoad={onImageLoad}
                                    style={{ maxHeight: 'calc(90vh - 200px)' }}
                                />
                            </ReactCrop>
                        </div>
                        <DrawerFooter className="p-4 border-t bg-card flex-col">
                            <Button onClick={handleSaveCrop} disabled={!completedCrop || isUploading}>
                                {isUploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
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
                    (isUploading || isCropping) ? "cursor-wait" : "cursor-pointer hover:bg-zinc-800/50 hover:border-zinc-600",
                    circularCrop && "rounded-full"
                )}
                style={{ aspectRatio: currentImageUrl ? undefined : (aspect || 'auto') }}
            >
                {currentImageUrl && !isUploading && (
                    <>
                        <ManagedImage src={currentImageUrl} alt="Imagem atual" layout="fill" objectFit="cover" unoptimized />
                        <div className="absolute inset-0 z-10 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-zinc-800 text-white border-2 border-white">
                                <Edit />
                            </div>
                        </div>
                    </>
                )}

                {isUploading && (
                    <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center z-30 p-4 gap-4 text-white">
                        <Loader2 className="w-8 h-8 animate-spin" />
                        <p className="text-sm font-semibold mt-2">Processando...</p>
                    </div>
                )}
                
                {!currentImageUrl && !isUploading && (
                    <div className="flex flex-col items-center justify-center text-muted-foreground p-4">
                        <UploadCloud className="w-10 h-10" />
                        <span className="mt-2 text-sm font-semibold text-center">Clique para adicionar imagem</span>
                    </div>
                )}
            </Label>
        </div>
    );
}
