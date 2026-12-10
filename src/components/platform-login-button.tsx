'use client';

import { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { isCustomDomainHost, platformLoginUrl } from '@/lib/sso';

/**
 * No domínio próprio de uma casa: entrar com a conta que a pessoa já usa nas outras casas.
 * Leva à plataforma, que devolve a pessoa logada aqui. Não aparece no domínio da plataforma.
 */
export function PlatformLoginButton({ className }: { className?: string }) {
    const [href, setHref] = useState('');
    useEffect(() => {
        if (isCustomDomainHost(window.location.hostname)) setHref(platformLoginUrl());
    }, []);
    if (!href) return null;
    return (
        <div className={className}>
            <a href={href} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-bold uppercase tracking-[0.06em] text-black">
                <KeyRound className="h-4 w-4" /> Entrar com minha conta CLUB
            </a>
            <p className="mt-2 text-center text-[11px] text-zinc-500">Já tem conta em outra casa? Use a mesma, sem digitar a senha de novo.</p>
            <div className="my-4 flex items-center gap-3 text-[10px] uppercase tracking-[0.08em] text-zinc-600">
                <span className="h-px flex-1 bg-white/10" /> ou <span className="h-px flex-1 bg-white/10" />
            </div>
        </div>
    );
}
