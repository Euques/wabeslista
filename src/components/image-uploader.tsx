

'use client';

import React, { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { Button } from './ui/button';
import { UploadCloud, X, Loader2, Edit, Check } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { useStorage } from '@/firebase';
import { ref as storageRef, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { Progress } from './ui/progress';

interface ImageUploaderProps {
    onUploadComplete: (url: string) => void;
    storagePath: string;
    fileName: string;
    initialImageUrl?: string | null;
    aspect?: number;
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

export function ImageUploader({
    onUploadComplete,
    storagePath,
    fileName,
    initialImageUrl,
    aspect = 1,
}: ImageUploaderProps) {
    const storage = useStorage();
    const [currentImageUrl, setCurrentImageUrl] = useState(initialImageUrl);
    const [isProcessing, setIsProcessing] = useState(false);
    const [uploadProgress, setUploadProgress] = useState<number | null>(null);
    
    const [imgSrc, setImgSrc] = useState('');
    const [crop, setCrop] = useState<Crop>();
    const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
    const [isCropping, setIsCropping] = useState(false);
    
    const imgRef = useRef<HTMLImageElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const previewCanvasRef = useRef<HTMLCanvasElement>(null);
    const { toast } = useToast();

    useEffect(() => {
        setCurrentImageUrl(initialImageUrl);
    }, [initialImageUrl]);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            setCrop(undefined);
            const reader = new FileReader();
            reader.addEventListener('load', () => {
                setImgSrc(reader.result?.toString() || '');
                setIsCropping(true);
            });
            reader.readAsDataURL(e.target.files[0]);
        }
    };

    const handleSaveCrop = async () => {
        const image = imgRef.current;
        const canvas = previewCanvasRef.current;
        if (!image || !canvas || !completedCrop) {
            toast({
                variant: 'destructive',
                title: 'Erro de Corte',
                description: 'Não foi possível processar a área de corte da imagem.',
            });
            return;
        }

        setIsProcessing(true);
        setUploadProgress(0);
        setIsCropping(false);

        try {
            const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.8));

            if (!blob) {
                throw new Error('Falha ao criar blob da imagem.');
            }
            
            if (!storage) {
              throw new Error('Serviço de storage não está pronto.');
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
                        description = "Permissão negada. Verifique se você está logado e se as regras de segurança permitem o upload."
                    }
                     toast({
                        variant: 'destructive',
                        title: 'Falha no Upload',
                        description: description,
                    });
                    setIsProcessing(false);
                    setUploadProgress(null);
                },
                async () => {
                    const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                    onUploadComplete(downloadURL);
                    setCurrentImageUrl(downloadURL);
                    toast({
                        title: 'Sucesso!',
                        description: 'A imagem foi enviada.',
                        action: <Check className="h-5 w-5 text-green-500" />,
                    });
                    setIsProcessing(false);
                    setUploadProgress(null);
                }
            );

        } catch (error: any) {
            console.error("Image processing/upload failed", error);
            toast({
                variant: 'destructive',
                title: 'Falha no Processamento',
                description: error.message || "Não foi possível processar a imagem.",
            });
            setIsProcessing(false);
            setUploadProgress(null);
        } finally {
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
    }

    const showUploadingState = isProcessing || uploadProgress !== null;

    return (
        <div className="space-y-4">
            <canvas ref={previewCanvasRef} className="hidden" />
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
                                    style={{ display: 'block', maxWidth: '100%' }}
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
            
            {showUploadingState && (
                 <div className="relative w-full border-2 border-dashed border-zinc-700 rounded-md flex flex-col items-center justify-center p-4" style={{ aspectRatio: aspect }}>
                    <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-2 text-white z-10">
                        <Loader2 className="w-10 h-10 animate-spin" />
                        <span>Enviando...</span>
                    </div>
                    {uploadProgress !== null && (
                        <Progress value={uploadProgress} className="absolute bottom-4 left-4 right-4 h-2 z-20" />
                    )}
                 </div>
            )}

            {!showUploadingState && currentImageUrl && (
                <div 
                    className="relative w-full rounded-md overflow-hidden border border-zinc-700 group"
                    style={{ aspectRatio: aspect }}
                >
                    <Image src={currentImageUrl} alt="Imagem atual" fill objectFit="cover" unoptimized/>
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
            )}
            
            {!showUploadingState && !currentImageUrl && (
                 <button
                    type="button"
                    onClick={triggerFileInput}
                    disabled={isProcessing}
                    className="w-full border-2 border-dashed border-zinc-700 rounded-md flex flex-col items-center justify-center text-muted-foreground hover:bg-zinc-800/50 hover:border-zinc-600 transition-colors disabled:opacity-50 disabled:cursor-wait"
                    style={{ aspectRatio: aspect }}
                >
                    <UploadCloud className="w-10 h-10 mb-2" />
                    <span>Clique para enviar</span>
                </button>
            )}
        </div>
    );
}
