
'use client';

import React, { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { Button } from './ui/button';
import { UploadCloud, X, Loader2, Edit } from 'lucide-react';
import { useStorage } from '@/firebase';
import { ref, uploadBytes, getDownloadURL, type StorageError } from 'firebase/storage';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { canvasPreview } from './canvasPreview';
import { useDebounceEffect } from './useDebounceEffect';


interface ImageUploaderProps {
    onUploadComplete: (url: string) => void;
    storagePath: string;
    fileName: string;
    initialImageUrl?: string | null;
    aspect?: number; 
}

// Function to convert a data URL to a Blob
function dataURLtoBlob(dataurl: string) {
    const arr = dataurl.split(',');
    if (arr.length < 2) return null;
    const mimeMatch = arr[0].match(/:(.*?);/);
    if (!mimeMatch) return null;
    const mime = mimeMatch[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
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
    
    // States for cropping
    const [imgSrc, setImgSrc] = useState('');
    const [crop, setCrop] = useState<Crop>();
    const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
    const [isCropping, setIsCropping] = useState(false);
    
    const previewCanvasRef = useRef<HTMLCanvasElement>(null);
    const imgRef = useRef<HTMLImageElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const storage = useStorage();
    const { toast } = useToast();

     useEffect(() => {
        setCurrentImageUrl(initialImageUrl);
    }, [initialImageUrl]);

    useDebounceEffect(
        async () => {
          if (
            completedCrop?.width &&
            completedCrop?.height &&
            imgRef.current &&
            previewCanvasRef.current
          ) {
            // We use canvasPreview as it's much faster than imgPreview.
            canvasPreview(
              imgRef.current,
              previewCanvasRef.current,
              completedCrop,
            )
          }
        },
        100,
        [completedCrop],
      )

    const handleUpload = async (blob: Blob | null) => {
        if (!storage) {
            toast({
                variant: 'destructive',
                title: 'Erro de Serviço',
                description: 'O serviço de armazenamento não está disponível.',
            });
            return;
        }
        if (!blob) {
            toast({
                variant: 'destructive',
                title: 'Erro de Processamento',
                description: 'Não foi possível processar a imagem. Tente novamente.',
            });
            return;
        }
        
        setIsUploading(true);
        setIsCropping(false);

        try {
            const imageRef = ref(storage, `${storagePath}${fileName}`);
            
            const result = await uploadBytes(imageRef, blob, { contentType: 'image/webp' });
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
            if ((error as StorageError)?.code === 'storage/unauthorized') {
                description = "Permissão negada. Verifique as regras de segurança do Firebase Storage.";
            }
            toast({
                variant: 'destructive',
                title: 'Falha no Upload',
                description: description,
            });
        } finally {
            setIsUploading(false);
            setImgSrc('');
             if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };
    
    const onSelectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            setCrop(undefined) // Makes crop preview update between images.
            const reader = new FileReader();
            reader.addEventListener('load', () => setImgSrc(reader.result?.toString() || ''));
            reader.readAsDataURL(e.target.files[0]);
            setIsCropping(true);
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

      async function handleSaveCrop() {
        const image = imgRef.current;
        const previewCanvas = previewCanvasRef.current;
        if (!image || !previewCanvas || !completedCrop) {
          throw new Error('Crop canvas does not exist');
        }
    
        // This will size relative to the canvas size
        const scaleX = image.naturalWidth / image.width;
        const scaleY = image.naturalHeight / image.height;
    
        const offscreen = new OffscreenCanvas(
          completedCrop.width * scaleX,
          completedCrop.height * scaleY,
        );
        const ctx = offscreen.getContext('2d');
        if (!ctx) {
          throw new Error('No 2d context');
        }
    
        ctx.drawImage(
          previewCanvas,
          0,
          0,
          previewCanvas.width,
          previewCanvas.height,
          0,
          0,
          offscreen.width,
          offscreen.height,
        );
        
        const blob = await offscreen.convertToBlob({
          type: 'image/webp',
          quality: 0.75, // Adjust quality
        });
        
        handleUpload(blob);
      }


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
                                <Image
                                    ref={imgRef}
                                    alt="Crop me"
                                    src={imgSrc}
                                    width={400}
                                    height={400 * (1/aspect)}
                                    onLoad={onImageLoad}
                                    className="max-h-[60vh] object-contain"
                                />
                            </ReactCrop>
                        </div>
                         {/* Hidden canvas for preview */}
                        <canvas ref={previewCanvasRef} className="hidden" />
                        <DialogFooter>
                            <Button variant="outline" onClick={() => setIsCropping(false)}>Cancelar</Button>
                            <Button onClick={handleSaveCrop}>Salvar Imagem</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}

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
