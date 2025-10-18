'use client';

import React, { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { Button } from './ui/button';
import { UploadCloud, Edit } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { Progress } from './ui/progress';
import { Loader2 } from 'lucide-react';
import { getSignedUploadUrl } from '@/firebase/storage';

interface ImageUploaderProps {
    onUploadComplete: (url: string) => void;
    storagePath: string;
    fileName: string;
    initialImageUrl?: string | null;
    aspect?: number;
    cropEnabled?: boolean;
}

function canvasPreview(
  image: HTMLImageElement,
  canvas: HTMLCanvasElement,
  crop: PixelCrop
) {
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('No 2d context');
  }

  const scaleX = image.naturalWidth / image.width;
  const scaleY = image.naturalHeight / image.height;
  const pixelRatio = window.devicePixelRatio || 1;

  canvas.width = Math.floor(crop.width * scaleX * pixelRatio);
  canvas.height = Math.floor(crop.height * scaleY * pixelRatio);

  ctx.scale(pixelRatio, pixelRatio);
  ctx.imageSmoothingQuality = 'high';

  const cropX = crop.x * scaleX;
  const cropY = crop.y * scaleY;

  const centerX = image.naturalWidth / 2;
  const centerY = image.naturalHeight / 2;

  ctx.save();
  ctx.translate(-cropX, -cropY);
  ctx.translate(centerX, centerY);
  ctx.translate(-centerX, -centerY);
  ctx.drawImage(
    image,
    0,
    0,
    image.naturalWidth,
    image.naturalHeight,
  );

  ctx.restore();
}

async function getCroppedBlob(image: HTMLImageElement, crop: PixelCrop): Promise<Blob | null> {
    const canvas = document.createElement('canvas');
    canvasPreview(image, canvas, crop);
    return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.8));
}

export function ImageUploader({
    onUploadComplete,
    storagePath,
    fileName,
    initialImageUrl,
    aspect,
    cropEnabled = true,
}: ImageUploaderProps) {
    const [currentImageUrl, setCurrentImageUrl] = useState(initialImageUrl);
    const [uploadProgress, setUploadProgress] = useState<number | null>(null);
    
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

    const uploadBlob = async (blob: Blob) => {
        setUploadProgress(0);
        const filePath = `${storagePath}${fileName}`;

        try {
            // 1. Get signed URL from our server action
            const { uploadUrl, publicUrl } = await getSignedUploadUrl({
                filePath,
                contentType: blob.type,
            });

            // 2. Upload the file to the signed URL using fetch
            const xhr = new XMLHttpRequest();
            xhr.open('PUT', uploadUrl, true);
            xhr.setRequestHeader('Content-Type', blob.type);

            xhr.upload.onprogress = (event) => {
                if (event.lengthComputable) {
                    const progress = (event.loaded / event.total) * 100;
                    setUploadProgress(progress);
                }
            };
            
            xhr.onload = () => {
                if (xhr.status === 200) {
                    onUploadComplete(publicUrl);
                    setCurrentImageUrl(publicUrl);
                    toast({
                        title: 'Sucesso!',
                        description: 'A imagem foi enviada.',
                    });
                } else {
                    throw new Error(`Falha no upload: status ${xhr.status}`);
                }
                 setUploadProgress(null);
            };

            xhr.onerror = () => {
                 let description = "Não foi possível enviar a imagem. Verifique sua conexão.";
                 if (!navigator.onLine) {
                     description = "Você parece estar offline. Verifique sua conexão com a internet.";
                 } else if (xhr.status === 0) {
                     description = "Erro de CORS. O domínio do ambiente precisa ser autorizado na configuração do Google Cloud Storage."
                 }
                toast({
                    variant: 'destructive',
                    title: 'Falha no Upload',
                    description: description,
                });
                setUploadProgress(null);
            };

            xhr.send(blob);

        } catch (error: any) {
            console.error("Image upload failed", error);
            toast({
                variant: 'destructive',
                title: 'Falha no Upload',
                description: error.message || 'Não foi possível preparar o upload.',
            });
            setUploadProgress(null);
        }
    };


    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            const file = e.target.files[0];
            setCrop(undefined); 
            
            if (!cropEnabled) {
                uploadBlob(file);
            } else {
                const reader = new FileReader();
                reader.addEventListener('load', () => {
                    setImgSrc(reader.result?.toString() || '');
                    setIsCropping(true);
                });
                reader.readAsDataURL(file);
            }
        }
         if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleSaveCrop = async () => {
        const image = imgRef.current;
        if (!image || !completedCrop) {
            toast({
                variant: 'destructive',
                title: 'Erro de Corte',
                description: 'Não foi possível processar a área de corte da imagem.',
            });
            return;
        }
        
        setIsCropping(false);

        try {
            const blob = await getCroppedBlob(image, completedCrop);
            if (!blob) throw new Error('Falha ao criar blob da imagem.');
            uploadBlob(blob);
        } catch (error: any) {
            console.error("Image processing/upload failed", error);
            toast({
                variant: 'destructive',
                title: 'Falha no Processamento',
                description: error.message || "Não foi possível processar a imagem.",
            });
        } finally {
            setImgSrc('');
        }
    };
    
    const triggerFileInput = () => fileInputRef.current?.click();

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
    
    const isUploading = uploadProgress !== null;

    return (
        <div className="space-y-4">
            <input
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                ref={fileInputRef}
                className="hidden"
                disabled={isUploading}
            />

            {isCropping && imgSrc && (
                <Dialog open={isCropping} onOpenChange={setIsCropping}>
                    <DialogContent className="max-w-md h-[80vh] flex flex-col p-0 gap-0">
                        <DialogHeader className="p-6 pb-4">
                            <DialogTitle>Recortar Imagem</DialogTitle>
                        </DialogHeader>
                        <div className="flex-1 min-h-0 overflow-y-auto p-6 pt-0">
                            <ReactCrop
                                crop={crop}
                                onChange={(_, percentCrop) => setCrop(percentCrop)}
                                onComplete={(c) => setCompletedCrop(c)}
                                aspect={aspect}
                                className="flex justify-center items-center"
                            >
                                <img
                                    ref={imgRef}
                                    alt="Crop me"
                                    src={imgSrc}
                                    onLoad={onImageLoad}
                                    style={{ maxHeight: 'calc(80vh - 150px)' }}
                                    className="object-contain"
                                />
                            </ReactCrop>
                        </div>
                        <DialogFooter className="p-6 pt-4 border-t shrink-0 bg-background">
                            <Button variant="outline" onClick={() => setIsCropping(false)}>Cancelar</Button>
                            <Button onClick={handleSaveCrop} disabled={!completedCrop}>
                                Salvar Imagem
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}
            
            <div 
                className="relative w-full rounded-md overflow-hidden border border-zinc-700 group bg-zinc-900"
                style={{ aspectRatio: aspect || (cropEnabled ? 1 : 'auto'), minHeight: cropEnabled ? '120px' : 'auto' }}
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
                        <p className="text-sm font-semibold mt-2">Enviando...</p>
                    </div>
                    <Progress value={uploadProgress} className="w-4/5" />
                  </div>
                )}
                
                {!isUploading && (
                    <>
                        {currentImageUrl ? (
                             <div 
                                className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                            >
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="icon"
                                    onClick={triggerFileInput}
                                    className="w-12 h-12 rounded-full"
                                >
                                    <Edit />
                                </Button>
                            </div>
                        ) : (
                             <button
                                type="button"
                                onClick={triggerFileInput}
                                disabled={isUploading}
                                className="w-full h-full border-2 border-dashed border-zinc-700 rounded-md flex flex-col items-center justify-center text-muted-foreground hover:bg-zinc-800/50 hover:border-zinc-600 transition-colors disabled:opacity-50 disabled:cursor-wait p-4"
                            >
                                <UploadCloud className="w-10 h-10" />
                                <span className="mt-2 text-sm font-semibold">Adicionar Flyer</span>
                            </button>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
