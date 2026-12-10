'use client';

import React from 'react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { PlusCircle, ChevronRight } from 'lucide-react';
import type { NightclubProfile } from '@/types';
import { Button } from '../ui/button';
import { cn } from '@/lib/utils';
import { SectionHeading } from '@/components/club/section-heading';
import { useClubSection } from './club-sections';

export function LinkSection({ clubProfile }: { clubProfile: NightclubProfile }) {
    // Um accordion aberto por vez na página do clube ("aberto por padrão" vale quando não há agenda)
    const section = useClubSection('links', !!clubProfile.linksAccordionOpen);

    if (!clubProfile.links || clubProfile.links.length === 0) {
        return null;
    }

    return (
        <Accordion ref={section.ref} {...section.accordionProps} className="w-full scroll-mt-4">
            <AccordionItem
                value="links"
                className={cn(
                    "group/section border-none transition-all duration-500 ease-in-out overflow-hidden",
                    "data-[state=closed]:bg-card data-[state=closed]:rounded-3xl data-[state=closed]:mx-0",
                    "data-[state=open]:bg-black data-[state=open]:rounded-none data-[state=open]:-mx-4 sm:data-[state=open]:mx-0"
                )}
            >
                <AccordionTrigger className="min-h-[80px] p-4 hover:no-underline">
                    <SectionHeading icon={PlusCircle} title="Veja mais" hint="Links importantes do clube." />
                </AccordionTrigger>
                <AccordionContent className={cn("px-4 pb-6 space-y-2", section.contentPadClass)}>
                    {clubProfile.links.map((link, index) => (
                        <a href={link.url} target="_blank" rel="noopener noreferrer" key={index} className="block">
                             <Button 
                                variant="secondary" 
                                className="w-full justify-between h-14 bg-card hover:bg-zinc-800 border-none rounded-full pl-6 pr-4"
                            >
                                <span className="text-[13px] font-normal uppercase tracking-[0.06em] text-white">{link.title}</span>
                                <ChevronRight className="w-5 h-5 text-white" />
                            </Button>
                        </a>
                    ))}
                </AccordionContent>
            </AccordionItem>
        </Accordion>
    )
}
