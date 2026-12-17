'use client';

import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { Globe, KeyRound, Loader2 } from 'lucide-react';
import { useAuth, useUser } from '@/firebase';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { AccountAuthBox } from '@/components/account-auth-box';
import { isCustomDomainHost } from '@/lib/sso';
import { isHostessAccount } from '@/lib/staff';

/**
 * Login único: a casa com domínio próprio manda a pessoa para cá (?volta=<endereço da casa>).
 * Logada aqui, ela confirma e volta logada para a casa, sem digitar a senha de novo.
 */
export default function SsoPage() {
    const auth = useAuth();
    const { user, isUserLoading } = useUser();

    const [target, setTarget] = useState<URL | null | undefined>(undefined);
    useEffect(() => {
        try {
            const url = new URL(new URLSearchParams(window.location.search).get('volta') || '');
            setTarget(url.protocol === 'https:' && isCustomDomainHost(url.hostname) ? url : null);
        } catch {
            setTarget(null);
        }
    }, []);

    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const go = async (u: User) => {
        if (!target) return;
        setError('');
        if (isHostessAccount(u.email)) { setError('Login da casa não serve em outro site. Entre com a sua conta pessoal.'); return; }
        setBusy(true);
        try {
            const res = await fetch('/api/auth/handoff', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await u.getIdToken()}` },
                body: JSON.stringify({ target: target.origin }),
            });
            const data = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
            if (!res.ok || !data.token) throw new Error(data.error || 'server');
            // O passe vai depois do "#": não chega a servidor nenhum, só à página da casa
            const back = target.pathname + target.search;
            window.location.href = `${target.origin}/sso/receber#t=${encodeURIComponent(data.token)}&volta=${encodeURIComponent(back)}`;
        } catch (e) {
            setBusy(false);
            setError((e as Error).message === 'target'
                ? 'Esse endereço não é de nenhuma casa cadastrada.'
                : 'Não deu para levar o login agora. Volte e entre direto no site da casa.');
        }
    };

    return (
        <div className="flex min-h-screen flex-col bg-black text-white">
            <Header />
            <main className="container mx-auto flex w-full max-w-md flex-1 flex-col justify-center space-y-6 p-4">
                {target === undefined || isUserLoading ? (
                    <Loader2 className="mx-auto h-8 w-8 animate-spin text-zinc-500" />
                ) : target === null ? (
                    <p className="text-center text-sm text-zinc-400">Este link de entrada está incompleto. Volte ao site da casa e tente de novo.</p>
                ) : (
                    <>
                        <div className="space-y-2 text-center">
                            <KeyRound className="mx-auto h-8 w-8" strokeWidth={1.75} />
                            <h1 className="text-2xl font-black uppercase tracking-tight">Entrar no site</h1>
                            <div className="mx-auto flex w-fit max-w-full items-center gap-2 rounded-full bg-card px-4 py-2.5">
                                <Globe className="h-4 w-4 shrink-0 text-zinc-400" />
                                <span className="truncate text-sm font-semibold">{target.hostname.replace(/^www\./, '')}</span>
                            </div>
                            <p className="text-sm text-zinc-400">Use a sua conta CLUB: a mesma em todas as casas.</p>
                        </div>
                        {user && !isHostessAccount(user.email) ? (
                            <div className="space-y-3">
                                <p className="text-center text-sm text-zinc-300 [overflow-wrap:anywhere]">Você está como <strong>{user.email}</strong></p>
                                <button type="button" disabled={busy} onClick={() => go(user)} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-bold uppercase tracking-[0.06em] text-black disabled:opacity-50">
                                    {busy && <Loader2 className="h-4 w-4 animate-spin" />} Continuar
                                </button>
                                <button type="button" onClick={() => auth?.signOut()} className="w-full text-sm text-zinc-400 underline">Usar outra conta</button>
                            </div>
                        ) : (
                            <AccountAuthBox initialMode="login" onSignedIn={u => go(u)} />
                        )}
                        {error && <p className="rounded-xl bg-red-500/10 p-3 text-center text-sm text-red-300">{error}</p>}
                        <a href={target.href} className="block text-center text-sm text-zinc-500 underline [overflow-wrap:anywhere]">Voltar para {target.hostname}</a>
                    </>
                )}
            </main>
            <Footer />
        </div>
    );
}
