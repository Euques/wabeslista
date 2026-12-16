'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useNow } from '@/hooks/use-now';
import { Cake, Calendar, ChevronRight, Clock, Share2, ExternalLink, MapPin, Ticket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Event } from '@/types';
import { getSafeDate, cn, getEventUrl, formatDayOfWeekBRT, formatDayBRT, formatMonthBRT, formatInBRT, cardHidesVenue, eventSubtitle, eventDayStatus } from '@/lib/utils';
import { ManagedImage } from '../managed-image';
import { GuestListButtons, useEventHasOpenList } from './guest-list-buttons';
import { ExpandableFlyer } from './expandable-flyer';
import { EventSubtitle } from './event-subtitle';
import { EventPromotions, EventPromotionsLine, useClubPromotions } from './promotions';
import { promotionsForNight } from '@/lib/promotions';
import { getBirthdayPath } from '@/lib/guest-list';
import { MenuButton } from './menu-button';
import Link from 'next/link';
import { useClubEvents } from '@/hooks/use-club-events';
import { useClubSection, useSingleOpenItems } from './club-sections';
import { useToast } from '@/hooks/use-toast';
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion";
import { SectionCountBadge, SectionHeading } from '@/components/club/section-heading';
import { EventDateLine } from '@/components/club/event-date-line';

function DateBlock({ event }: { event: Event }) {
    // Atualiza a cada minuto: "HOJE" vira "AGORA" no início e sai no término sem recarregar
    const now = useNow();
    const eventDate = getSafeDate(event.date);

    if (!eventDate || !now) return (
        <div className="flex flex-col items-center justify-center w-12 sm:w-14 shrink-0">
            <div className="h-3 w-8 bg-zinc-800 rounded animate-pulse mb-1" />
            <div className="h-6 w-10 bg-zinc-800 rounded animate-pulse mb-1" />
            <div className="h-3 w-8 bg-zinc-800 rounded animate-pulse" />
        </div>
    );
    
    const dayOfWeek = formatDayOfWeekBRT(eventDate);
    const day = formatDayBRT(eventDate);
    const month = formatMonthBRT(eventDate);
    // AGORA entre o início e o término; HOJE no dia do evento (horário de Brasília)
    const status = eventDayStatus(event, now);

    return (
        <div className="flex flex-col items-center justify-center w-12 sm:w-14 shrink-0 text-center">
            <span className={cn(
                "text-[10px] font-bold uppercase tracking-[0.06em]",
                status ? "text-red-500" : "text-white"
            )}>
                {status === 'agora' ? 'AGORA' : status === 'hoje' ? 'HOJE' : dayOfWeek}
            </span>
            <span className="text-[22px] font-bold text-white leading-none my-1 tabular-nums">
                {day}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-white">
                {month}
            </span>
        </div>
    );
}

/** A festa tem promoção do cardápio na noite dela? (aí o subtítulo sai do topo do card e vai para o evento aberto) */
function useEventHasPromotions(event: Event, clubId?: string): boolean {
    const promotions = useClubPromotions(event.clubProfileId || clubId);
    return promotionsForNight(promotions, getSafeDate(event.date)).length > 0;
}

function EventDetailsContent({ event, hostname, clubSlug, clubCustomDomain, clubId, clubAddress }: { event: Event, hostname?: string, clubSlug: string, clubCustomDomain?: string, clubId?: string, clubAddress?: string }) {
    const hideVenue = cardHidesVenue(event, clubAddress);
    const [mounted, setMounted] = useState(false);
    const { toast } = useToast();
    const hasPromotions = useEventHasPromotions(event, clubId);
    const subtitle = (event.subtitle || '').trim();
    // Botão "Comemorar aniversário" (a agenda só mostra festas que ainda não terminaram)
    const birthdayHref = mounted && event.birthdaysEnabled !== false
        ? `${getBirthdayPath(clubSlug, window.location.hostname)}?evento=${encodeURIComponent(event.id)}`
        : null;

    useEffect(() => {
        setMounted(true);
    }, []);


    const handleShare = async (e: React.MouseEvent) => {
        e.stopPropagation();
        const currentHostname = hostname || (typeof window !== 'undefined' ? window.location.hostname : '');
        const eventUrl = getEventUrl({ slug: clubSlug, customDomain: clubCustomDomain }, event.id, event.title, currentHostname, event.date);
        const url = eventUrl.startsWith('http') ? eventUrl : `${window.location.origin}${eventUrl}`;
        
        const shareData = {
            title: event.title,
            text: `Confira este evento: ${event.title}`,
            url: url
        };

        try {
            if (typeof navigator !== 'undefined' && navigator.share) {
                await navigator.share(shareData);
            } else {
                throw new Error('Not supported');
            }
        } catch (error) {
            try {
                await navigator.clipboard.writeText(url);
                toast({
                    title: 'Link copiado!',
                    description: 'O link do evento foi copiado para sua área de transferência.',
                });
            } catch (clipboardError) {
                console.error('Falha ao copiar:', clipboardError);
            }
        }
    };

    return (
        <div className="space-y-6 pt-3 border-t border-zinc-800/50 mt-1">
            {event.flyerUrl && (
                <ExpandableFlyer src={event.flyerUrl} alt={event.title} />
            )}

            <div className="space-y-4">
                {/* Título da festa em destaque, logo abaixo do flyer */}
                <h3 className="text-2xl font-black uppercase tracking-tighter leading-none text-white">{event.title}</h3>
                {/* Com promoção, o subtítulo sai do topo do card e aparece aqui */}
                {hasPromotions && subtitle && (
                    <p className="-mt-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-zinc-400">{subtitle}</p>
                )}
                <div className="flex items-center gap-4">
                    <div className="p-2 bg-card rounded-xl">
                        <Calendar className="w-6 h-6 text-white" strokeWidth={1.75} />
                    </div>
                    <div>
                        <p className="text-[10px] font-bold uppercase text-zinc-400 tracking-wider">Data e Hora</p>
                        {mounted ? <EventDateLine date={event.date} endDate={event.endDate} className="text-sm" /> : <p className="text-sm font-bold text-white uppercase">...</p>}
                    </div>
                </div>

                {!hideVenue && (
                    <div className="flex items-center gap-4">
                        <div className="p-2 bg-card rounded-xl">
                            <MapPin className="w-6 h-6 text-white" strokeWidth={1.75} />
                        </div>
                        <div>
                            <p className="text-[10px] font-bold uppercase text-zinc-400 tracking-wider">Localização</p>
                            <p className="text-sm font-bold text-white uppercase">{event.venue}</p>
                        </div>
                    </div>
                )}
            </div>

            {/* Promoções do cardápio que valem na noite da festa */}
            <EventPromotions clubId={event.clubProfileId || clubId} date={event.date} />

            <div className="space-y-3">
                {event.url && (
                    <MenuButton label="Ingressos" icon={Ticket} href={event.url} external variant="solid" size="sm" onClick={(e) => e.stopPropagation()} />
                )}

                <GuestListButtons clubId={event.clubProfileId || clubId} clubSlug={clubSlug} eventId={event.id} size="compact" />

                {birthdayHref && (
                    <MenuButton label="Comemorar aniversário" icon={Cake} href={birthdayHref} variant="outline" size="sm" onClick={(e) => e.stopPropagation()} />
                )}

                <div className="grid grid-cols-2 gap-3">
                    <MenuButton
                        label="Como chegar"
                        icon={MapPin}
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.address || clubAddress || event.clubAddress || event.venue)}`}
                        external
                        variant="outline"
                        size="sm"
                        onClick={(e) => e.stopPropagation()}
                    />
                    <MenuButton label="Compartilhar" icon={Share2} onClick={handleShare} variant="outline" size="sm" />
                </div>
            </div>
        </div>
    );
}

function EventRowHeader({ event, clubAddress, clubId }: { event: Event, clubAddress?: string, clubId?: string }) {
    const hideVenue = cardHidesVenue(event, clubAddress);
    const hasOpenList = useEventHasOpenList(event.clubProfileId || clubId, event.id);
    const hasPromotions = useEventHasPromotions(event, clubId);
    // No topo do card: sem "Aniversário" (vira botão no evento aberto) e, com promoção, sem o subtítulo
    const headerEvent = { ...event, subtitle: hasPromotions ? '' : event.subtitle, birthdaysEnabled: false };
    const subtitle = eventSubtitle(headerEvent, hasOpenList);
    return (
        // min-w-0 + flex-1: texto longo corta com "..." e nunca empurra a seta de abrir
        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4 text-left">
            <div className="relative h-16 w-16 sm:h-20 sm:w-20 shrink-0 rounded-xl overflow-hidden bg-zinc-800 transition-all duration-300 ease-in-out group-data-[state=open]:w-0 group-data-[state=open]:h-0 group-data-[state=open]:opacity-0 group-data-[state=open]:mr-[-12px]">
                {event.flyerUrl ? (
                    <ManagedImage src={event.flyerUrl} alt={event.title} fill className="object-cover object-top" />
                ) : (
                    <div className="flex items-center justify-center h-full w-full bg-card">
                        <Calendar className="w-6 h-6 text-zinc-500" />
                    </div>
                )}
            </div>
            
            <DateBlock event={event} />
            <div className="h-10 w-px shrink-0 bg-zinc-700" />
            <div className="flex-1 min-w-0">
                <h3 className="font-bold text-[15px] sm:text-base text-white truncate uppercase leading-tight">
                    {event.title}
                </h3>
                {(!hideVenue || subtitle) && (
                    <div className="mt-1 flex flex-col gap-0.5">
                        {!hideVenue && (
                            <span className="text-[11px] font-semibold text-zinc-200 truncate uppercase tracking-[0.06em]">
                                {event.venue}
                            </span>
                        )}
                        {/* Subtítulo do produtor ou, se vazio, "Lista VIP · Ingressos" */}
                        {subtitle && (
                            <EventSubtitle event={headerEvent} hasOpenList={hasOpenList} filledTicket className="text-[11px] text-zinc-400 uppercase tracking-[0.06em]" />
                        )}
                    </div>
                )}
                {/* Promoções do cardápio que valem na noite da festa */}
                <EventPromotionsLine clubId={event.clubProfileId || clubId} date={event.date} className="mt-1" />
            </div>
        </div>
    );
}

/**
 * Lista simples de festas (sem o accordion da Agenda nem o filtro de dias): cada festa abre
 * com os detalhes e os botões de lista, igual à agenda. Usada no ingresso de festa encerrada.
 */
export function EventList({ events, hostname, clubSlug, clubCustomDomain, clubId, clubAddress }: { events: Event[], hostname?: string, clubSlug: string, clubCustomDomain?: string, clubId?: string, clubAddress?: string }) {
    const eventsAccordion = useSingleOpenItems('evento-');
    return (
        <Accordion {...eventsAccordion} className="space-y-3">
            {events.map((event) => (
                <AccordionItem key={event.id} value={event.id} id={`evento-${event.id}`} className="scroll-mt-4 border-none bg-card rounded-2xl overflow-hidden">
                    <AccordionTrigger className="p-3 hover:no-underline group">
                        <EventRowHeader event={event} clubAddress={clubAddress} clubId={clubId} />
                    </AccordionTrigger>
                    <AccordionContent className="px-4 pb-4 pt-0">
                        <EventDetailsContent event={event} hostname={hostname} clubSlug={clubSlug} clubCustomDomain={clubCustomDomain} clubId={clubId} clubAddress={clubAddress} />
                    </AccordionContent>
                </AccordionItem>
            ))}
        </Accordion>
    );
}

const weekDays = [
    { label: 'DOM', value: 0 },
    { label: 'SEG', value: 1 },
    { label: 'TER', value: 2 },
    { label: 'QUA', value: 3 },
    { label: 'QUI', value: 4 },
    { label: 'SEX', value: 5 },
    { label: 'SAB', value: 6 },
];

export function EventSection({ events: initialEvents, hostname, clubSlug, clubCustomDomain, clubId, clubAddress }: { events: Event[], hostname?: string, clubSlug: string, clubCustomDomain?: string, clubId?: string, clubAddress?: string }) {
    // Tempo real: começa com os eventos do servidor e passa a escutar a agenda no Firestore
    // (evento criado, editado ou apagado no admin aparece sem recarregar a página)
    const live = useClubEvents(clubId);
    const events = live.isLoading || live.error ? initialEvents : live.events;
    // Um accordion aberto por vez na página do clube (a agenda começa aberta)
    const section = useClubSection('agenda', true);
    // Um evento aberto por vez
    const eventsAccordion = useSingleOpenItems('evento-');
    const [selectedDay, setSelectedDay] = useState<number | null>(null);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const filteredEvents = useMemo(() => {
        if (selectedDay === null) return events;
        return events.filter(event => {
            const date = getSafeDate(event.date);
            return date && date.getDay() === selectedDay;
        });
    }, [events, selectedDay]);

    return (
        <Accordion ref={section.ref} {...section.accordionProps} className="w-full scroll-mt-4">
            <AccordionItem 
                value="agenda" 
                className={cn(
                    "group/section border-none transition-all duration-500 ease-in-out overflow-hidden",
                    "data-[state=closed]:bg-card data-[state=closed]:rounded-3xl data-[state=closed]:mx-0",
                    "data-[state=open]:bg-black data-[state=open]:rounded-none data-[state=open]:-mx-4 sm:data-[state=open]:mx-0"
                )}
            >
                <AccordionTrigger className="group min-h-[80px] p-4 hover:no-underline">
                    <div className="flex min-w-0 flex-1 items-center justify-between gap-3 pr-2">
                        <SectionHeading icon={Calendar} title="Agenda de eventos" hint="Próximas festas e atrações." />
                        {/* Quantidade de eventos: só com o accordion fechado */}
                        <SectionCountBadge count={events.length} />
                    </div>
                </AccordionTrigger>
                
                <AccordionContent className={cn("px-4 pb-6 space-y-8", section.contentPadClass)}>
                    <div className="flex flex-col items-center gap-4 pt-2">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            <Button 
                                onClick={() => setSelectedDay(null)}
                                variant="ghost"
                                size="icon"
                                className={cn(
                                    "rounded-full w-9 h-9",
                                    selectedDay === null ? "bg-white text-black hover:bg-zinc-200" : "bg-card text-white hover:bg-zinc-800"
                                )}
                            >
                                <Calendar className="w-4 h-4" />
                            </Button>
                            {weekDays.map(day => (
                                <Button 
                                    key={day.value}
                                    onClick={() => setSelectedDay(day.value)}
                                    variant="ghost"
                                    className={cn(
                                        "rounded-full w-9 h-9 p-0 text-[10px] font-black transition-all", 
                                        selectedDay === day.value ? "bg-white text-black hover:bg-zinc-200" : "bg-card text-white hover:bg-zinc-800"
                                    )}
                                >
                                    {day.label[0]}
                                </Button>
                            ))}
                        </div>
                        
                        <div className="flex items-center gap-2 text-[10px] font-semibold text-zinc-400 uppercase tracking-[0.08em]">
                            <Clock className="w-3 h-3" />
                            <span>{filteredEvents.length} eventos na agenda</span>
                        </div>
                    </div>

                    {filteredEvents.length === 0 ? (
                        <div className="text-center py-20 rounded-2xl bg-card">
                            <p className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.06em]">Nenhum evento agendado</p>
                        </div>
                    ) : (
                        <>
                            {/* Celular: lista em accordion (uma coluna). O layout é decidido só pelo CSS,
                                então não "pisca" duas colunas enquanto a página carrega */}
                                <Accordion {...eventsAccordion} className="space-y-3 md:hidden">
                                    {filteredEvents.map((event) => (
                                        <AccordionItem
                                            key={event.id}
                                            value={event.id}
                                            id={`evento-${event.id}`}
                                            className="scroll-mt-4 border-none bg-card rounded-2xl overflow-hidden"
                                        >
                                            <AccordionTrigger className="p-3 hover:no-underline group">
                                                <EventRowHeader event={event} clubAddress={clubAddress} clubId={clubId} />
                                            </AccordionTrigger>
                                            <AccordionContent className="px-4 pb-4 pt-0">
                                                <EventDetailsContent 
                                                    event={event} 
                                                    hostname={hostname} 
                                                    clubSlug={clubSlug}
                                                    clubCustomDomain={clubCustomDomain}
                                                    clubId={clubId}
                                                    clubAddress={clubAddress}
                                                />
                                            </AccordionContent>
                                        </AccordionItem>
                                    ))}
                                </Accordion>
                            {/* Tablet e computador: duas colunas */}
                            <div className="hidden grid-cols-2 gap-3 md:grid">
                                {filteredEvents.map((event) => {
                                    const currentHostname = hostname || (mounted ? window.location.hostname : '');
                                    const url = getEventUrl({ slug: clubSlug, customDomain: clubCustomDomain }, event.id, event.title, currentHostname, event.date);
                                    return (
                                        <Link 
                                            key={event.id} 
                                            href={url} 
                                            className="group block"
                                        >
                                            <div className="flex items-center gap-4 p-3 rounded-2xl bg-card transition-all duration-300 hover:bg-zinc-800 h-full">
                                                <EventRowHeader event={event} clubAddress={clubAddress} clubId={clubId} />
                                                <div className="h-8 w-8 rounded-full bg-white flex items-center justify-center shrink-0 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                                                    <ChevronRight className="w-4 h-4 text-black" />
                                                </div>
                                            </div>
                                        </Link>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </AccordionContent>
            </AccordionItem>
        </Accordion>
    );
}
