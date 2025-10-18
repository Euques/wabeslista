
'use client';

import React, { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { Button } from './ui/button';
import { UploadCloud, X, Loader2, Edit } from 'lucide-react';
import { useStorage } from '@/firebase';
import { ref, uploadBytes, getDownloadURL, type StorageError } from 'firebase/storage';
import { useToast } from '@/hooks/use-toast';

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
    const [isUploading, setIsUploading] = useState(false);
    
    const fileInputRef = useRef<HTMLInputElement>(null);
    const storage = useStorage();
    const { toast } = useToast();

     useEffect(() => {
        setCurrentImageUrl(initialImageUrl);
    }, [initialImageUrl]);

    const handleUpload = async (file: File) => {
        if (!storage) {
            toast({
                variant: 'destructive',
                title: 'Erro de Serviço',
                description: 'O serviço de armazenamento não está disponível.',
            });
            return;
        }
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
            const imageRef = ref(storage, `${storagePath}${fileName}`);
            
            const result = await uploadBytes(imageRef, file, { contentType: file.type });
            const url = await getDownloadURL(result.ref);

            onUploadComplete(url);
            setCurrentImageUrl(url);
            
            toast({
                title: 'Sucesso!',
                description: 'A imagem foi enviada.',
            });

        } catch (error) {
            console.error("Upload failed", error);
             let description = "Não foi possível enviar a imagem. Tente novamente.";
            if (error as StorageError) {
                if ((error as StorageError).code === 'storage/unauthorized') {
                    description = "Permissão negada. Verifique as regras de segurança do Firebase Storage.";
                }
            }
            toast({
                variant: 'destructive',
                title: 'Falha no Upload',
                description: description,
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
        onUploadComplete('');
        setCurrentImageUrl(null);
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
                    disabled={isUploading}
                    className="w-full border-2 border-dashed border-zinc-700 rounded-md flex flex-col items-center justify-center text-muted-foreground hover:bg-zinc-800/50 hover:border-zinc-600 transition-colors disabled:opacity-50 disabled:cursor-wait"
                    style={{ aspectRatio: aspect }}
                >
                    {isUploading ? (
                        <>
                            <Loader2 className="w-10 h-10 mb-2 animate-spin" />
                            <span>Enviando imagem...</span>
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
