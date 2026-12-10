'use client';

import { useEffect, useState } from 'react';
import { signInWithCustomToken } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/firebase';

/** Volta do login único: entra com o passe que a plataforma mandou e segue para a página da casa. */
export default function SsoReceivePage() {
    const auth = useAuth();
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (!auth) return;
        const params = new URLSearchParams(window.location.hash.slice(1));
        const token = params.get('t');
        const back = params.get('volta') || '/';
        const safeBack = back.startsWith('/') && !back.startsWith('//') ? back : '/';
        // Tira o passe do endereço (histórico e cópias de link)
        window.history.replaceState(null, '', window.location.pathname);
        if (!token) { setFailed(true); return; }
        signInWithCustomToken(auth, token)
            .then(() => window.location.replace(safeBack))
            .catch(() => setFailed(true));
    }, [auth]);

    return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-black p-6 text-center text-white">
            {failed ? (
                <>
                    <p className="text-sm text-zinc-400">Não deu para entrar automaticamente. Entre com o seu e-mail e senha.</p>
                    <a href="/conta" className="text-sm font-bold underline">Entrar</a>
                </>
            ) : (
                <Loader2 className="h-8 w-8 animate-spin text-zinc-500" />
            )}
        </div>
    );
}
