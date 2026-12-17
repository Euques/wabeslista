'use client';

import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { User as UserIcon, CheckCircle, Share2 } from 'lucide-react';
import type { NightclubProfile } from '@/types';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose
} from "@/components/ui/dialog"
import { cn } from '@/lib/utils';
import { whatsappLink } from '@/lib/phone';
import { useToast } from '@/hooks/use-toast';
import { SectionHeading } from '@/components/club/section-heading';
import { useClubSection } from './club-sections';
import { AboutActions, AboutFacts, AboutGallery } from './about-extras';
import { cleanAbout } from '@/lib/club-about';


const BIO_CHAR_LIMIT = 150;

export function AboutSection({ clubProfile }: { clubProfile: NightclubProfile }) {
    const [isBioExpanded, setIsBioExpanded] = useState(false);
    const [isClient, setIsClient] = useState(false);
    const { toast } = useToast();
    // Um accordion aberto por vez na página do clube
    const section = useClubSection('sobre');

    useEffect(() => {
        setIsClient(true);
    }, []);
    
    // Parte institucional: só o que a casa preencheu em Admin > Sobre a casa
    const about = cleanAbout(clubProfile.about, clubProfile);
    const bioText = clubProfile.bio || 'Biografia não disponível.';
    const isBioLong = bioText.length > BIO_CHAR_LIMIT;
    // Aberto e com fotos: o slide ocupa o topo do card, por baixo do título
    const cover = section.accordionProps.value === 'sobre' && about.photos.length > 0;

    const displayedBio = isBioLong && !isBioExpanded 
        ? `${bioText.substring(0, BIO_CHAR_LIMIT)}...` 
        : bioText;
        
    const shareUrl = clubProfile.customDomain
        ? `https://${clubProfile.customDomain}`
        : `${typeof window !== 'undefined' ? window.location.origin : ''}/${clubProfile.slug}`;
        
    const handleShare = async () => {
        const shareData = {
            title: `Perfil de ${clubProfile.name}`,
            text: `Confira o perfil e a agenda de ${clubProfile.name} no Club!`,
            url: shareUrl,
        };

        try {
            if (typeof navigator !== 'undefined' && navigator.share) {
                await navigator.share(shareData);
            } else {
                throw new Error('Não suportado');
            }
        } catch (error) {
            try {
                await navigator.clipboard.writeText(shareUrl);
                toast({
                    title: 'Link copiado!',
                    description: 'O link do perfil foi copiado para sua área de transferência.',
                });
            } catch (clipboardError) {
                console.error('Falha ao copiar:', clipboardError);
            }
        }
    };


    return (
        <Accordion ref={section.ref} {...section.accordionProps} className="w-full scroll-mt-4 overflow-hidden bg-card rounded-3xl">
            <AccordionItem value="sobre" className="border-b-0">
            <div className="relative">
                {cover && <AboutGallery photos={about.photos} name={clubProfile.name} cover />}
                <AccordionTrigger className={cn("min-h-[80px] p-4 hover:no-underline", cover && "absolute inset-x-0 top-0 z-10")}>
                    <SectionHeading icon={UserIcon} title={`Sobre ${clubProfile.name || ''}`} hint="Descrição, tags e mais." />
                </AccordionTrigger>
            </div>
            <AccordionContent className={cn("px-4 pb-4 space-y-6", cover && "pt-2")}>
                <div className="flex flex-col items-center text-center">
                    {/* Com fotos da casa, o slide fica no topo do card no lugar da foto de perfil */}
                    {about.photos.length > 0 ? null : (
                        <Avatar className="h-24 w-24 mb-4">
                            <AvatarImage src={clubProfile.profilePictureUrl} />
                            <AvatarFallback>{clubProfile.name ? clubProfile.name.substring(0, 2) : 'CL'}</AvatarFallback>
                        </Avatar>
                    )}
                    {clubProfile.verified && (
                       <Dialog>
                            <DialogTrigger asChild>
                                <Button variant="ghost" className="flex items-center gap-2 text-blue-400 font-semibold mb-4 hover:bg-blue-400/10 hover:text-blue-400">
                                    <CheckCircle className="w-5 h-5" />
                                    <span>VERIFICADO</span>
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="sm:max-w-xs bg-card">
                                <DialogHeader className="items-center text-center">
                                     <CheckCircle className="w-16 h-16 text-blue-500 mb-4" />
                                    <DialogTitle>Local Verificado</DialogTitle>
                                    <DialogDescription className="text-center pt-2 text-zinc-400">
                                        Nós do Club asseguramos que <strong>{clubProfile.name}</strong> é um local ativo na cena.
                                    </DialogDescription>
                                </DialogHeader>
                                <DialogFooter className="sm:justify-center mt-2">
                                    <DialogClose asChild>
                                        <Button type="button" variant="default">OK</Button>
                                    </DialogClose>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    )}
                    <div className="max-w-prose text-left w-full">
                        <p className="text-muted-foreground whitespace-pre-line">
                            {displayedBio}
                        </p>
                        {isBioLong && (
                             <div className="text-right">
                                <Button
                                    variant="link"
                                    onClick={() => setIsBioExpanded(!isBioExpanded)}
                                    className="text-foreground hover:text-foreground/80 p-0 h-auto mt-2 text-sm hover:no-underline"
                                >
                                    {isBioExpanded ? 'Leia menos' : 'Leia mais'}
                                </Button>
                            </div>
                        )}
                    </div>

                    {about.facts.length > 0 && <div className="mt-6 w-full"><AboutFacts facts={about.facts} /></div>}
                    {about.actions.length > 0 && <div className="mt-4 w-full"><AboutActions actions={about.actions} /></div>}

                    <div className="flex flex-wrap gap-2 mt-6 justify-center">
                        {clubProfile.tags?.filter(Boolean).map((tag) => <Badge key={tag} variant="secondary">{tag}</Badge>)}
                    </div>
                </div>

                <div className="text-center space-y-4 pt-6 border-t">
                    <h3 className="font-semibold text-sm text-muted-foreground tracking-wider">COMPARTILHE ESTE PERFIL</h3>
                    {shareUrl && (
                        <div className="mx-auto w-fit rounded-2xl bg-white p-3">
                            <QRCodeSVG value={shareUrl} size={144} level="M" aria-label="QR code do perfil" />
                        </div>
                    )}
                    <div className={cn("grid gap-2 max-w-sm mx-auto", (clubProfile.whatsapp || isClient) ? 'grid-cols-2' : 'grid-cols-1' )}>
                        {clubProfile.whatsapp && (
                            <a href={whatsappLink(clubProfile.whatsapp)} target="_blank" rel="noopener noreferrer" className="bg-zinc-700 hover:bg-zinc-600 active:scale-[0.98] transition text-xs font-semibold uppercase tracking-[0.08em] py-2 px-4 rounded-full flex items-center justify-center gap-2 h-12 text-white">
                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor"><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/></svg>
                                <span>WhatsApp</span>
                            </a>
                        )}
                        {isClient && (
                            <button onClick={handleShare} className="bg-zinc-700 hover:bg-zinc-600 active:scale-[0.98] transition text-xs font-semibold uppercase tracking-[0.08em] py-2 px-4 rounded-full flex items-center justify-center gap-2 h-12 text-white">
                                <Share2 className="h-4 w-4" /> <span>Compartilhar</span>
                            </button>
                        )}
                    </div>
                </div>
            </AccordionContent>
            </AccordionItem>
        </Accordion>
    )
}
