'use client';

import React from 'react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { PlusCircle, ExternalLink } from 'lucide-react';
import type { NightclubProfile } from '@/types';
import { Button } from '../ui/button';
import { cn } from '@/lib/utils';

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
                <AccordionTrigger className="p-5 hover:no-underline [&[data-state=open]>div>svg]:rotate-180">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-zinc-900 rounded-lg">
                            <PlusCircle className="w-5 h-5 text-white" />
                        </div>
                        <div className="text-left">
                            <h2 className="text-sm font-black text-white tracking-tighter uppercase leading-none">Veja Mais</h2>
                            <p className="text-[10px] text-zinc-500 font-bold uppercase mt-1">Acesse os links importantes do clube.</p>
                        </div>
                    </div>
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-6 space-y-2">
                    {clubProfile.links.map((link, index) => (
                        <a href={link.url} target="_blank" rel="noopener noreferrer" key={index} className="block">
                             <Button 
                                variant="secondary" 
                                className="w-full justify-between h-14 bg-card hover:bg-zinc-800 border-none rounded-xl px-4"
                            >
                                <span className="font-black text-[11px] uppercase tracking-widest">{link.title}</span>
                                <ExternalLink className="w-4 h-4 text-zinc-500" />
                            </Button>
                        </a>
                    ))}
                </AccordionContent>
            </AccordionItem>
        </Accordion>
    )
}
