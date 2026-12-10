'use client';

import { useState } from 'react';
import {
    createUserWithEmailAndPassword,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
    updateProfile,
    type User,
} from 'firebase/auth';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '@/firebase';
import { cn } from '@/lib/utils';
import { PlatformLoginButton } from '@/components/platform-login-button';

const inputClass = 'h-12 w-full rounded-xl border border-white/10 bg-zinc-900 px-4 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-white/40';

function authMessage(code?: string): string {
    switch (code) {
        case 'auth/email-already-in-use': return 'Esse e-mail já tem conta. Toque em "Já tenho conta" e entre.';
        case 'auth/invalid-credential':
        case 'auth/wrong-password':
        case 'auth/user-not-found': return 'E-mail ou senha incorretos. Se esqueceu a senha, toque em "Esqueci minha senha".';
        case 'auth/invalid-email': return 'E-mail inválido.';
        case 'auth/weak-password': return 'A senha precisa ter pelo menos 6 caracteres.';
        case 'auth/too-many-requests': return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
        case 'auth/network-request-failed': return 'Sem conexão. Tente de novo.';
        default: return `Não deu certo. Tente de novo.${code ? ` (${code})` : ''}`;
    }
}

/**
 * Entrar ou criar conta com e-mail e senha (cliente e promoter), com "Esqueci minha senha".
 * Funciona no navegador do Instagram (sem janela do Google).
 */
export function AccountAuthBox({
    onSignedIn,
    initialMode = 'signup',
    signupHint,
}: {
    /** Depois de entrar ou criar a conta (name: o nome digitado no cadastro) */
    onSignedIn: (user: User, info: { isNew: boolean; name?: string }) => Promise<void> | void;
    initialMode?: 'signup' | 'login';
    signupHint?: string;
}) {
    const auth = useAuth();
    const [mode, setMode] = useState<'signup' | 'login' | 'reset'>(initialMode);
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [show, setShow] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [resetSent, setResetSent] = useState(false);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!auth) return;
        setError('');
        const cleanEmail = email.trim();
        if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) { setError('Digite um e-mail válido.'); return; }
        if (mode === 'signup' && name.trim().length < 2) { setError('Digite o seu nome.'); return; }
        if (mode !== 'reset' && password.length < 6) { setError('A senha precisa ter pelo menos 6 caracteres.'); return; }
        setBusy(true);
        try {
            if (mode === 'reset') {
                auth.languageCode = 'pt-BR';
                await sendPasswordResetEmail(auth, cleanEmail);
                setResetSent(true);
            } else if (mode === 'signup') {
                const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
                await updateProfile(cred.user, { displayName: name.trim() }).catch(() => {});
                await onSignedIn(cred.user, { isNew: true, name: name.trim() });
            } else {
                const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
                await onSignedIn(cred.user, { isNew: false });
            }
        } catch (err) {
            setError(authMessage((err as { code?: string })?.code));
        } finally {
            setBusy(false);
        }
    };

    const tab = (id: 'signup' | 'login', label: string) => (
        <button
            type="button"
            onClick={() => { setMode(id); setError(''); }}
            className={cn('h-10 flex-1 rounded-full text-[11px] font-bold uppercase tracking-[0.06em]', mode === id ? 'bg-white text-black' : 'text-zinc-400')}
        >
            {label}
        </button>
    );

    return (
        <form onSubmit={submit} className="space-y-3">
            {/* Domínio próprio da casa: entrar com a conta da plataforma */}
            {mode !== 'reset' && <PlatformLoginButton />}
            {mode !== 'reset' && (
                <div className="flex rounded-full bg-zinc-900 p-1">
                    {tab('signup', 'Criar conta')}
                    {tab('login', 'Já tenho conta')}
                </div>
            )}
            {mode === 'signup' && signupHint && <p className="text-sm text-zinc-400">{signupHint}</p>}
            {mode === 'reset' && (
                <p className="text-sm text-zinc-400">
                    {resetSent
                        ? 'Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. Veja a caixa de entrada e o spam.'
                        : 'Digite o seu e-mail e enviaremos um link para criar uma nova senha.'}
                </p>
            )}
            {mode === 'signup' && (
                <input className={inputClass} placeholder="Seu nome" autoComplete="name" value={name} onChange={e => setName(e.target.value)} maxLength={60} />
            )}
            <input className={inputClass} type="email" inputMode="email" placeholder="E-mail" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
            {mode !== 'reset' && (
                <div className="relative">
                    <input
                        className={cn(inputClass, 'pr-12')}
                        type={show ? 'text' : 'password'}
                        placeholder={mode === 'signup' ? 'Crie uma senha (mín. 6)' : 'Senha'}
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                    />
                    <button type="button" onClick={() => setShow(v => !v)} aria-label={show ? 'Esconder senha' : 'Mostrar senha'} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-zinc-500">
                        {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                </div>
            )}
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button type="submit" disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-bold uppercase tracking-[0.06em] text-black active:scale-[0.98] disabled:opacity-50">
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === 'signup' ? 'Criar conta' : mode === 'login' ? 'Entrar' : resetSent ? 'Enviar de novo' : 'Enviar link'}
            </button>
            {mode === 'login' && (
                <button type="button" onClick={() => { setMode('reset'); setError(''); setResetSent(false); }} className="w-full text-sm text-zinc-400 underline">
                    Esqueci minha senha
                </button>
            )}
            {mode === 'reset' && (
                <button type="button" onClick={() => { setMode('login'); setError(''); }} className="w-full text-sm text-zinc-400 underline">
                    Voltar para entrar
                </button>
            )}
        </form>
    );
}
