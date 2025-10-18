
'use client';

import React, { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { Button } from './ui/button';
import { UploadCloud, X, Loader2, Edit } from 'lucide-react';
import { useStorage } from '@/firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { useToast } from '@/hooks/use-toast';

interface ImageUploaderProps {
    onUploadComplete: (url: string) => void;
    storagePath: string;
    fileName: string;
    initialImageUrl?: string | null;
    aspect?: number; 
}

const IMAGE_QUALITY = 0.75;
const MAX_WIDTH = 1080;

async function resizeAndConvertToWebp(file: File): Promise<Blob> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = document.createElement('img');
            img.src = event.target?.result as string;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                
                const scale = img.width > MAX_WIDTH ? MAX_WIDTH / img.width : 1;

                canvas.width = img.width * scale;
                canvas.height = img.height * scale;

                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    return reject(new Error('Could not get canvas context'));
                }
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

                canvas.toBlob(
                    (blob) => {
                        if (!blob) {
                            return reject(new Error('Canvas to Blob conversion failed'));
                        }
                        resolve(blob);
                    },
                    'image/webp',
                    IMAGE_QUALITY
                );
            };
            img.onerror = (error) => reject(error);
        };
        reader.onerror = (error) => reject(error);
    });
}


export function ImageUploader({
    onUploadComplete,
    storagePath,
    fileName,
    initialImageUrl,
    aspect = 1,
}: ImageUploaderProps) {
    const [currentImageUrl, setCurrentImageUrl] = useState(initialImageUrl);
    const [isUploading, setIsUploading] = useState(false);
    const [isRemoving, setIsRemoving] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const storage = useStorage();
    const { toast } = useToast();


     useEffect(() => {
        setCurrentImageUrl(initialImageUrl);
    }, [initialImageUrl]);

    const handleUpload = async (file: File) => {
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            toast({
                variant: 'destructive',
                title: 'Arquivo Inválido',
                description: 'Por favor, selecione um arquivo de imagem.',
            });
            return;
        }

        setIsUploading(true);

        try {
            const imageBlob = await resizeAndConvertToWebp(file);
            const imageRef = ref(storage, `${storagePath}${fileName}`);
            const result = await uploadBytes(imageRef, imageBlob);
            const url = await getDownloadURL(result.ref);

            onUploadComplete(url);
            setCurrentImageUrl(url);
            toast({
                title: 'Sucesso!',
                description: 'A imagem foi enviada e otimizada.',
            });

        } catch (error) {
            console.error("Upload failed", error);
            const errorMessage = error instanceof Error ? error.message : "Não foi possível enviar a imagem. Tente novamente.";
            toast({
                variant: 'destructive',
                title: 'Falha no Upload',
                description: errorMessage,
            });
        } finally {
            setIsUploading(false);
             if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };
    
    const onSelectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            handleUpload(e.target.files[0]);
        }
    };
    
    const handleRemoveImage = () => {
        setIsRemoving(true);
        onUploadComplete('');
        setCurrentImageUrl(null);
        setIsRemoving(false);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const triggerFileInput = () => fileInputRef.current?.click();

    return (
        <div className="space-y-4">
            <input
                type="file"
                accept="image/*"
                onChange={onSelectFile}
                ref={fileInputRef}
                className="hidden"
                disabled={isUploading}
            />
            {currentImageUrl && !isUploading ? (
                <div 
                    className="relative w-full rounded-md overflow-hidden border border-zinc-700 group"
                    style={{ aspectRatio: aspect }}
                >
                    <Image src={currentImageUrl} alt="Imagem atual" layout="fill" objectFit="cover" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                         <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            onClick={handleRemoveImage}
                            disabled={isRemoving}
                            className="w-10 h-10 rounded-full"
                        >
                            {isRemoving ? <Loader2 className="animate-spin" /> : <X />}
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
                    disabled={isUploading}
                    className="w-full border-2 border-dashed border-zinc-700 rounded-md flex flex-col items-center justify-center text-muted-foreground hover:bg-zinc-800/50 hover:border-zinc-600 transition-colors disabled:opacity-50 disabled:cursor-wait"
                    style={{ aspectRatio: aspect }}
                >
                    {isUploading ? (
                        <>
                            <Loader2 className="w-10 h-10 mb-2 animate-spin" />
                            <span>Otimizando imagem...</span>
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
