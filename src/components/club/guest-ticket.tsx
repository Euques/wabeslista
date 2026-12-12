'use client';

import { QRCodeSVG } from 'qrcode.react';
import { Cake, Calendar, CalendarX2, UserPlus, Check, CheckCircle2, Crown, Gift, Info, Send, Share2, MapPin } from 'lucide-react';
import type { Event, Guest, GuestList, NightclubProfile } from '@/types';
import { Button } from '@/components/ui/button';
import { ManagedImage } from '@/components/managed-image';
import { formatInBRT, getClubUrl, getSafeDate, isEventOver, listDisplayTitle } from '@/lib/utils';
import { useNow } from '@/hooks/use-now';
import { EventList } from '@/components/club/event-section';
import { useUser } from '@/firebase';
import { getClubPagePath } from '@/lib/guest-list';
import { useClubEvents } from '@/hooks/use-club-events';
import { Header } from '@/components/header';
import { BackToClubCard } from '@/components/club/back-to-club-card';
import { ClubFooter } from '@/components/club/club-footer';
import { EventDateLine } from '@/components/club/event-date-line';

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
    /** Foto da conta de quem está vendo, quando o ingresso é dele (nomes antigos, sem a foto gravada) */
    ownerPhoto?: string;
    /** Apelido de quem está vendo, num amigo que ela colocou antes de o "adicionado por" ser gravado */
    ownerAddedBy?: string;
    /** Promoter que trouxe o convidado (cartão público): nome e foto */
    promoter?: { name: string; photo?: string } | null;
    /** Botão de baixo: amigo (enviar o ingresso), próprio (compartilhar), visitante (saber mais da festa); null = carregando */
    shareMode?: 'friend' | 'own' | 'visitor' | null;
    guestFirstName?: string;
    eventUrl?: string;
}

/** "Ingresso" do convidado: flyer do evento + QR code + nome. */
export function GuestTicket({ club, event, list, guest, qrValue, onShare, hostname, ownerPhoto, ownerAddedBy, promoter, shareMode = 'own', guestFirstName, eventUrl }: GuestTicketProps) {
    // Quem colocou o nome: o cliente logado que adicionou o amigo ou, senão, o promoter do link
    const addedBy = guest.addedByName || ownerAddedBy || promoter?.name;
    const eventDate = getSafeDate(event.date);
    // Festa que já terminou: o ingresso vira lembrança e o link mostra as próximas festas da casa
    const now = useNow();
    const ended = !!now && isEventOver(event, now);
    const upcoming = useClubEvents(ended ? club.id : null);
    const { user, isUserLoading } = useUser();
    const checkedAt = getSafeDate(guest.checkedInAt as any);

    const flyer = event.flyerUrl || club.coverPhotoUrl || '';
    // Nome da lista no ingresso: aniversário vira "Bday Nome"; as demais usam o título da lista
    const listLabel = listDisplayTitle(list);
    // Condição: regra do aniversariante (lista de aniversário) ou regra da própria lista
    const condition = ((list.type === 'birthday' ? event.birthdayRules : list.rules) || '').trim();

    // Ao lado do título: foto do aniversariante (lista de aniversário) ou coroa (demais listas),
    // na altura do bloco título + nome da lista
    // Foto de quem tem conta: a do próprio cliente ou, num amigo que ele colocou, a de quem adicionou
    const birthdayPhoto = guest.photo || guest.addedByPhoto || ownerPhoto || promoter?.photo || (list.type === 'birthday' ? list.birthday?.photo : (list.photo || undefined));
    const listMark = (
        <div className={`flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full ${birthdayPhoto ? 'bg-zinc-800 ring-2 ring-white/30' : 'bg-white text-black ring-2 ring-white'}`}>
            {birthdayPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={birthdayPhoto} alt={list.birthday?.name || ''} className="h-full w-full object-cover" />
            ) : list.type === 'birthday' ? (
                <Cake className="h-6 w-6" strokeWidth={1.75} />
            ) : (
                <Crown className="h-6 w-6" strokeWidth={1.75} />
            )}
        </div>
    );

    return (
        <div className="relative flex flex-col min-h-screen bg-black text-white overflow-hidden">
            <div className="relative z-10">
                <Header
                    title={club.name.toUpperCase()}
                    titleImage={club.headerLogoUrl}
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
                            <div className={`relative w-full bg-card ${ended ? 'aspect-[2/1]' : 'aspect-square'}`}>
                                <ManagedImage src={flyer} alt={event.title} fill className="object-cover object-top" />
                                <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-card via-card/70 to-transparent" />
                                <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 p-5 text-left text-white">
                                    {listMark}
                                    <div className="min-w-0">
                                        <p className="mb-1.5 truncate text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-300">{listLabel}</p>
                                        <h1 className="truncate text-2xl font-black uppercase tracking-tighter leading-none">{event.title}</h1>
                                    </div>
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
                                <div className="flex w-full items-center gap-3 text-left">
                                    {listMark}
                                    <div className="min-w-0">
                                        <p className="mb-1.5 truncate text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-400">{listLabel}</p>
                                        <h1 className="truncate text-xl font-black uppercase tracking-tighter leading-none">{event.title}</h1>
                                    </div>
                                </div>
                            )}
                            {/* Condição da lista (regra do aniversariante ou da lista), logo abaixo do pontilhado */}
                            {condition && !ended && (
                                <p className="flex items-start justify-center gap-2 text-xs uppercase leading-relaxed tracking-[0.06em] text-zinc-300">
                                    <Gift className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" strokeWidth={1.75} />
                                    <span className="whitespace-pre-wrap">{condition}</span>
                                </p>
                            )}
                            {ended ? (
                                // Festa encerrada: no lugar do QR, o aviso (e a agenda logo abaixo do ingresso)
                                <div className="w-full space-y-1 rounded-3xl bg-zinc-800/60 p-5 text-center">
                                    <CalendarX2 className="mx-auto mb-2 h-8 w-8 text-zinc-400" strokeWidth={1.75} />
                                    <p className="text-sm font-black uppercase tracking-[0.06em]">Essa festa já terminou</p>
                                    <p className="text-xs text-zinc-400">
                                        {guest.checkedIn
                                            ? 'Valeu por ter vindo! '
                                            : ''}
                                        {upcoming.isLoading
                                            ? 'Buscando as próximas festas...'
                                            : upcoming.events.length
                                                ? `Veja as próximas festas do ${club.name} e coloque seu nome na lista.`
                                                : `O ${club.name} ainda não divulgou as próximas festas. Fique de olho no perfil da casa.`}
                                    </p>
                                </div>
                            ) : (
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
                            )}
                            <div className="space-y-1">
                                <p className="text-xl font-black uppercase tracking-tight leading-tight">{guest.name}</p>
                                {addedBy && (
                                    <p className="text-[11px] uppercase tracking-[0.06em] text-zinc-400">Adicionado por {addedBy}</p>
                                )}
                            </div>
                            <div className="w-full grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-left">
                                <div>
                                    <p className="text-[9px] font-black uppercase tracking-[0.06em] text-zinc-400 flex items-center gap-1">
                                        <Calendar className="w-3 h-3" /> Data
                                    </p>
                                    {eventDate
                                        ? <EventDateLine date={eventDate} className="text-xs tracking-normal" />
                                        : <p className="text-xs font-black uppercase">-</p>}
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

                    {/* Festa encerrada: as próximas festas da casa (o link antigo continua útil) */}
                    {ended && upcoming.events.length > 0 && (
                        <section className="space-y-3 pt-2">
                            <h2 className="px-1 text-lg font-black uppercase leading-none tracking-[0.04em]">Próximos eventos</h2>
                            <EventList
                                events={upcoming.events.slice(0, 3)}
                                hostname={hostname}
                                clubSlug={club.slug}
                                clubId={club.id}
                                clubCustomDomain={club.customDomain}
                                clubAddress={club.address || ''}
                            />
                        </section>
                    )}
                    {/* Sem conta: convite para se cadastrar (lista com um toque e ingressos guardados) */}
                    {ended && !isUserLoading && !user && (
                        <div className="space-y-4 rounded-3xl bg-card p-5 text-center">
                            <UserPlus className="mx-auto h-8 w-8 text-zinc-400" strokeWidth={1.75} />
                            <div className="space-y-1">
                                <p className="text-sm font-black uppercase tracking-[0.06em]">Crie sua conta</p>
                                <p className="text-xs text-zinc-400">Coloque seu nome nas próximas listas com um toque e guarde todos os seus ingressos num lugar só.</p>
                            </div>
                            <a
                                href={getClubPagePath(club.slug, '/conta', hostname)}
                                className="flex h-12 w-full items-center justify-center rounded-full bg-white text-xs font-black uppercase tracking-[0.06em] text-black hover:bg-zinc-200"
                            >
                                Criar minha conta
                            </a>
                        </div>
                    )}
                    {ended ? null : guest.checkedIn ? (
                        <p className="flex items-center justify-center gap-2 text-green-400 text-sm font-bold uppercase tracking-[0.06em]">
                            <CheckCircle2 className="w-4 h-4" />
                            Entrada registrada{checkedAt ? ` às ${formatInBRT(checkedAt, { hour: '2-digit', minute: '2-digit' })}` : ''}
                        </p>
                    ) : (
                        <p className="text-center text-zinc-300 text-sm">Apresente este QR code na portaria.</p>
                    )}

                    {ended ? null : shareMode === 'visitor' && eventUrl ? (
                        <a href={eventUrl} className="flex w-full h-12 items-center justify-center rounded-full bg-card text-white hover:bg-zinc-800 text-xs font-black uppercase tracking-[0.06em]">
                            <Info className="mr-2 h-4 w-4" /> Saiba mais sobre essa festa
                        </a>
                    ) : shareMode ? (
                        <Button onClick={onShare} className="w-full h-12 rounded-full bg-card text-white hover:bg-zinc-800 text-xs font-black uppercase tracking-[0.06em]">
                            {shareMode === 'friend' && guestFirstName
                                ? <><Send className="mr-2 h-4 w-4" /> Enviar ingresso para {guestFirstName}</>
                                : <><Share2 className="mr-2 h-4 w-4" /> Compartilhar este QR</>}
                        </Button>
                    ) : (
                        <div className="h-12" />
                    )}
                </div>
            </main>

            {/* Rodapé padrão: endereço e "Como chegar" */}
            <div className="relative z-10">
                <ClubFooter club={club} />
            </div>
        </div>
    );
}
