'use client';

import React from 'react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { PlusCircle, ExternalLink } from 'lucide-react';
import type { NightclubProfile } from '@/types';
import { Button } from '../ui/button';

export function LinkSection({ clubProfile }: { clubProfile: NightclubProfile }) {
    if (!clubProfile.links || clubProfile.links.length === 0) {
        return null;
    }

    const defaultValue = clubProfile.linksAccordionOpen ? "item-1" : undefined;

    return (
        <Accordion type="single" collapsible defaultValue={defaultValue} className="w-full bg-card rounded-lg border-border">
            <AccordionItem value="item-1" className="border-b-0">
                <AccordionTrigger className="p-4 hover:no-underline">
                    <div className="flex items-center gap-3">
                        <PlusCircle className="w-5 h-5"/>
                        <div className="text-left">
                            <span className="font-semibold text-md">VEJA MAIS</span>
                            <p className="text-xs text-muted-foreground font-normal">Acesse os links importantes do clube.</p>
                        </div>
                    </div>
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-4 space-y-2">
                    {clubProfile.links.map((link, index) => (
                        <a href={link.url} target="_blank" rel="noopener noreferrer" key={index} className="block">
                             <Button variant="secondary" className="w-full justify-between h-12">
                                <span>{link.title}</span>
                                <ExternalLink className="w-4 h-4 text-muted-foreground" />
                            </Button>
                        </a>
                    ))}
                </AccordionContent>
            </AccordionItem>
        </Accordion>
    )
}
