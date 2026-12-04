'use client';

import React from 'react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { PlusCircle, ChevronRight } from 'lucide-react';
import type { NightclubProfile } from '@/types';
import { Button } from '../ui/button';
import { cn } from '@/lib/utils';
import { SectionHeading } from '@/components/club/section-heading';

export function LinkSection({ clubProfile }: { clubProfile: NightclubProfile }) {
    if (!clubProfile.links || clubProfile.links.length === 0) {
        return null;
    }

    const defaultValue = clubProfile.linksAccordionOpen ? "item-1" : undefined;

    return (
        <Accordion type="single" collapsible defaultValue={defaultValue} className="w-full">
            <AccordionItem 
                value="item-1" 
                className={cn(
                    "border-none transition-all duration-500 ease-in-out overflow-hidden",
                    "data-[state=closed]:bg-card data-[state=closed]:rounded-2xl data-[state=closed]:mx-0",
                    "data-[state=open]:bg-black data-[state=open]:rounded-none data-[state=open]:-mx-4 sm:data-[state=open]:mx-0"
                )}
            >
                <AccordionTrigger className="p-4 hover:no-underline">
                    <SectionHeading icon={PlusCircle} title="Veja mais" hint="Links importantes do clube." />
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-6 space-y-2">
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
