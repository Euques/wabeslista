'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { deleteField, doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { Loader2, Megaphone } from 'lucide-react';
import { useAuth, useFirestore, useUser } from '@/firebase';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { AccountAuthBox } from '@/components/account-auth-box';
import { isHostessAccount } from '@/lib/staff';
import { PROMOTER_CODE_RE } from '@/lib/promoter';
import type { NightclubProfile } from '@/types';

/**
 * Convite de promoter: o dono gera o link na página Promoters e manda para a pessoa.
 * Ela cria a conta (ou entra) com e-mail e senha e a conta fica ligada àquele promoter
 * do clube: passa a ver o link dela, os nomes que trouxe e quanto ganhou.
 * O código do convite só vale uma vez.
 */
function InviteContent() {
    const params = useSearchParams();
    const clubId = params.get('c') || '';
    const promoterId = params.get('p') || '';
    const inviteCode = params.get('k') || '';
    const valid = !!clubId && PROMOTER_CODE_RE.test(promoterId) && inviteCode.length >= 16;

    const firestore = useFirestore();
    const auth = useAuth();
    const { user, isUserLoading } = useUser();
    const router = useRouter();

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
        if (isHostessAccount(u.email)) { setError('Essa é uma conta de hostess. Saia e crie uma conta com o seu e-mail.'); return; }
        setBusy(true);
        try {
            const accountRef = doc(firestore, 'accounts', u.uid);
            const [account, ownClub] = await Promise.all([
                getDoc(accountRef),
                getDoc(doc(firestore, 'nightclubProfiles', u.uid)),
            ]);
            const role = account.data()?.role as string | undefined;
            // Dono de casa (com papel gravado ou conta antiga com casa) não vira promoter
            if (role === 'owner' || role === 'staff' || (!account.exists() && ownClub.exists())) {
                setError('Essa conta é de dono de casa. Saia e crie uma conta com outro e-mail para ser promoter.');
                return;
            }
            const displayName = (name || account.data()?.name || u.displayName || '').trim().slice(0, 60);
            const link = {
                role: 'promoter',
                clubId,
                promoterId,
                inviteCode,
                ...(u.email ? { email: u.email } : {}),
                ...(displayName.length >= 2 ? { name: displayName } : {}),
            };
            const batch = writeBatch(firestore);
            if (account.exists()) batch.update(accountRef, link);
            else batch.set(accountRef, { ...link, createdAt: serverTimestamp() });
            batch.update(doc(firestore, 'nightclubProfiles', clubId, 'promoters', promoterId), {
                linkedUid: u.uid,
                ...(u.email ? { linkedEmail: u.email } : {}),
                inviteCode: deleteField(),
            });
            await batch.commit();
            router.push('/promoter');
        } catch (err) {
            const code = (err as { code?: string })?.code;
            setError(code === 'permission-denied'
                ? 'Esse convite não vale mais (já foi usado ou o clube gerou outro). Peça um link novo ao clube.'
                : `Não deu certo. Tente de novo.${code ? ` (${code})` : ''}`);
        } finally {
            setBusy(false);
        }
    };

    if (!valid || club === null) {
        return <p className="text-center text-sm text-zinc-400">Este link de convite está incompleto ou não existe mais. Peça um novo ao clube.</p>;
    }
    if (club === undefined || isUserLoading) {
        return <div className="flex justify-center py-10"><Loader2 className="h-8 w-8 animate-spin text-zinc-500" /></div>;
    }

    return (
        <div className="space-y-6">
            <div className="space-y-2 text-center">
                <Megaphone className="mx-auto h-8 w-8" strokeWidth={1.75} />
                <h1 className="text-2xl font-black uppercase tracking-tight">Promoter do {club.name}</h1>
                <p className="text-sm text-zinc-400">
                    Com a sua conta você vê o seu link, os nomes que colocou nas listas, quem entrou e quanto ganhou.
                </p>
            </div>
            {user ? (
                <div className="space-y-3">
                    <p className="text-center text-sm text-zinc-300">Entrou como <strong>{user.email}</strong></p>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => accept(user)}
                        className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-bold uppercase tracking-[0.06em] text-black disabled:opacity-50"
                    >
                        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Aceitar convite
                    </button>
                    <button type="button" onClick={() => auth?.signOut()} className="w-full text-sm text-zinc-400 underline">
                        Usar outra conta
                    </button>
                </div>
            ) : (
                <AccountAuthBox onSignedIn={(u, info) => accept(u, info.name)} signupHint="Crie a sua conta de promoter com e-mail e senha." />
            )}
            {error && <p className="rounded-xl bg-red-500/10 p-3 text-center text-sm text-red-300">{error}</p>}
        </div>
    );
}

export default function PromoterInvitePage() {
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
