'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Ticket } from 'lucide-react';
import { getClubPagePath } from '@/lib/guest-list';
import { formatBRL, type PublicLot } from '@/lib/tickets';
import { cn } from '@/lib/utils';

type Info = { enabled: boolean; lots: PublicLot[] };

const STATUS: Record<PublicLot['status'], string> = { open: 'À venda', soldout: 'Esgotado', ended: 'Encerrado', waiting: 'Em breve' };

/** Ingressos na página da festa: os lotes e o botão de comprar (só quando a casa vende por aqui). */
export function TicketSales({ clubId, clubSlug, eventId, eventKey, hostname }: { clubId: string; clubSlug: string; eventId: string; eventKey: string; hostname: string }) {
    const [info, setInfo] = useState<Info | null>(null);
    useEffect(() => {
        fetch(`/api/ingressos?clubId=${encodeURIComponent(clubId)}&eventId=${encodeURIComponent(eventId)}`)
            .then(r => (r.ok ? r.json() : null)).then(setInfo).catch(() => setInfo(null));
    }, [clubId, eventId]);

    if (!info?.enabled || !info.lots.length) return null;
    const open = info.lots.find(l => l.status === 'open');
    const href = getClubPagePath(clubSlug, eventKey ? `/${eventKey}/ingressos` : `/ingressos/${eventId}`, hostname);

    return (
        <section className="space-y-4 rounded-2xl bg-card p-5">
            <h2 className="flex items-center gap-2 text-base font-black uppercase tracking-[0.04em]"><Ticket className="h-5 w-5" /> Ingressos</h2>
            <ul className="divide-y divide-white/10">
                {info.lots.map(lot => (
                    <li key={lot.id} className={cn('flex items-center justify-between gap-3 py-3', lot.status !== 'open' && 'opacity-50')}>
                        <div className="min-w-0">
                            <p className="truncate text-sm font-bold uppercase">{lot.name}</p>
                            <p className="text-xs text-zinc-400">{STATUS[lot.status]}</p>
                        </div>
                        <p className={cn('shrink-0 text-base font-black', lot.status === 'soldout' && 'line-through')}>{formatBRL(lot.price)}</p>
                    </li>
                ))}
            </ul>
            {open ? (
                <Link href={href} className="flex h-12 w-full items-center justify-center rounded-full bg-white text-xs font-black uppercase tracking-[0.06em] text-black hover:bg-zinc-200">
                    Comprar ingresso
                </Link>
            ) : (
                <p className="text-center text-sm font-bold uppercase text-zinc-400">Ingressos esgotados</p>
            )}
            <p className="text-center text-[11px] text-zinc-500">Pix ou cartão · o ingresso com QR code fica na sua conta</p>
        </section>
    );
}
