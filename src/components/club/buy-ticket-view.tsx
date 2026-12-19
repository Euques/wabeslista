'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { doc, getDoc } from 'firebase/firestore';
import { QRCodeSVG } from 'qrcode.react';
import { CheckCircle2, Copy, CreditCard, Loader2, Minus, Plus, QrCode, Ticket } from 'lucide-react';
import { useFirestore, useUser } from '@/firebase';
import { useClubBySlug } from '@/hooks/use-club-by-slug';
import { Header } from '@/components/header';
import { ClubFooter } from '@/components/club/club-footer';
import { AccountAuthBox } from '@/components/account-auth-box';
import { EventDateLine } from '@/components/club/event-date-line';
import { useToast } from '@/hooks/use-toast';
import { getClubPagePath, getGuestListPath } from '@/lib/guest-list';
import { cn, getEventUrl } from '@/lib/utils';
import { ensureAccountRole } from '@/lib/roles';
import { formatBRL, formatCpf, isValidCpf, onlyDigits, type OrderView, type PublicLot } from '@/lib/tickets';
import type { Event } from '@/types';
import { notifyServer } from '@/lib/notify-client';

type Info = { enabled: boolean; reason?: string; lots: PublicLot[]; publicKey?: string; maxPerOrder: number };

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global { interface Window { MercadoPago?: any } }

const inputClass = 'h-12 w-full rounded-xl border border-white/10 bg-zinc-900 px-4 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-white/40';

const ERRORS: Record<string, string> = {
    name: 'Digite seu nome completo.',
    cpf: 'CPF inválido.',
    quantity: 'Quantidade inválida.',
    'sold-out': 'Não sobraram ingressos suficientes neste lote.',
    'lot-closed': 'Este lote acabou de fechar. Atualize a página.',
    off: 'A venda desta festa foi encerrada.',
    closed: 'A venda desta festa foi encerrada.',
    'not-connected': 'A casa ainda não está recebendo pagamentos.',
    payment: 'O Mercado Pago não aceitou o pagamento. Tente de novo.',
    auth: 'Entre na sua conta de novo.',
};

/** Carrega o SDK do Mercado Pago uma vez (formulário do cartão). */
function loadMercadoPago(): Promise<any> {
    if (window.MercadoPago) return Promise.resolve(window.MercadoPago);
    return new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://sdk.mercadopago.com/js/v2';
        s.onload = () => resolve(window.MercadoPago);
        s.onerror = reject;
        document.head.appendChild(s);
    });
}

/** Compra do ingresso, no site da casa: Pix (QR aqui mesmo) ou cartão (formulário do Mercado Pago na página). */
export function BuyTicketView({ slug, eventId }: { slug: string; eventId: string }) {
    const firestore = useFirestore();
    const { user, isUserLoading } = useUser();
    const { toast } = useToast();
    const { club, isLoading: clubLoading } = useClubBySlug(slug);
    // undefined = carregando; null = não existe
    const [event, setEvent] = useState<Event | null | undefined>(undefined);
    const [info, setInfo] = useState<Info | null>(null);
    const [hostname, setHostname] = useState('');

    const [quantity, setQuantity] = useState(1);
    const [name, setName] = useState('');
    const [cpf, setCpf] = useState('');
    const [method, setMethod] = useState<'pix' | 'card'>('pix');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [order, setOrder] = useState<OrderView | null>(null);

    useEffect(() => { setHostname(window.location.hostname); }, []);

    const loadInfo = useCallback(async (clubId: string) => {
        const r = await fetch(`/api/ingressos?clubId=${encodeURIComponent(clubId)}&eventId=${encodeURIComponent(eventId)}`);
        setInfo(r.ok ? await r.json() : { enabled: false, lots: [], maxPerOrder: 0 });
    }, [eventId]);

    useEffect(() => {
        if (!firestore || !club) return;
        getDoc(doc(firestore, 'nightclubProfiles', club.id, 'agenda', eventId)).then(s => setEvent(s.exists() ? ({ ...(s.data() as Event), id: s.id }) : null));
        loadInfo(club.id).catch(() => setInfo({ enabled: false, lots: [], maxPerOrder: 0 }));
    }, [firestore, club, eventId, loadInfo]);

    // Nome do comprador: o da conta
    useEffect(() => {
        if (!user || !firestore || name) return;
        getDoc(doc(firestore, 'accounts', user.uid)).then(s => {
            const n = String(s.data()?.name || user.displayName || '');
            setName(prev => prev || n);
        }).catch(() => setName(prev => prev || user.displayName || ''));
    }, [user, firestore, name]);

    // Pix gerado antes (a pessoa saiu da página para pagar no banco): volta para o mesmo pedido
    const storageKey = `ingresso:${eventId}`;
    useEffect(() => {
        if (!user) return;
        const saved = sessionStorage.getItem(storageKey);
        if (saved) fetchOrder(saved).then(o => { if (o && o.status === 'pending') setOrder(o); else sessionStorage.removeItem(storageKey); });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user, storageKey]);

    const fetchOrder = async (id: string): Promise<OrderView | null> => {
        if (!user) return null;
        const r = await fetch(`/api/ingressos/pedido?id=${id}`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
        return r.ok ? r.json() : null;
    };

    // Pix: confere o pagamento a cada poucos segundos
    useEffect(() => {
        if (!order || order.status !== 'pending' || order.method !== 'pix') return;
        const t = setInterval(async () => {
            const o = await fetchOrder(order.id).catch(() => null);
            if (o && o.status !== 'pending') {
                setOrder(o);
                sessionStorage.removeItem(storageKey);
                if (club) loadInfo(club.id).catch(() => {});
            }
        }, 4000);
        return () => clearInterval(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [order?.id, order?.status]);

    const lot = info?.lots.find(l => l.status === 'open');
    const max = Math.max(1, Math.min(info?.maxPerOrder || 1, lot?.available || 1));
    const amount = lot ? Math.round(lot.price * quantity * 100) / 100 : 0;
    useEffect(() => { if (quantity > max) setQuantity(max); }, [max, quantity]);

    const checkBuyer = () => {
        if (name.trim().split(/\s+/).length < 2) { setError(ERRORS.name); return false; }
        if (!isValidCpf(cpf)) { setError(ERRORS.cpf); return false; }
        setError('');
        return true;
    };

    const placeOrder = async (card?: unknown): Promise<OrderView | null> => {
        if (!user || !club || !lot) return null;
        const r = await fetch('/api/ingressos/pedido', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
            body: JSON.stringify({ clubId: club.id, eventId, lotId: lot.id, quantity, name: name.trim(), cpf: onlyDigits(cpf), method: card ? 'card' : 'pix', card }),
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) {
            setError(ERRORS[data.error] || 'Não deu certo. Tente de novo.');
            loadInfo(club.id).catch(() => {});
            return null;
        }
        return data as OrderView;
    };

    const payPix = async () => {
        if (!checkBuyer()) return;
        setBusy(true);
        try {
            const o = await placeOrder();
            if (o) {
                setOrder(o);
                if (o.status === 'pending') sessionStorage.setItem(storageKey, o.id);
            }
        } finally { setBusy(false); }
    };

    // Cartão: formulário do Mercado Pago dentro da página (o número do cartão vai direto para ele)
    const cardBox = useRef<HTMLDivElement>(null);
    const buyerRef = useRef({ checkBuyer, placeOrder });
    buyerRef.current = { checkBuyer, placeOrder };
    const [cardReady, setCardReady] = useState(false);
    useEffect(() => {
        if (method !== 'card' || !info?.publicKey || !amount || !user?.email || order) return;
        let controller: any = null;
        let cancelled = false;
        setCardReady(false);
        loadMercadoPago().then(async MP => {
            if (cancelled || !cardBox.current) return;
            const mp = new MP(info.publicKey, { locale: 'pt-BR' });
            controller = await mp.bricks().create('cardPayment', 'ingresso-cartao', {
                initialization: { amount, payer: { email: user.email } },
                customization: {
                    visual: { style: { theme: 'dark' }, hidePaymentButton: false },
                    paymentMethods: { maxInstallments: 12 },
                },
                callbacks: {
                    onReady: () => setCardReady(true),
                    onError: (e: unknown) => console.error('Cartão:', e),
                    onSubmit: async (formData: any) => {
                        if (!buyerRef.current.checkBuyer()) throw new Error('dados');
                        setBusy(true);
                        try {
                            const o = await buyerRef.current.placeOrder({
                                token: formData.token, payment_method_id: formData.payment_method_id,
                                issuer_id: formData.issuer_id, installments: formData.installments,
                            });
                            if (!o) throw new Error('pedido');
                            setOrder(o);
                            if (o.status === 'pending') sessionStorage.setItem(storageKey, o.id);
                        } finally { setBusy(false); }
                    },
                },
            });
            if (cancelled) controller?.unmount?.();
        }).catch(() => setError('Não deu para abrir o pagamento com cartão. Use o Pix.'));
        return () => { cancelled = true; controller?.unmount?.(); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [method, info?.publicKey, amount, user?.email, order?.id]);

    const copyPix = async () => {
        if (!order?.pix) return;
        await navigator.clipboard.writeText(order.pix.code).catch(() => {});
        toast({ title: 'Código Pix copiado!', description: 'Cole no app do seu banco, em Pix copia e cola.' });
    };

    const eventPath = club && event ? getEventUrl(club, eventId, event.title, hostname, event.date) : club ? getClubPagePath(club.slug, '', hostname) : '/';
    const loading = clubLoading || isUserLoading || (!!club && (!info || event === undefined));

    return (
        <div className="flex min-h-screen flex-col bg-black text-white">
            {club && <Header title={club.name.toUpperCase()} titleImage={club.headerLogoUrl} backUrl={eventPath} clubSlug={club.slug} clubCustomDomain={club.customDomain} />}
            <main className="container mx-auto flex-1 max-w-md space-y-6 p-4 pb-12">
                {loading ? (
                    <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin" /></div>
                ) : !club || !event ? (
                    <p className="py-24 text-center text-zinc-400">Festa não encontrada.</p>
                ) : (
                    <>
                        <div className="space-y-1">
                            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-zinc-400"><Ticket className="h-4 w-4" /> Ingresso</p>
                            <h1 className="text-2xl font-black uppercase leading-none tracking-tighter">{event.title}</h1>
                            <EventDateLine date={event.date} endDate={event.endDate} className="text-sm text-zinc-300" />
                        </div>

                        {order?.status === 'approved' ? (
                            <div className="space-y-4 rounded-2xl bg-card p-5 text-center">
                                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
                                <h2 className="text-xl font-black uppercase">Ingresso confirmado!</h2>
                                <p className="text-sm text-zinc-300">Mostre o QR code na entrada. Ele também fica em &quot;Minhas listas&quot;, no menu.</p>
                                <div className="space-y-2">
                                    {(order.tickets || []).map(t => (
                                        <Link key={t.guestId} href={`${getGuestListPath(club.slug, eventId, t.listId, hostname)}/qr/${t.guestId}`}
                                            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-4 text-xs font-black uppercase tracking-[0.06em] text-black">
                                            <QrCode className="h-4 w-4" /> <span className="truncate">{(order.tickets || []).length > 1 ? t.name : 'Ver meu ingresso'}</span>
                                        </Link>
                                    ))}
                                </div>
                                <p className="text-xs text-zinc-500">{order.quantity} × {order.lotName} · {formatBRL(order.amount)}</p>
                            </div>
                        ) : order?.status === 'pending' && order.pix ? (
                            <PixBox order={order} onCopy={copyPix} onCancel={() => { sessionStorage.removeItem(storageKey); setOrder(null); }} />
                        ) : !info?.enabled ? (
                            <div className="space-y-4 rounded-2xl bg-card p-5 text-center">
                                <p className="text-sm text-zinc-300">{info?.reason === 'closed' ? 'A venda desta festa foi encerrada.' : 'Esta festa não está vendendo ingressos por aqui.'}</p>
                                <Link href={eventPath} className="text-sm font-bold underline">Voltar para a festa</Link>
                            </div>
                        ) : !lot ? (
                            <div className="space-y-4 rounded-2xl bg-card p-5 text-center">
                                <p className="text-lg font-black uppercase">Ingressos esgotados</p>
                                <Link href={eventPath} className="text-sm font-bold underline">Voltar para a festa</Link>
                            </div>
                        ) : !user ? (
                            <div className="space-y-4">
                                <p className="text-sm text-zinc-300">Entre na sua conta para comprar. O ingresso fica guardado nela.</p>
                                <AccountAuthBox initialMode="login"
                                    onSignedIn={async (u, i) => {
                                        if (!firestore) return;
                                        await ensureAccountRole(firestore, u.uid, 'client', { email: u.email, name: i.name || u.displayName || undefined });
                                        if (i.isNew) notifyServer({ type: 'cadastro', clubId: club.id });
                                        if (i.name) setName(i.name);
                                    }} />
                            </div>
                        ) : (
                            <div className="space-y-5">
                                {(order?.status === 'rejected' || order?.status === 'expired' || order?.status === 'failed') && (
                                    <p className="rounded-xl bg-red-950/60 p-3 text-sm text-red-200">
                                        {order.status === 'expired' ? 'O Pix venceu. Gere outro para comprar.' : order.message || 'O pagamento não foi aprovado.'}
                                    </p>
                                )}
                                <div className="flex items-center justify-between gap-4 rounded-2xl bg-card p-4">
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-bold uppercase">{lot.name}</p>
                                        <p className="text-sm text-zinc-400">{formatBRL(lot.price)} cada</p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <button type="button" aria-label="Menos um" disabled={quantity <= 1 || !!busy} onClick={() => setQuantity(q => q - 1)}
                                            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 disabled:opacity-30"><Minus className="h-4 w-4" /></button>
                                        <span className="w-6 text-center text-lg font-black">{quantity}</span>
                                        <button type="button" aria-label="Mais um" disabled={quantity >= max || !!busy} onClick={() => setQuantity(q => q + 1)}
                                            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 disabled:opacity-30"><Plus className="h-4 w-4" /></button>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <input className={inputClass} value={name} onChange={e => setName(e.target.value)} placeholder="Nome completo" maxLength={60} autoComplete="name" />
                                    <input className={inputClass} value={formatCpf(cpf)} onChange={e => setCpf(onlyDigits(e.target.value).slice(0, 11))} placeholder="CPF" inputMode="numeric" />
                                    <p className="text-xs text-zinc-500">O nome vai no ingresso. O CPF é pedido pelo Mercado Pago para o pagamento.</p>
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                    {([['pix', 'Pix', QrCode], ['card', 'Cartão', CreditCard]] as const).map(([id, label, Icon]) => (
                                        <button key={id} type="button" onClick={() => { setMethod(id); setError(''); }}
                                            className={cn('flex h-12 items-center justify-center gap-2 rounded-full border text-xs font-black uppercase tracking-[0.06em]',
                                                method === id ? 'border-white bg-white text-black' : 'border-white/15 text-white')}>
                                            <Icon className="h-4 w-4" /> {label}
                                        </button>
                                    ))}
                                </div>

                                {error && <p className="rounded-xl bg-red-950/60 p-3 text-sm text-red-200">{error}</p>}

                                <div className="flex items-center justify-between px-1">
                                    <span className="text-sm text-zinc-400">Total</span>
                                    <span className="text-2xl font-black">{formatBRL(amount)}</span>
                                </div>

                                {method === 'pix' ? (
                                    <button type="button" onClick={payPix} disabled={busy}
                                        className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-black uppercase tracking-[0.06em] text-black disabled:opacity-60">
                                        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Pagar com Pix
                                    </button>
                                ) : (
                                    <div>
                                        {!cardReady && <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin" /></div>}
                                        <div id="ingresso-cartao" ref={cardBox} />
                                    </div>
                                )}
                                <p className="text-center text-[11px] text-zinc-500">Pagamento processado pelo Mercado Pago. Não guardamos os dados do seu cartão.</p>
                            </div>
                        )}
                    </>
                )}
            </main>
            {club && <ClubFooter club={club} />}
        </div>
    );
}

function PixBox({ order, onCopy, onCancel }: { order: OrderView; onCopy: () => void; onCancel: () => void }) {
    const [left, setLeft] = useState(0);
    useEffect(() => {
        const tick = () => setLeft(Math.max(0, Math.floor(((order.pix?.expiresAt || 0) - Date.now()) / 1000)));
        tick();
        const t = setInterval(tick, 1000);
        return () => clearInterval(t);
    }, [order.pix?.expiresAt]);
    const mm = String(Math.floor(left / 60)).padStart(2, '0');
    const ss = String(left % 60).padStart(2, '0');
    return (
        <div className="space-y-4 rounded-2xl bg-card p-5 text-center">
            <p className="text-sm text-zinc-300">Pague com o app do seu banco. A confirmação aparece aqui sozinha.</p>
            <div className="mx-auto w-fit rounded-2xl bg-white p-3"><QRCodeSVG value={order.pix!.code} size={200} /></div>
            <button type="button" onClick={onCopy}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-black uppercase tracking-[0.06em] text-black">
                <Copy className="h-4 w-4" /> Copiar código Pix
            </button>
            <p className="flex items-center justify-center gap-2 text-sm text-zinc-400"><Loader2 className="h-4 w-4 animate-spin" /> Esperando o pagamento · {mm}:{ss}</p>
            <p className="text-xs text-zinc-500">{order.quantity} × {order.lotName} · {formatBRL(order.amount)}. Os ingressos ficam reservados até o Pix vencer.</p>
            <button type="button" onClick={onCancel} className="text-xs font-bold text-zinc-400 underline">Mudar o pedido</button>
        </div>
    );
}
