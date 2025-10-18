
'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import Image from 'next/image';
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from 'react-image-crop';
import { useDebounceEffect } from './useDebounceEffect';
import { canvasPreview } from './canvasPreview';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { UploadCloud, X, Loader2, Edit } from 'lucide-react';
import { useStorage } from '@/firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import 'react-image-crop/dist/ReactCrop.css';
import { useToast } from '@/hooks/use-toast';


interface ImageUploaderProps {
    onUploadComplete: (url: string) => void;
    storagePath: string;
    fileName: string;
    initialImageUrl?: string | null;
    aspect?: number;
}

function centerAspectCrop(
  mediaWidth: number,
  mediaHeight: number,
  aspect: number,
) {
  return centerCrop(
    makeAspectCrop(
      {
        unit: '%',
        width: 90,
      },
      aspect,
      mediaWidth,
      mediaHeight,
    ),
    mediaWidth,
    mediaHeight,
  )
}


export function ImageUploader({
    onUploadComplete,
    storagePath,
    fileName,
    initialImageUrl,
    aspect = 1,
}: ImageUploaderProps) {
    const [imgSrc, setImgSrc] = useState('');
    const [crop, setCrop] = useState<Crop>();
    const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
    const [isCropping, setIsCropping] = useState(false);
    const [currentImageUrl, setCurrentImageUrl] = useState(initialImageUrl);
    const [isUploading, setIsUploading] = useState(false);
    const [isRemoving, setIsRemoving] = useState(false);

    const previewCanvasRef = useRef<HTMLCanvasElement>(null);
    const imgRef = useRef<HTMLImageElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const storage = useStorage();
    const { toast } = useToast();


     useEffect(() => {
        setCurrentImageUrl(initialImageUrl);
    }, [initialImageUrl]);

    const onSelectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            setCrop(undefined); // Makes crop preview update between images.
            const reader = new FileReader();
            reader.addEventListener('load', () => {
                setImgSrc(reader.result?.toString() || '');
                setIsCropping(true);
            });
            reader.readAsDataURL(e.target.files[0]);
        }
    };
    
    function onImageLoad(e: React.SyntheticEvent<HTMLImageElement>) {
      if (aspect) {
        const { width, height } = e.currentTarget
        setCrop(centerAspectCrop(width, height, aspect))
      }
    }

    useDebounceEffect(
      async () => {
        if (
          completedCrop?.width &&
          completedCrop?.height &&
          imgRef.current &&
          previewCanvasRef.current
        ) {
          canvasPreview(
            imgRef.current,
            previewCanvasRef.current,
            completedCrop,
            1,
            0
          )
        }
      },
      100,
      [completedCrop],
    )
    
    const handleUpload = async () => {
        const canvas = previewCanvasRef.current;
        if (!canvas) {
            toast({
                variant: 'destructive',
                title: 'Erro',
                description: 'Ocorreu um erro ao preparar a imagem.',
            });
            return;
        }

        setIsUploading(true);

        try {
            const blob = await new Promise<Blob | null>((resolve) => {
                canvas.toBlob(resolve, 'image/webp', 0.75);
            });

            if (!blob) {
                throw new Error('Não foi possível criar a imagem para upload.');
            }

            const imageRef = ref(storage, `${storagePath}${fileName}`);
            const result = await uploadBytes(imageRef, blob);
            const url = await getDownloadURL(result.ref);

            onUploadComplete(url);
            setCurrentImageUrl(url);
            setIsCropping(false);
            setImgSrc('');
            
        } catch (error) {
            console.error("Upload failed", error);
            toast({
                variant: 'destructive',
                title: 'Falha no Upload',
                description: 'Não foi possível enviar a imagem. Verifique sua conexão ou as permissões de armazenamento.',
            });
        } finally {
            setIsUploading(false);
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
            />
            {currentImageUrl ? (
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
                    className="w-full border-2 border-dashed border-zinc-700 rounded-md flex flex-col items-center justify-center text-muted-foreground hover:bg-zinc-800/50 hover:border-zinc-600 transition-colors"
                    style={{ aspectRatio: aspect }}
                >
                    <UploadCloud className="w-10 h-10 mb-2" />
                    <span>Clique para enviar</span>
                </button>
            )}

            <Dialog open={isCropping} onOpenChange={setIsCropping}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Recortar Imagem</DialogTitle>
                    </DialogHeader>
                    {imgSrc && (
                        <div className="relative">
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
                                    style={{ maxHeight: '70vh' }}
                                />
                            </ReactCrop>
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsCropping(false)}>Cancelar</Button>
                        <Button onClick={handleUpload} disabled={isUploading}>
                            {isUploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Salvar Imagem
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <canvas ref={previewCanvasRef} className="hidden" />
        </div>
    );
}
