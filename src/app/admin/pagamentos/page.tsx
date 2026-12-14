'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Loader2, Wallet } from 'lucide-react';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { confirmAction } from '@/components/confirm-dialog';
import { useManagedClub } from '@/hooks/use-managed-club';
import { useToast } from '@/hooks/use-toast';
import { formatFee } from '@/lib/ticket-fee';

type Status = { configured: boolean; connected: boolean; expired?: boolean; accountName?: string; liveMode?: boolean };

const RESULTS: Record<string, { title: string; description?: string; destructive?: boolean }> = {
    ok: { title: 'Mercado Pago conectado!', description: 'O dinheiro dos ingressos vai cair direto nessa conta.' },
    cancelada: { title: 'Conexão cancelada', description: 'Nada mudou. Conecte quando quiser.' },
    vencida: { title: 'O tempo da conexão acabou', description: 'Toque em conectar de novo.', destructive: true },
    erro: { title: 'Não foi possível conectar', description: 'Tente de novo em alguns minutos.', destructive: true },
};

/** Aba "Receber pagamentos": a casa conecta o próprio Mercado Pago para vender ingressos. */
export default function PaymentsPage() {
    const { user, isLoading: isUserLoading, club, clubId, role } = useManagedClub();
    const router = useRouter();
    const { toast } = useToast();
    const [status, setStatus] = useState<Status | null>(null);
    const [failed, setFailed] = useState(false);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (!isUserLoading && !user) router.push('/login');
    }, [user, isUserLoading, router]);

    const call = useCallback(async (method: 'GET' | 'POST' | 'DELETE') => {
        const res = await fetch(`/api/pagamentos/mercadopago?clubId=${encodeURIComponent(clubId!)}`, {
            method, headers: { Authorization: `Bearer ${await user!.getIdToken()}` },
        });
        if (!res.ok) throw new Error(String(res.status));
        return res.json();
    }, [user, clubId]);

    const load = useCallback(() => {
        setFailed(false);
        call('GET').then(setStatus).catch(() => setFailed(true));
    }, [call]);

    const isOwner = role === 'owner';
    useEffect(() => { if (user && clubId && isOwner) load(); }, [user, clubId, isOwner, load]);

    // Volta do Mercado Pago: avisa o resultado uma vez e limpa o endereço
    useEffect(() => {
        const result = RESULTS[new URLSearchParams(window.location.search).get('conexao') || ''];
        if (!result) return;
        toast({ title: result.title, description: result.description, variant: result.destructive ? 'destructive' : undefined });
        window.history.replaceState(null, '', window.location.pathname);
    }, [toast]);

    const connect = async () => {
        setBusy(true);
        try {
            const { url } = await call('POST');
            window.location.assign(url);
        } catch {
            setBusy(false);
            toast({ variant: 'destructive', title: 'Não foi possível abrir o Mercado Pago', description: 'Tente de novo.' });
        }
    };

    const disconnect = async () => {
        if (!(await confirmAction({
            title: 'Desconectar o Mercado Pago?',
            description: 'A casa deixa de vender ingressos por aqui até conectar de novo. O dinheiro que já está na conta não muda.',
            confirmText: 'Desconectar',
            destructive: true,
        }))) return;
        setBusy(true);
        try {
            await call('DELETE');
            setStatus(s => s && { configured: s.configured, connected: false });
            toast({ title: 'Mercado Pago desconectado' });
        } catch {
            toast({ variant: 'destructive', title: 'Não foi possível desconectar', description: 'Tente de novo.' });
        } finally {
            setBusy(false);
        }
    };

    const whiteButton = 'flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-black uppercase tracking-[0.06em] text-black transition hover:bg-zinc-200 disabled:opacity-50';
    const loading = isUserLoading || !user || (isOwner && !status && !failed);

    return (
        <div className="flex min-h-screen flex-col bg-background text-white">
            <Header />
            <main className="container mx-auto max-w-xl flex-1 space-y-6 p-4 lg:p-6">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-black uppercase tracking-tight"><Wallet className="h-6 w-6" /> Receber pagamentos</h1>
                    {club?.name && <p className="mt-1 text-sm font-bold text-white">{club.name}</p>}
                    <p className="mt-1 text-sm text-muted-foreground">Conecte o Mercado Pago da casa. O dinheiro dos ingressos cai direto na sua conta.</p>
                </div>

                {loading ? (
                    <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-zinc-500" /></div>
                ) : !club ? (
                    <div className="space-y-4 rounded-2xl bg-card p-5">
                        <p className="text-sm text-zinc-300">Escolha a casa: no painel do super admin, toque nela e em &quot;Abrir painel da casa&quot;.</p>
                        <Link href="/super-admin/painel" className={whiteButton}>Escolher casa</Link>
                    </div>
                ) : !isOwner ? (
                    <p className="rounded-2xl bg-card p-5 text-sm text-zinc-300">Só o dono da casa mexe nos pagamentos.</p>
                ) : failed || !status ? (
                    <div className="space-y-4 rounded-2xl bg-card p-5">
                        <p className="text-sm text-zinc-300">Não foi possível ver a conexão agora.</p>
                        <button type="button" onClick={load} className={whiteButton}>Tentar de novo</button>
                    </div>
                ) : (
                    <>
                        <section className="space-y-4 rounded-2xl bg-card p-5">
                            <div className="flex items-center gap-3">
                                {status.connected && !status.expired
                                    ? <CheckCircle2 className="h-6 w-6 shrink-0 text-green-500" />
                                    : status.expired ? <AlertTriangle className="h-6 w-6 shrink-0 text-yellow-500" /> : <Wallet className="h-6 w-6 shrink-0 text-zinc-400" />}
                                <div className="min-w-0 flex-1">
                                    <h2 className="text-sm font-bold uppercase tracking-[0.04em]">Mercado Pago</h2>
                                    <p className="truncate text-xs text-zinc-400">
                                        {!status.configured ? 'Em breve'
                                            : status.expired ? 'A autorização venceu ou foi cancelada'
                                            : status.connected ? `Conectado${status.accountName ? `: ${status.accountName}` : ''}`
                                            : 'Não conectado'}
                                    </p>
                                </div>
                                {status.connected && status.liveMode === false && <span className="shrink-0 rounded-full bg-zinc-700 px-3 py-1 text-[10px] font-bold uppercase">Teste</span>}
                            </div>
                            {status.configured && (!status.connected || status.expired) && (
                                <button type="button" onClick={connect} disabled={busy} className={whiteButton}>
                                    {busy && <Loader2 className="h-4 w-4 animate-spin" />} {status.expired ? 'Conectar de novo' : 'Conectar Mercado Pago'}
                                </button>
                            )}
                            {status.connected && (
                                <button type="button" onClick={disconnect} disabled={busy} className="h-10 w-full rounded-full bg-zinc-800 text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-300 hover:bg-zinc-700 disabled:opacity-50">Desconectar</button>
                            )}
                        </section>
                        <section className="flex items-center justify-between gap-4 rounded-2xl bg-card p-5">
                            <div>
                                <h2 className="text-sm font-bold uppercase tracking-[0.04em]">Taxa da plataforma</h2>
                                <p className="text-xs text-zinc-400">A tarifa do Mercado Pago é cobrada por eles, à parte.</p>
                            </div>
                            <span className="shrink-0 text-lg font-black">{formatFee(club?.ticketFeePercent)}</span>
                        </section>
                    </>
                )}
            </main>
            <Footer />
        </div>
    );
}
