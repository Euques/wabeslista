'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { applyActionCode, confirmPasswordReset, signInWithEmailAndPassword, verifyPasswordResetCode } from 'firebase/auth';
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, ShieldAlert } from 'lucide-react';
import { useAuth, useFirestore } from '@/firebase';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { ensureAccountRole, homeForRole } from '@/lib/roles';
import { doc, getDoc } from 'firebase/firestore';
import { isHostessAccount } from '@/lib/staff';
import { cn } from '@/lib/utils';

const inputClass = 'h-12 w-full rounded-xl border border-white/10 bg-zinc-900 px-4 pr-12 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-white/40';

/**
 * Página própria dos links que o Firebase manda por e-mail (no lugar da página padrão do Google).
 * Configurada no console: Authentication → Modelos → "Personalizar URL de ação" = <site>/redefinir-senha.
 * - mode=resetPassword: criar a nova senha (e já entra com ela);
 * - mode=verifyEmail: confirmar o e-mail.
 */
function ActionContent() {
    const params = useSearchParams();
    const mode = params.get('mode');
    const oobCode = params.get('oobCode') || '';
    const auth = useAuth();
    const firestore = useFirestore();
    const router = useRouter();

    const [state, setState] = useState<'checking' | 'form' | 'done' | 'invalid'>('checking');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [show, setShow] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!auth) return;
        if (!oobCode) { setState('invalid'); return; }
        if (mode === 'resetPassword') {
            verifyPasswordResetCode(auth, oobCode)
                .then(e => { setEmail(e); setState('form'); })
                .catch(() => setState('invalid'));
        } else if (mode === 'verifyEmail') {
            applyActionCode(auth, oobCode).then(() => setState('done')).catch(() => setState('invalid'));
        } else {
            setState('invalid');
        }
    }, [auth, mode, oobCode]);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!auth) return;
        setError('');
        if (password.length < 6) { setError('A senha precisa ter pelo menos 6 caracteres.'); return; }
        if (password !== confirm) { setError('As duas senhas não são iguais.'); return; }
        setBusy(true);
        try {
            await confirmPasswordReset(auth, oobCode, password);
            setState('done');
            // Já entra com a senha nova e vai para a área da conta
            const cred = await signInWithEmailAndPassword(auth, email, password);
            const home = isHostessAccount(cred.user.email)
                ? homeForRole('staff')
                : homeForRole((firestore ? await ensureAccountRole(firestore, cred.user.uid, (await getDoc(doc(firestore, 'nightclubProfiles', cred.user.uid)).catch(() => null))?.exists() ? 'owner' : 'client', { email: cred.user.email }) : null)?.role);
            setTimeout(() => router.push(home), 1200);
        } catch (err) {
            const code = (err as { code?: string })?.code;
            if (code === 'auth/expired-action-code' || code === 'auth/invalid-action-code') setState('invalid');
            else if (code === 'auth/weak-password') setError('Essa senha é fraca. Use pelo menos 6 caracteres.');
            else setError(`Não deu certo. Tente de novo.${code ? ` (${code})` : ''}`);
        } finally {
            setBusy(false);
        }
    };

    if (state === 'checking') {
        return <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-zinc-500" /></div>;
    }

    if (state === 'invalid') {
        return (
            <div className="space-y-4 text-center">
                <ShieldAlert className="mx-auto h-10 w-10 text-zinc-400" strokeWidth={1.75} />
                <h1 className="text-2xl font-black uppercase tracking-tight">Link expirado</h1>
                <p className="text-sm text-zinc-400">
                    Este link já foi usado ou expirou. Cada pedido novo cancela os anteriores: use sempre o e-mail mais recente,
                    ou peça outro em “Esqueci minha senha”.
                </p>
                <Link href="/login" className="inline-flex h-12 w-full items-center justify-center rounded-full bg-white text-xs font-bold uppercase tracking-[0.06em] text-black">
                    Pedir um link novo
                </Link>
            </div>
        );
    }

    if (state === 'done') {
        return (
            <div className="space-y-4 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10" strokeWidth={1.75} />
                <h1 className="text-2xl font-black uppercase tracking-tight">{mode === 'verifyEmail' ? 'E-mail confirmado' : 'Senha criada'}</h1>
                <p className="text-sm text-zinc-400">
                    {mode === 'verifyEmail' ? 'Pronto, seu e-mail está confirmado.' : 'Entrando com a sua nova senha…'}
                </p>
                {mode === 'verifyEmail' && (
                    <Link href="/login" className="inline-flex h-12 w-full items-center justify-center rounded-full bg-white text-xs font-bold uppercase tracking-[0.06em] text-black">Entrar</Link>
                )}
            </div>
        );
    }

    return (
        <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2 text-center">
                <KeyRound className="mx-auto h-8 w-8" strokeWidth={1.75} />
                <h1 className="text-2xl font-black uppercase tracking-tight">Nova senha</h1>
                <p className="text-sm text-zinc-400">Crie a senha da conta <strong className="text-white">{email}</strong>.</p>
            </div>
            {(['password', 'confirm'] as const).map(field => (
                <div key={field} className="relative">
                    <input
                        className={inputClass}
                        type={show ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder={field === 'password' ? 'Nova senha (mín. 6)' : 'Repita a nova senha'}
                        value={field === 'password' ? password : confirm}
                        onChange={e => (field === 'password' ? setPassword : setConfirm)(e.target.value)}
                    />
                    {field === 'password' && (
                        <button type="button" onClick={() => setShow(v => !v)} aria-label={show ? 'Esconder senha' : 'Mostrar senha'} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-zinc-500">
                            {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                        </button>
                    )}
                </div>
            ))}
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button type="submit" disabled={busy} className={cn('flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-bold uppercase tracking-[0.06em] text-black active:scale-[0.98] disabled:opacity-50')}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Salvar senha e entrar
            </button>
        </form>
    );
}

export default function AuthActionPage() {
    return (
        <div className="flex min-h-screen flex-col bg-black text-white">
            <Header />
            <main className="container mx-auto flex w-full max-w-md flex-1 flex-col justify-center p-4">
                <Suspense fallback={<Loader2 className="mx-auto h-8 w-8 animate-spin text-zinc-500" />}>
                    <ActionContent />
                </Suspense>
            </main>
            <Footer />
        </div>
    );
}
