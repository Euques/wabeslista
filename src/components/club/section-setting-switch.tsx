'use client';

import { useState } from 'react';
import { doc } from 'firebase/firestore';
import { Loader2 } from 'lucide-react';
import { updateDocument, useFirestore } from '@/firebase';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';

type SettingField = 'menuHidden' | 'menuAccordionOpen' | 'agendaAccordionOpen' | 'linksAccordionOpen';

/**
 * Interruptor de uma opção da página pública da casa (salva na hora no perfil).
 * "invert": o interruptor mostra o contrário do campo (ex.: "Mostrar cardápio" = !menuHidden).
 */
export function SectionSettingSwitch({ clubId, field, value, invert = false, label, description, savedText }: {
    clubId: string;
    field: SettingField;
    value: boolean;
    invert?: boolean;
    label: string;
    description: string;
    /** Aviso depois de salvar, conforme o interruptor ficou ligado ou desligado */
    savedText: (on: boolean) => string;
}) {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [on, setOn] = useState(invert ? !value : value);
    const [saving, setSaving] = useState(false);
    const id = `setting-${field}`;

    const change = async (checked: boolean) => {
        if (!firestore || !clubId) return;
        setSaving(true);
        try {
            await updateDocument(doc(firestore, 'nightclubProfiles', clubId), { [field]: invert ? !checked : checked });
            setOn(checked);
            toast({ title: 'Configuração salva!', description: savedText(checked) });
        } catch {
            toast({ variant: 'destructive', title: 'Falha ao salvar', description: 'Tente de novo.' });
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="flex items-center gap-3 rounded-lg bg-zinc-800/50 p-4">
            <Switch id={id} checked={on} onCheckedChange={change} disabled={saving} />
            <Label htmlFor={id} className="flex flex-1 cursor-pointer flex-col gap-0.5">
                <span>{label}</span>
                <span className="text-xs font-normal text-muted-foreground">{description}</span>
            </Label>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
        </div>
    );
}
