'use client';

import React, { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { Button } from './ui/button';
import { UploadCloud, Edit } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { useStorage } from '@/firebase';
import { ref as storageRef, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { Progress } from './ui/progress';
import { Loader2 } from 'lucide-react';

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
    const storage = useStorage();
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

    const uploadBlob = (blob: Blob) => {
        if (!storage) {
            toast({
                variant: 'destructive',
                title: 'Erro de Configuração',
                description: 'Serviço de storage não está pronto.',
            });
            return;
        }

        const filePath = `${storagePath}${fileName}`;
        const fileRef = storageRef(storage, filePath);
        const uploadTask = uploadBytesResumable(fileRef, blob, { contentType: 'image/webp' });

        uploadTask.on('state_changed',
            (snapshot) => {
                const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                setUploadProgress(progress);
            },
            (error) => {
                console.error("Image upload failed", error);
                let description = "Não foi possível enviar a imagem. Tente novamente.";
                if (error.code === 'storage/unauthorized') {
                    description = "Permissão negada. Verifique se você está logado e se as regras de segurança do Storage estão corretas."
                }
                if (error.code === 'storage/object-not-found' || error.code === 'storage/canceled' || (error as any).serverResponse?.includes('CORS')) {
                   description = "Erro de CORS. O seu domínio precisa ser autorizado nas configurações do Google Cloud Storage."
                }
                 toast({
                    variant: 'destructive',
                    title: 'Falha no Upload',
                    description: description,
                });
                setUploadProgress(null);
            },
            async () => {
                const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                onUploadComplete(downloadURL);
                setCurrentImageUrl(downloadURL);
                toast({
                    title: 'Sucesso!',
                    description: 'A imagem foi enviada.',
                });
                setUploadProgress(null);
            }
        );
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            const file = e.target.files[0];
            setCrop(undefined); // Reset crop
            
            if (!cropEnabled) {
                setUploadProgress(0);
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

        setUploadProgress(0);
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
            setUploadProgress(null);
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
                        <DialogHeader className="p-6 pb-0 shrink-0">
                            <DialogTitle>Recortar Imagem</DialogTitle>
                        </DialogHeader>
                        <div className="flex-1 overflow-auto p-6">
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
                                    className="max-h-full max-w-full object-contain"
                                />
                            </ReactCrop>
                        </div>
                        <DialogFooter className="p-6 pt-0 border-t shrink-0 bg-background">
                            <Button variant="outline" onClick={() => setIsCropping(false)}>Cancelar</Button>
                            <Button onClick={handleSaveCrop} disabled={!completedCrop || isUploading}>
                                {isUploading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                                Salvar Imagem
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}
            
            <div 
                className="relative w-full rounded-md overflow-hidden border border-zinc-700 group bg-zinc-900"
                style={{ aspectRatio: aspect || 16 / 9 }}
            >
              {currentImageUrl && (
                  <div className="absolute inset-0">
                    <Image src={currentImageUrl} alt="Imagem atual" fill style={{objectFit: "cover"}} unoptimized/>
                  </div>
              )}
                
                
                {isUploading && (
                  <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center z-10 p-4">
                    <div className="flex flex-col items-center gap-2 text-white">
                        <Loader2 className="w-8 h-8 animate-spin" />
                        <p className="text-sm font-semibold mt-2">Enviando...</p>
                    </div>
                    <Progress value={uploadProgress} className="w-4/5 absolute bottom-4" />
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
                                className="w-full h-full border-2 border-dashed border-zinc-700 rounded-md flex flex-col items-center justify-center text-muted-foreground hover:bg-zinc-800/50 hover:border-zinc-600 transition-colors disabled:opacity-50 disabled:cursor-wait"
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
