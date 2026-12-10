'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { arrayUnion, doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { Loader2, UserCog } from 'lucide-react';
import { useAuth, useFirestore, useUser } from '@/firebase';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { AccountAuthBox } from '@/components/account-auth-box';
import { ensureAccountRole } from '@/lib/roles';
import { isHostessAccount } from '@/lib/staff';
import type { NightclubProfile } from '@/types';

/**
 * Convite de gerente: o dono gera o link na página Equipe. A pessoa entra (ou cria a conta)
 * e vira gerente da casa: passa a administrar pelo painel. O link vale uma vez.
 */
function InviteContent() {
    const params = useSearchParams();
    const clubId = params.get('c') || '';
    const code = params.get('k') || '';
    const valid = !!clubId && code.length >= 20;

    const firestore = useFirestore();
    const auth = useAuth();
    const { user, isUserLoading } = useUser();

    const [club, setClub] = useState<NightclubProfile | null | undefined>(undefined);
    useEffect(() => {
        if (!firestore || !valid) return;
        getDoc(doc(firestore, 'nightclubProfiles', clubId))
            .then(s => setClub(s.exists() ? ({ ...(s.data() as NightclubProfile), id: s.id }) : null))
            .catch(() => setClub(null));
    }, [firestore, clubId, valid]);

    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const accept = async (u: User, name?: string) => {
        if (!firestore) return;
        setError('');
        if (isHostessAccount(u.email)) { setError('Essa é uma conta de hostess. Saia e entre com a sua conta pessoal.'); return; }
        setBusy(true);
        try {
            // Toda conta é cliente; quem ainda não tem documento ganha um agora
            // (conta antiga com casa própria continua como dono)
            const ownsClub = (await getDoc(doc(firestore, 'nightclubProfiles', u.uid)).catch(() => null))?.exists();
            const account = await ensureAccountRole(firestore, u.uid, ownsClub ? 'owner' : 'client', { email: u.email, name: name || u.displayName || undefined });
            if (!account) throw Object.assign(new Error('conta'), { code: 'permission-denied' });
            const batch = writeBatch(firestore);
            batch.set(doc(firestore, 'nightclubProfiles', clubId, 'managers', u.uid), {
                uid: u.uid,
                ...(u.email ? { email: u.email } : {}),
                ...((account.nickname || account.name || name) ? { name: (account.nickname || account.name || name)!.slice(0, 60) } : {}),
                code,
                createdAt: serverTimestamp(),
            });
            batch.delete(doc(firestore, 'nightclubProfiles', clubId, 'managerInvites', code));
            batch.update(doc(firestore, 'accounts', u.uid), { managerOf: arrayUnion(clubId) });
            await batch.commit();
            // Abre o painel já nesta casa
            try { localStorage.setItem('club-admin:active', clubId); } catch { /* */ }
            window.location.href = '/admin/painel-de-controle';
        } catch (err) {
            const c = (err as { code?: string })?.code;
            setError(c === 'permission-denied'
                ? 'Esse convite não vale mais (já foi usado ou o dono cancelou). Peça um link novo.'
                : `Não deu certo. Tente de novo.${c ? ` (${c})` : ''}`);
        } finally {
            setBusy(false);
        }
    };

    if (!valid || club === null) {
        return <p className="text-center text-sm text-zinc-400">Este link de convite está incompleto ou não existe mais. Peça um novo ao dono da casa.</p>;
    }
    if (club === undefined || isUserLoading) {
        return <div className="flex justify-center py-10"><Loader2 className="h-8 w-8 animate-spin text-zinc-500" /></div>;
    }

    return (
        <div className="space-y-6">
            <div className="space-y-2 text-center">
                <UserCog className="mx-auto h-8 w-8" strokeWidth={1.75} />
                <h1 className="text-2xl font-black uppercase tracking-tight">Gerente do {club.name}</h1>
                <p className="text-sm text-zinc-400">
                    Você foi convidado para administrar a casa: agenda, listas, cardápio, promoters, notificações e portaria.
                </p>
            </div>
            {user ? (
                <div className="space-y-3">
                    <p className="text-center text-sm text-zinc-300">Entrou como <strong>{user.email}</strong></p>
                    <button type="button" disabled={busy} onClick={() => accept(user)} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-bold uppercase tracking-[0.06em] text-black disabled:opacity-50">
                        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Aceitar e virar gerente
                    </button>
                    <button type="button" onClick={() => auth?.signOut()} className="w-full text-sm text-zinc-400 underline">Usar outra conta</button>
                </div>
            ) : (
                <AccountAuthBox onSignedIn={(u, info) => accept(u, info.name)} signupHint="Crie a sua conta com e-mail e senha para virar gerente." />
            )}
            {error && <p className="rounded-xl bg-red-500/10 p-3 text-center text-sm text-red-300">{error}</p>}
        </div>
    );
}

export default function ManagerInvitePage() {
    return (
        <div className="flex min-h-screen flex-col bg-black text-white">
            <Header />
            <main className="container mx-auto flex w-full max-w-md flex-1 flex-col justify-center p-4">
                <Suspense fallback={<Loader2 className="mx-auto h-8 w-8 animate-spin text-zinc-500" />}>
                    <InviteContent />
                </Suspense>
            </main>
            <Footer />
        </div>
    );
}
