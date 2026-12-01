'use client';

import { useEffect, useState } from 'react';
import {
    CalendarDays, Cake, Home, Lock, PartyPopper, MapPin, Menu, MessageCircle, X,
} from 'lucide-react';
import { Sheet, SheetContent, SheetTitle, SheetTrigger, SheetClose } from '@/components/ui/sheet';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useClubBySlug } from '@/hooks/use-club-by-slug';
import { useUser } from '@/firebase';
import { getBirthdayPath, getClubPagePath } from '@/lib/guest-list';
import { DashedDivider, MenuButton, SectionTitle } from '@/components/club/menu-button';

/** Menu do clube (ícone ☰ no cabeçalho): ações do cliente, portaria da hostess e área do administrador. */
export function ClubMenu({ clubSlug }: { clubSlug: string }) {
    const [open, setOpen] = useState(false);
    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);

    // Os dados do clube só são buscados quando o menu é aberto
    const { club } = useClubBySlug(open ? clubSlug : undefined);
    const { user } = useUser();
    const isOwner = !!user && !!club && user.uid === club.id;

    const mapsUrl = club
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(club.address || `${club.name} ${club.location ?? ''}`)}`
        : undefined;
    const whatsappDigits = club?.whatsapp?.replace(/\D/g, '');
    const whatsappUrl = whatsappDigits
        ? `https://wa.me/${whatsappDigits.startsWith('55') ? whatsappDigits : `55${whatsappDigits}`}`
        : undefined;

    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
                <button
                    type="button"
                    aria-label="Abrir menu"
                    className="flex h-11 w-11 items-center justify-center rounded-full text-white transition hover:bg-white/10 active:scale-95"
                >
                    <Menu className="h-6 w-6" strokeWidth={1.75} />
                </button>
            </SheetTrigger>

            <SheetContent
                side="right"
                // Sem foco automático: senão o painel abre já rolado até o item focado
                onOpenAutoFocus={(e) => e.preventDefault()}
                className="w-full max-w-none sm:max-w-md border-l border-white/10 bg-black p-0 text-white [&>button:last-child]:hidden"
            >
                <div className="flex h-full flex-col overflow-y-auto">
                    {/* Topo */}
                    <div className="sticky top-0 z-10 bg-black px-6 pt-6">
                        <div className="flex items-center justify-between pb-5">
                            <SheetTitle className="text-2xl font-black uppercase tracking-tight text-white">Menu</SheetTitle>
                            <SheetClose asChild>
                                <button
                                    type="button"
                                    aria-label="Fechar menu"
                                    className="flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-white/10 active:scale-95"
                                >
                                    <X className="h-6 w-6" strokeWidth={1.75} />
                                </button>
                            </SheetClose>
                        </div>
                        <DashedDivider />
                    </div>

                    <nav className="flex-1 space-y-7 px-6 py-7">
                        {/* Cliente */}
                        <section className="space-y-3">
                            <SectionTitle>Área do cliente</SectionTitle>
                            <MenuButton label="Início" icon={Home} href={getClubPagePath(clubSlug, '', hostname)} />
                            <MenuButton label="Próximas festas" icon={CalendarDays} href={getClubPagePath(clubSlug, '/eventos', hostname)} />
                            <MenuButton label="Aniversariantes" icon={PartyPopper} href={getClubPagePath(clubSlug, '/aniversariantes', hostname)} />
                            <MenuButton label="Comemorar aniversário" icon={Cake} href={getBirthdayPath(clubSlug, hostname)} />
                            {whatsappUrl && <MenuButton label="Falar com o clube" icon={MessageCircle} href={whatsappUrl} external />}
                        </section>

                        <DashedDivider />

                        {/* Hostess */}
                        <section className="space-y-3">
                            <SectionTitle>Área da hostess</SectionTitle>
                            <MenuButton label="Adm hostess" icon={Lock} href={`/portaria?clube=${encodeURIComponent(clubSlug)}`} hint="Login e senha fornecidos pelo clube" />
                        </section>

                        <DashedDivider />

                        {/* Administrador */}
                        <section className="space-y-3">
                            <SectionTitle>Área do administrador</SectionTitle>
                            {isOwner ? (
                                <>
                                    <MenuButton label="Painel administrativo" icon={Lock} href="/admin/painel-de-controle" />
                                    <MenuButton label="Listas de convidados" icon={Lock} href="/admin/listas" />
                                    <MenuButton label="Agenda" icon={Lock} href="/admin/agenda" />
                                </>
                            ) : (
                                <MenuButton label="Administrativo" icon={Lock} href="/login" />
                            )}
                        </section>
                    </nav>

                    {/* Rodapé com o clube */}
                    <div className="px-6 pb-8">
                        <DashedDivider />
                        {club && (
                            <div className="flex flex-col items-center gap-3 pt-7 text-center">
                                <Avatar className="h-16 w-16 border border-white/15">
                                    <AvatarImage src={club.profilePictureUrl} className="object-cover" />
                                    <AvatarFallback className="bg-zinc-800 font-black">{club.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                                </Avatar>
                                <p className="text-lg font-semibold uppercase tracking-[0.12em]">{club.name}</p>
                                {(club.address || club.location) && (
                                    <p className="max-w-xs text-xs uppercase leading-relaxed tracking-[0.14em] text-zinc-500">
                                        {club.address || club.location}
                                    </p>
                                )}
                                {mapsUrl && (
                                    <a
                                        href={mapsUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="mt-1 inline-flex h-11 items-center gap-2 rounded-full bg-zinc-900 px-6 text-xs font-semibold uppercase tracking-[0.14em] transition hover:bg-zinc-800 active:scale-95"
                                    >
                                        <MapPin className="h-4 w-4" strokeWidth={1.75} /> Como chegar
                                    </a>
                                )}
                            </div>
                        )}
                        <p className="pt-7 text-center text-[10px] uppercase tracking-[0.2em] text-zinc-600">
                            © {new Date().getFullYear()} · Club by Wabes
                        </p>
                    </div>
                </div>
            </SheetContent>
        </Sheet>
    );
}
