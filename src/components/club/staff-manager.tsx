'use client';

import { useState } from 'react';
import { collection, deleteDoc, doc, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { Eye, EyeOff, Loader2, ScanLine, Trash2, UserPlus } from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import type { StaffAccess } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { createHostessAccount, hostessEmail, HOSTESS_LOGIN_RE, normalizeHostessLogin } from '@/lib/staff';
import { confirmAction } from '@/components/confirm-dialog';

/** Dono do clube cria o login e a senha das hostess da portaria. */
export function StaffManager({ clubId, clubName, clubSlug, adminUids }: { clubId: string; clubName: string; clubSlug: string; adminUids?: string[] }) {
    const firestore = useFirestore();
    const { user } = useUser();
    const { toast } = useToast();
    const [login, setLogin] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const staffQuery = useMemoFirebase(() => {
        if (!firestore || !clubId) return null;
        // Casa com dono escolhido pelo super admin: as regras liberam pela cópia dos administradores
        if (adminUids && user && clubId !== user.uid) {
            return query(collection(firestore, 'staffAccess'), where('clubId', '==', clubId), where('adminUids', 'array-contains', user.uid));
        }
        return query(collection(firestore, 'staffAccess'), where('clubId', '==', clubId));
    }, [firestore, clubId, adminUids, user]);
    const { data: staff, isLoading } = useCollection<StaffAccess>(staffQuery);

    const handleAdd = async () => {
        const value = normalizeHostessLogin(login);
        if (!HOSTESS_LOGIN_RE.test(value)) {
            toast({ variant: 'destructive', title: 'Login inválido', description: 'Use de 3 a 30 letras minúsculas, números, ponto, hífen ou sublinhado (sem espaços).' });
            return;
        }
        if (password.length < 6) {
            toast({ variant: 'destructive', title: 'Senha curta', description: 'A senha precisa ter pelo menos 6 caracteres.' });
            return;
        }
        setIsSaving(true);
        try {
            const uid = await createHostessAccount(value, password, clubId);
            await setDoc(doc(firestore, 'staffAccess', `${clubId}_${uid}`), {
                clubId,
                clubName,
                clubSlug,
                login: value,
                uid,
                email: hostessEmail(value, clubId),
                ...(adminUids ? { adminUids } : {}),
                createdAt: serverTimestamp(),
            });
            toast({ title: 'Hostess criada', description: `Login "${value}". Anote a senha: ela não aparece de novo.` });
            setLogin('');
            setPassword('');
        } catch (e: any) {
            console.error(e);
            const description = e?.code === 'auth/email-already-in-use'
                ? 'Esse login já foi usado neste clube. Escolha outro.'
                : e?.code === 'auth/weak-password'
                    ? 'Senha fraca. Use pelo menos 6 caracteres.'
                    : 'Tente novamente em instantes.';
            toast({ variant: 'destructive', title: 'Não foi possível criar a hostess', description });
        } finally {
            setIsSaving(false);
        }
    };

    const handleRemove = async (access: StaffAccess) => {
        const who = access.login || access.email;
        if (!(await confirmAction({
            title: `Remover o acesso de "${who}" à portaria?`,
            description: 'Esse login deixa de funcionar.',
            confirmText: 'Remover acesso',
            destructive: true,
        }))) return;
        try {
            await deleteDoc(doc(firestore, 'staffAccess', access.id));
            toast({ title: 'Acesso removido' });
        } catch (e) {
            console.error(e);
            toast({ variant: 'destructive', title: 'Erro ao remover o acesso' });
        }
    };

    return (
        <Card className="bg-card">
            <CardContent className="p-6 space-y-5">
                <div>
                    <h2 className="text-lg font-black uppercase tracking-tight flex items-center gap-2">
                        <ScanLine className="w-5 h-5 text-primary" /> Equipe da portaria
                    </h2>
                    <p className="text-sm text-muted-foreground mt-1">
                        Crie um login e uma senha para cada hostess. Ela entra pelo menu da página do clube, em
                        <span className="text-white font-bold"> Adm hostess</span>, escolhe a festa e faz o check-in de todas as listas.
                        Ela não consegue editar listas, eventos nem o perfil.
                    </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                    <div className="space-y-1.5">
                        <Label htmlFor="staff-login" className="text-xs uppercase tracking-[0.06em] text-muted-foreground">Login</Label>
                        <Input
                            id="staff-login"
                            autoComplete="off"
                            autoCapitalize="none"
                            placeholder="ex: ana.portaria"
                            value={login}
                            onChange={(e) => setLogin(e.target.value.toLowerCase().replace(/\s/g, ''))}
                            className="h-12"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="staff-password" className="text-xs uppercase tracking-[0.06em] text-muted-foreground">Senha</Label>
                        <div className="relative">
                            <Input
                                id="staff-password"
                                type={showPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                placeholder="mínimo 6 caracteres"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter' && !isSaving) handleAdd(); }}
                                className="h-12 pr-11"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(v => !v)}
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-zinc-500 hover:text-white"
                                aria-label={showPassword ? 'Esconder senha' : 'Mostrar senha'}
                            >
                                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                        </div>
                    </div>
                    <Button onClick={handleAdd} disabled={isSaving || !login || !password} className="h-12 rounded-full px-5 font-black uppercase text-[10px] tracking-[0.06em]">
                        {isSaving ? <Loader2 className="animate-spin" /> : <><UserPlus className="mr-2 h-4 w-4" /> Criar hostess</>}
                    </Button>
                </div>

                {isLoading ? (
                    <div className="flex justify-center py-2"><Loader2 className="animate-spin w-5 h-5" /></div>
                ) : staff && staff.length > 0 ? (
                    <div className="divide-y divide-zinc-800 rounded-xl">
                        {staff.map(s => (
                            <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                                <div className="min-w-0">
                                    <p className="text-sm font-bold truncate">{s.login || s.email}</p>
                                    <p className="text-[10px] uppercase tracking-[0.06em] text-zinc-500">{s.login ? 'Login e senha' : 'Conta Google (antigo)'}</p>
                                </div>
                                <Button variant="ghost" size="icon" onClick={() => handleRemove(s)} className="text-destructive hover:bg-destructive/10 rounded-full h-9 w-9 shrink-0" aria-label={`Remover ${s.login || s.email}`}>
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-xs text-muted-foreground">Nenhuma hostess cadastrada ainda.</p>
                )}
                <p className="text-[11px] text-zinc-500">
                    Para trocar a senha, remova a hostess e crie de novo com outro login. A senha não fica salva em lugar nenhum: anote antes de passar para ela.
                </p>
            </CardContent>
        </Card>
    );
}
