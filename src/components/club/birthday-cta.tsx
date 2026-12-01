'use client';

import { useEffect, useState } from 'react';
import { Cake } from 'lucide-react';
import { getBirthdayPath } from '@/lib/guest-list';
import { DashedDivider, MenuButton, SectionTitle } from '@/components/club/menu-button';

/** Bloco "É aniversariante?" na página do clube. */
export function BirthdayCta({ clubSlug }: { clubSlug: string }) {
    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);

    return (
        <div className="mx-auto max-w-md space-y-4 py-2">
            <DashedDivider />
            <SectionTitle className="pt-2">É aniversariante?</SectionTitle>
            <MenuButton
                label="Comemore seu aniversário"
                hint="Crie sua lista com foto e chame os amigos"
                icon={Cake}
                href={getBirthdayPath(clubSlug, hostname)}
                variant="outline"
            />
            <DashedDivider />
        </div>
    );
}
