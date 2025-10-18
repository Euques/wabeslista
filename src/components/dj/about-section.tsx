'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { User as UserIcon, CheckCircle, Share2, MessageCircle } from 'lucide-react';
import type { DjProfile } from '@/types';


function QRCode({ url }: { url: string }) {
    if (!url) return null;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}&qzone=1&bgcolor=000000&color=FFFFFF`;
    return (
         <div className="bg-[#212121] p-4 rounded-lg flex justify-center">
            <Image src={qrUrl} alt="QR Code do perfil" width={200} height={200} />
        </div>
    )
}

export function AboutSection({ djProfile }: { djProfile: DjProfile }) {
    const [pageUrl, setPageUrl] = useState('');

    useEffect(() => {
        if (typeof window !== 'undefined') {
            setPageUrl(window.location.href);
        }
    }, []);

    const handleShare = () => {
        if (navigator.share && pageUrl) {
            navigator.share({
                title: `Perfil de ${djProfile.name}`,
                text: `Confira o perfil e a agenda de ${djProfile.name} no GoDJ!`,
                url: pageUrl,
            }).catch((error) => console.log('Erro ao compartilhar', error));
        }
    };
    
    const canShare = typeof navigator !== 'undefined' && !!navigator.share;


    return (
        <Accordion type="single" collapsible defaultValue="item-1" className="w-full bg-zinc-900 rounded-lg border border-zinc-800">
            <AccordionItem value="item-1" className="border-b-0">
            <AccordionTrigger className="p-4 font-semibold text-md hover:no-underline">
                <div className="flex items-center gap-2">
                <UserIcon className="w-5 h-5"/>
                <span>SOBRE DJ {djProfile.name?.toUpperCase() || ''}</span>
                </div>
            </AccordionTrigger>
            <AccordionContent className="px-4 pb-4 space-y-6">
                <div className="flex flex-col items-center text-center">
                    <Avatar className="h-24 w-24 mb-4">
                        <AvatarImage src={djProfile.profilePictureUrl} data-ai-hint="dj portrait" />
                        <AvatarFallback>{djProfile.name ? djProfile.name.substring(0, 2) : 'DJ'}</AvatarFallback>
                    </Avatar>
                    {djProfile.verified && (
                        <div className="flex items-center gap-2 text-blue-400 font-semibold mb-4">
                            <CheckCircle className="w-5 h-5" />
                            <span>VERIFICADO</span>
                        </div>
                    )}
                    <p className="text-muted-foreground max-w-prose">{djProfile.bio || 'Biografia não disponível.'}</p>

                    <div className="flex flex-wrap gap-2 mt-6 justify-center">
                        {djProfile.tags?.filter(Boolean).map((tag) => <Badge key={tag} variant="secondary">{tag}</Badge>)}
                    </div>
                </div>

                <div className="text-center space-y-4 pt-6 border-t border-zinc-800">
                    <h3 className="font-semibold text-sm text-muted-foreground tracking-wider">COMPARTILHE ESTE PERFIL</h3>
                    {pageUrl && <QRCode url={pageUrl} />}
                    <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto">
                        {djProfile.whatsapp && (
                            <a href={`https://wa.me/${djProfile.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="bg-zinc-800 hover:bg-zinc-700 transition-colors p-3 rounded-md flex items-center justify-center gap-2">
                                <MessageCircle className="h-5 w-5" />
                                <span>WhatsApp</span>
                            </a>
                        )}
                        {canShare && (
                            <button onClick={handleShare} className="bg-zinc-800 hover:bg-zinc-700 transition-colors p-3 rounded-md flex items-center justify-center gap-2">
                                <Share2 className="h-5 w-5" /> <span>Compartilhar</span>
                            </button>
                        )}
                    </div>
                </div>
            </AccordionContent>
            </AccordionItem>
        </Accordion>
    )
}
