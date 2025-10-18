
'use client';

import React, { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { Button } from './ui/button';
import { UploadCloud, X, Loader2, Edit } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { processAndUploadImage } from '@/ai/flows/process-image-flow';
import type { StorageError } from 'firebase/storage';


interface ImageUploaderProps {
    onUploadComplete: (url: string) => void;
    storagePath: string;
    fileName: string;
    initialImageUrl?: string | null;
    aspect?: number; 
}

export function ImageUploader({
    onUploadComplete,
    storagePath,
    fileName,
    initialImageUrl,
    aspect = 1,
}: ImageUploaderProps) {
    const [currentImageUrl, setCurrentImageUrl] = useState(initialImageUrl);
    const [isProcessing, setIsProcessing] = useState(false);
    
    // States for cropping
    const [imgSrc, setImgSrc] = useState('');
    const [crop, setCrop] = useState<Crop>();
    const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
    const [isCropping, setIsCropping] = useState(false);
    
    const imgRef = useRef<HTMLImageElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const { toast } = useToast();

     useEffect(() => {
        setCurrentImageUrl(initialImageUrl);
    }, [initialImageUrl]);


    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            setCrop(undefined) // Makes crop preview update between images.
            const reader = new FileReader();
            reader.addEventListener('load', () => {
                setImgSrc(reader.result?.toString() || '');
                setIsCropping(true);
            });
            reader.readAsDataURL(e.target.files[0]);
        }
    };

    const handleSaveCrop = async () => {
        if (!completedCrop || !imgSrc) {
            toast({
                variant: 'destructive',
                title: 'Erro',
                description: 'Nenhuma área de corte selecionada.',
            });
            return;
        }

        setIsProcessing(true);
        setIsCropping(false);

        try {
            const naturalWidth = imgRef.current?.naturalWidth || 0;
            const naturalHeight = imgRef.current?.naturalHeight || 0;

            const scaleX = naturalWidth / (imgRef.current?.width || 1);
            const scaleY = naturalHeight / (imgRef.current?.height || 1);

            const finalCrop: PixelCrop = {
                ...completedCrop,
                x: completedCrop.x * scaleX,
                y: completedCrop.y * scaleY,
                width: completedCrop.width * scaleX,
                height: completedCrop.height * scaleY,
            };
            
            const result = await processAndUploadImage({
                imageDataUri: imgSrc,
                crop: finalCrop,
                storagePath,
                fileName,
            });

            if (result.url) {
                onUploadComplete(result.url);
                setCurrentImageUrl(result.url);
                toast({
                    title: 'Sucesso!',
                    description: 'A imagem foi enviada.',
                });
            } else {
                throw new Error("O flow não retornou uma URL.");
            }

        } catch (error: any) {
             console.error("Image processing/upload failed", error);
            let description = "Não foi possível processar ou enviar a imagem. Tente novamente.";
            // Check for specific Firebase Storage error code
            if (error.cause && (error.cause as any).code === 'storage/unauthorized') {
                description = "Permissão negada. Verifique as regras de segurança do Firebase Storage.";
            } else if (error.message) {
                description = error.message;
            }
            toast({
                variant: 'destructive',
                title: 'Falha no Upload',
                description: description,
            });
        } finally {
            setIsProcessing(false);
            setImgSrc('');
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };
    
    const handleRemoveImage = () => {
        onUploadComplete('');
        setCurrentImageUrl(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const triggerFileInput = () => fileInputRef.current?.click();

    function onImageLoad(e: React.SyntheticEvent<HTMLImageElement>) {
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
        setCompletedCrop(newCrop);
      }


    return (
        <div className="space-y-4">
            <input
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                ref={fileInputRef}
                className="hidden"
                disabled={isProcessing}
            />

            {isCropping && imgSrc && (
                <Dialog open={isCropping} onOpenChange={setIsCropping}>
                     <DialogContent className="max-w-md">
                        <DialogHeader>
                            <DialogTitle>Recortar Imagem</DialogTitle>
                        </DialogHeader>
                        <div className="flex justify-center">
                            <ReactCrop
                                crop={crop}
                                onChange={(_, percentCrop) => setCrop(percentCrop)}
                                onComplete={(c) => setCompletedCrop(c)}
                                aspect={aspect}
                            >
                                <img
                                    ref={imgRef}
                                    alt="Crop me"
                                    src={imgSrc}
                                    onLoad={onImageLoad}
                                    className="max-h-[60vh] object-contain"
                                />
                            </ReactCrop>
                        </div>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => setIsCropping(false)}>Cancelar</Button>
                            <Button onClick={handleSaveCrop} disabled={!completedCrop || isProcessing}>
                                {isProcessing && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                                Salvar Imagem
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}

            {currentImageUrl && !isProcessing ? (
                <div 
                    className="relative w-full rounded-md overflow-hidden border border-zinc-700 group"
                    style={{ aspectRatio: aspect }}
                >
                    <Image src={currentImageUrl} alt="Imagem atual" fill objectFit="cover" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                         <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            onClick={handleRemoveImage}
                            className="w-10 h-10 rounded-full"
                        >
                            <X />
                        </Button>
                        <Button
                            type="button"
                            variant="secondary"
                            size="icon"
                            onClick={triggerFileInput}
                            className="w-10 h-10 rounded-full"
                        >
                            <Edit />
                        </Button>
                    </div>
                </div>
            ) : (
                 <button
                    type="button"
                    onClick={triggerFileInput}
                    disabled={isProcessing}
                    className="w-full border-2 border-dashed border-zinc-700 rounded-md flex flex-col items-center justify-center text-muted-foreground hover:bg-zinc-800/50 hover:border-zinc-600 transition-colors disabled:opacity-50 disabled:cursor-wait"
                    style={{ aspectRatio: aspect }}
                >
                    {isProcessing ? (
                        <>
                            <Loader2 className="w-10 h-10 mb-2 animate-spin" />
                            <span>Processando...</span>
                        </>
                    ) : (
                        <>
                            <UploadCloud className="w-10 h-10 mb-2" />
                            <span>Clique para enviar</span>
                        </>
                    )}
                </button>
            )}
        </div>
    );
}
