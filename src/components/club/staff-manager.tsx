'use client';

import { useState } from 'react';
import { collection, deleteDoc, doc, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { Loader2, ScanLine, Trash2, UserPlus, ExternalLink } from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import type { StaffAccess } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';

const EMAIL_RE = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/;

/** Dono do clube libera/remove o e-mail das hostess que usam a portaria universal (/portaria). */
export function StaffManager({ clubId, clubName }: { clubId: string; clubName: string }) {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [email, setEmail] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    const staffQuery = useMemoFirebase(() => {
        if (!firestore || !clubId) return null;
        return query(collection(firestore, 'staffAccess'), where('clubId', '==', clubId));
    }, [firestore, clubId]);
    const { data: staff, isLoading } = useCollection<StaffAccess>(staffQuery);

    const handleAdd = async () => {
        const value = email.trim().toLowerCase();
        if (!EMAIL_RE.test(value)) {
            toast({ variant: 'destructive', title: 'E-mail inválido' });
            return;
        }
        setIsSaving(true);
        try {
            await setDoc(doc(firestore, 'staffAccess', `${clubId}_${value}`), {
                clubId,
                clubName,
                email: value,
                createdAt: serverTimestamp(),
            });
            setEmail('');
            toast({ title: 'Hostess liberada', description: `${value} já pode entrar em /portaria com a conta Google.` });
        } catch (e) {
            console.error(e);
            toast({ variant: 'destructive', title: 'Não foi possível liberar o e-mail' });
        } finally {
            setIsSaving(false);
        }
    };

    const handleRemove = async (access: StaffAccess) => {
        if (!window.confirm(`Remover o acesso de ${access.email} à portaria?`)) return;
        try {
            await deleteDoc(doc(firestore, 'staffAccess', access.id));
            toast({ title: 'Acesso removido' });
        } catch (e) {
            console.error(e);
            toast({ variant: 'destructive', title: 'Erro ao remover o acesso' });
        }
    };

    return (
        <Card className="bg-card border-zinc-800">
            <CardContent className="p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-black uppercase tracking-tight flex items-center gap-2">
                            <ScanLine className="w-5 h-5 text-primary" /> Equipe da portaria
                        </h2>
                        <p className="text-sm text-muted-foreground mt-1">
                            A hostess entra em <span className="text-white font-bold">/portaria</span> com a conta Google dela e faz o check-in
                            de todas as listas da noite, inclusive as de aniversário. Ela não consegue editar listas, eventos nem o perfil.
                        </p>
                    </div>
                    <a href="/portaria" target="_blank" rel="noopener noreferrer">
                        <Button variant="outline" className="rounded-full border-zinc-800 text-[10px] uppercase font-black tracking-widest shrink-0">
                            Abrir portaria <ExternalLink className="ml-2 h-3.5 w-3.5" />
                        </Button>
                    </a>
                </div>

                <div className="flex gap-2">
                    <Input
                        type="email"
                        placeholder="email.da.hostess@gmail.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter' && !isSaving) handleAdd(); }}
                        className="h-12 bg-black border-zinc-800"
                    />
                    <Button onClick={handleAdd} disabled={isSaving || !email.trim()} className="h-12 rounded-full px-5 font-black uppercase text-[10px] tracking-widest shrink-0">
                        {isSaving ? <Loader2 className="animate-spin" /> : <><UserPlus className="mr-2 h-4 w-4" /> Liberar</>}
                    </Button>
                </div>

                {isLoading ? (
                    <div className="flex justify-center py-2"><Loader2 className="animate-spin w-5 h-5" /></div>
                ) : staff && staff.length > 0 ? (
                    <div className="divide-y divide-zinc-800 rounded-xl border border-zinc-800">
                        {staff.map(s => (
                            <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                                <span className="text-sm font-bold truncate">{s.email}</span>
                                <Button variant="ghost" size="icon" onClick={() => handleRemove(s)} className="text-destructive hover:bg-destructive/10 rounded-full h-9 w-9 shrink-0" aria-label={`Remover ${s.email}`}>
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-xs text-muted-foreground">Nenhuma hostess cadastrada ainda.</p>
                )}
            </CardContent>
        </Card>
    );
}
