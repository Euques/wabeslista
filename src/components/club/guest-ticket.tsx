'use client';

import { QRCodeSVG } from 'qrcode.react';
import { Calendar, Check, CheckCircle2, Share2, MapPin } from 'lucide-react';
import type { Event, Guest, GuestList, NightclubProfile } from '@/types';
import { Button } from '@/components/ui/button';
import { ManagedImage } from '@/components/managed-image';
import { formatInBRT, getClubUrl, getSafeDate } from '@/lib/utils';
import { Header } from '@/components/header';
import { BackToClubCard } from '@/components/club/back-to-club-card';
import { ClubFooter } from '@/components/club/club-footer';

interface GuestTicketProps {
    club: NightclubProfile;
    event: Event;
    list: GuestList;
    guest: Guest;
    /** Conteúdo do QR code (veja buildGuestQrValue). */
    qrValue: string;
    onShare: () => void;
    /** Domínio atual, para montar o link de volta ao clube. */
    hostname: string;
}

/** "Ingresso" do convidado: flyer do evento + QR code + nome. */
export function GuestTicket({ club, event, list, guest, qrValue, onShare, hostname }: GuestTicketProps) {
    const eventDate = getSafeDate(event.date);
    const checkedAt = getSafeDate(guest.checkedInAt as any);

    const flyer = event.flyerUrl || club.coverPhotoUrl || '';

    return (
        <div className="relative flex flex-col min-h-screen bg-black text-white overflow-hidden">
            {/* Fundo: o próprio flyer, desfocado e escurecido */}
            {flyer && (
                <div className="fixed inset-0 -z-0 pointer-events-none" aria-hidden>
                    <ManagedImage src={flyer} alt="" fill className="object-cover scale-125 blur-3xl opacity-50" />
                    <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/70 to-black" />
                </div>
            )}

            <div className="relative z-10">
                <Header
                    title={club.name.toUpperCase()}
                    backUrl={getClubUrl({ slug: club.slug, customDomain: club.customDomain }, hostname)}
                    clubSlug={club.slug}
                    clubCustomDomain={club.customDomain}
                />
            </div>

            <main className="relative z-10 flex-1 flex justify-center px-4 pt-2 pb-10">
                <div className="w-full max-w-sm space-y-5">
                    <BackToClubCard club={club} hostname={hostname} />
                    {/* Ingresso: flyer em cima, QR embaixo */}
                    <div className="rounded-[2rem] overflow-hidden bg-card text-white shadow-2xl shadow-black/60">
                        {flyer && (
                            <div className="relative aspect-square w-full bg-card">
                                <ManagedImage src={flyer} alt={event.title} fill className="object-cover" />
                                <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-card via-card/70 to-transparent" />
                                <div className="absolute inset-x-0 bottom-0 p-5 text-left text-white">
                                    <span className="inline-block rounded-full bg-white px-3 py-1 text-[9px] font-black uppercase tracking-[0.06em] text-black">
                                        {list.title}
                                    </span>
                                    <h1 className="mt-2 text-2xl font-black uppercase tracking-tighter leading-none">{event.title}</h1>
                                </div>
                            </div>
                        )}

                        {/* Linha picotada */}
                        <div className="relative h-6 bg-card">
                            <div className="absolute -left-3 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full bg-black" />
                            <div className="absolute -right-3 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full bg-black" />
                            <div className="absolute left-5 right-5 top-1/2 border-t-2 border-dashed border-zinc-700" />
                        </div>

                        <div className="px-6 pb-6 pt-1 flex flex-col items-center gap-4 text-center">
                            {!flyer && (
                                <div>
                                    <p className="text-[9px] font-black uppercase tracking-[0.06em] text-zinc-500">{list.title}</p>
                                    <h1 className="text-xl font-black uppercase tracking-tighter">{event.title}</h1>
                                </div>
                            )}
                            <div className="relative">
                                {/* QR sempre em fundo branco: é o que a câmera da portaria lê melhor */}
                                <div className={`rounded-2xl bg-white p-3 ${guest.checkedIn ? 'opacity-15' : ''}`}>
                                    <QRCodeSVG
                                        value={qrValue}
                                        size={200}
                                        level="M"
                                    />
                                </div>
                                {/* Depois da entrada: selo de check-in por cima do QR */}
                                {guest.checkedIn && (
                                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 animate-in zoom-in-50 duration-300">
                                        <div className="h-24 w-24 rounded-full bg-green-500 flex items-center justify-center shadow-xl shadow-green-500/40 ring-8 ring-green-500/20">
                                            <Check className="h-14 w-14 text-white" strokeWidth={4} />
                                        </div>
                                        <span className="rounded-full bg-green-600 px-4 py-1 text-[11px] font-black uppercase tracking-[0.06em] text-white">
                                            Check-in feito
                                        </span>
                                    </div>
                                )}
                            </div>
                            <p className="text-xl font-black uppercase tracking-tight leading-tight">{guest.name}</p>
                            <div className="w-full grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-left">
                                <div>
                                    <p className="text-[9px] font-black uppercase tracking-[0.06em] text-zinc-400 flex items-center gap-1">
                                        <Calendar className="w-3 h-3" /> Data
                                    </p>
                                    <p className="text-xs font-black uppercase">
                                        {eventDate ? formatInBRT(eventDate, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[9px] font-black uppercase tracking-[0.06em] text-zinc-400 flex items-center gap-1">
                                        <MapPin className="w-3 h-3" /> Local
                                    </p>
                                    <p className="text-xs font-black uppercase truncate">{event.venue || club.name}</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {guest.checkedIn ? (
                        <p className="flex items-center justify-center gap-2 text-green-400 text-sm font-bold uppercase tracking-[0.06em]">
                            <CheckCircle2 className="w-4 h-4" />
                            Entrada registrada{checkedAt ? ` às ${formatInBRT(checkedAt, { hour: '2-digit', minute: '2-digit' })}` : ''}
                        </p>
                    ) : (
                        <p className="text-center text-zinc-300 text-sm">Apresente este QR code na portaria.</p>
                    )}

                    <Button onClick={onShare} className="w-full h-12 rounded-full bg-card text-white hover:bg-zinc-800 text-xs font-black uppercase tracking-[0.06em]">
                        <Share2 className="mr-2 h-4 w-4" /> Compartilhar este QR
                    </Button>
                </div>
            </main>

            {/* Rodapé padrão: endereço e "Como chegar" */}
            <div className="relative z-10">
                <ClubFooter club={club} />
            </div>
        </div>
    );
}
