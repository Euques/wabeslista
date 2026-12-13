'use client';

import { Oswald } from 'next/font/google';
import { Phone } from 'lucide-react';
import { useState, type MouseEvent, type ReactNode } from 'react';
import { DashedDivider } from '@/components/club/menu-button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { clubContactEmail, clubDirections, clubShareLink, clubTelLink, clubWhatsappLink } from '@/lib/club-contact';
import { cn } from '@/lib/utils';
import type { NightclubProfile } from '@/types';

// Letra estreita só dos botões de "Como chegar"
const oswald = Oswald({ subsets: ['latin'], weight: '400', display: 'swap' });

const Svg = ({ className, children }: { className: string; children: ReactNode }) => (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>{children}</svg>
);
const PhoneIcon = ({ className }: { className: string }) => <Phone className={className} strokeWidth={1.75} aria-hidden />;
const MailIcon = ({ className }: { className: string }) => (
    <svg viewBox="0 0 32 24" fill="currentColor" className={className} aria-hidden>
        <path d="M2 1.500h28c.8 0 1.500.6 1.500 1.400L16 13.800.500 2.900C.500 2.100 1.200 1.500 2 1.500Z" /><path d="M.500 5.300 16 16.200 31.500 5.300V21c0 .8-.7 1.500-1.500 1.500H2c-.8 0-1.500-.7-1.500-1.500V5.300Z" />
    </svg>
);
const WhatsappIcon = ({ className }: { className: string }) => (
    <Svg className={className}><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.240 8.413 3.488 2.245 2.248 3.481 5.236 3.480 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.990-.001-3.951-.500-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.890-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.570-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.470-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.390-1.475-.883-.788-1.480-1.761-1.653-2.059-.173-.297-.018-.458.130-.606.134-.133.297-.347.446-.521.151-.172.200-.296.300-.495.099-.198.050-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.510l-.570-.010c-.198 0-.520.074-.792.372s-1.040 1.016-1.040 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.200 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.360.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.290.173-1.414z" /></Svg>
);
const MapsIcon = ({ className }: { className: string }) => (
    <Svg className={className}><path fillRule="evenodd" d="M12 0a8 8 0 0 0-8 8c0 5.700 5 10 8 16 3-6 8-10.300 8-16a8 8 0 0 0-8-8Zm0 4.800a3.200 3.200 0 1 1 0 6.400 3.200 3.200 0 0 1 0-6.400Z" /></Svg>
);
const UberIcon = ({ className }: { className: string }) => (
    <Svg className={className}><path fillRule="evenodd" d="M12 0a12 12 0 0 1 0 24A12 12 0 0 1 .050 13H8v2.500c0 .300.200.500.500.500h7c.300 0 .500-.200.500-.500v-7c0-.300-.200-.500-.500-.500h-7c-.300 0-.500.200-.500.500V11H.050A12 12 0 0 1 12 0Z" /></Svg>
);
const WazeIcon = ({ className }: { className: string }) => (
    <Svg className={className}><path d="M13.218 0C9.915 0 6.835 1.49 4.723 4.148c-1.515 1.913-2.31 4.272-2.31 6.706v1.739c0 .894-.62 1.738-1.862 1.813-.298.025-.547.224-.547.522-.05.82.82 2.31 2.012 3.502.82.844 1.788 1.515 2.832 2.036a3 3 0 0 0 2.955 3.528 2.966 2.966 0 0 0 2.931-2.385h2.509c.323 1.689 2.086 2.856 3.974 2.21 1.64-.546 2.36-2.409 1.763-3.924a12.84 12.84 0 0 0 1.838-1.465 10.73 10.73 0 0 0 3.18-7.65c0-2.882-1.118-5.589-3.155-7.625A10.899 10.899 0 0 0 13.218 0zm0 1.217c2.558 0 4.967.994 6.78 2.807a9.525 9.525 0 0 1 2.807 6.78A9.526 9.526 0 0 1 20 17.585a9.647 9.647 0 0 1-6.78 2.807h-2.46a3.008 3.008 0 0 0-2.93-2.41 3.03 3.03 0 0 0-2.534 1.367v.024a8.945 8.945 0 0 1-2.41-1.788c-.844-.844-1.316-1.614-1.515-2.11a2.858 2.858 0 0 0 1.441-.846 2.959 2.959 0 0 0 .795-2.036v-1.789c0-2.11.696-4.197 2.012-5.861 1.863-2.385 4.62-3.726 7.6-3.726zm-2.41 5.986a1.192 1.192 0 0 0-1.191 1.192 1.192 1.192 0 0 0 1.192 1.193A1.192 1.192 0 0 0 12 8.395a1.192 1.192 0 0 0-1.192-1.192zm7.204 0a1.192 1.192 0 0 0-1.192 1.192 1.192 1.192 0 0 0 1.192 1.193 1.192 1.192 0 0 0 1.192-1.193 1.192 1.192 0 0 0-1.192-1.192zm-7.377 4.769a.596.596 0 0 0-.546.845 4.813 4.813 0 0 0 4.346 2.757 4.77 4.77 0 0 0 4.347-2.757.596.596 0 0 0-.547-.845h-.025a.561.561 0 0 0-.521.348 3.59 3.59 0 0 1-3.254 2.061 3.591 3.591 0 0 1-3.254-2.061.64.64 0 0 0-.546-.348z" /></Svg>
);

function Block({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="space-y-5 py-7 text-center">
            <h2 className="text-sm font-normal uppercase tracking-[0.18em] text-zinc-500">{title}</h2>
            {children}
        </section>
    );
}

/** Final da página da casa: "Envie para um amigo", contato direto e como chegar. */
export function ContactSection({ club }: { club: NightclubProfile }) {
    // O Uber não acha o destino só pelo endereço: ele vai copiado e o aviso explica onde colar
    const [uberOpen, setUberOpen] = useState(false);
    const directions = clubDirections(club);
    const email = clubContactEmail(club);
    const contacts = [
        { label: 'Ligar', href: clubTelLink(club), icon: PhoneIcon, className: 'h-12 w-12' },
        { label: 'Enviar e-mail', href: email && `mailto:${email}`, icon: MailIcon, className: 'h-[39px] w-[52px]' },
        { label: 'Mandar WhatsApp', href: clubWhatsappLink(club), icon: WhatsappIcon, className: 'h-12 w-12', external: true },
    ].filter(c => c.href);

    const openUber = (e: MouseEvent) => {
        // Sem permissão de copiar, o link abre direto
        if (!directions || !navigator.clipboard) return;
        e.preventDefault();
        navigator.clipboard.writeText(directions.address)
            .then(() => setUberOpen(true))
            .catch(() => window.location.assign(directions.uber));
    };
    const routes = directions ? [
        { label: 'Maps', href: directions.maps, icon: MapsIcon },
        { label: 'Uber', href: directions.uber, icon: UberIcon, onClick: openUber },
        { label: 'Waze', href: directions.waze, icon: WazeIcon },
    ] : [];

    return (
        <div className="mx-auto mt-10 max-w-md">
            <DashedDivider />
            <Block title="Faça mais">
                <a href={clubShareLink(club)} target="_blank" rel="noopener noreferrer"
                    className="flex h-12 items-center justify-center gap-2.5 rounded-full bg-[linear-gradient(75deg,#7a14a6_25%,#4a3fd0_65%,#0a66ff)] text-[15px] font-medium uppercase tracking-[0.08em] text-white transition hover:brightness-110 active:scale-[0.98]">
                    <WhatsappIcon className="h-5 w-5" /> Envie para um amigo
                </a>
            </Block>
            {contacts.length > 0 && (
                <>
                    <DashedDivider />
                    <Block title="Contato direto">
                        <div className="flex items-center justify-center gap-7">
                            {contacts.map(({ label, href, icon: Icon, className, external }) => (
                                <a key={label} href={href!} aria-label={label} title={label} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                                    className="text-white transition hover:opacity-75 active:scale-95">
                                    <Icon className={className} />
                                </a>
                            ))}
                        </div>
                    </Block>
                </>
            )}
            {routes.length > 0 && (
                <>
                    <DashedDivider />
                    <Block title="Como chegar">
                        <div className="mx-auto grid max-w-[91%] grid-cols-3 gap-1.5">
                            {routes.map(({ label, href, icon: Icon, onClick }) => (
                                <a key={label} href={href} onClick={onClick} target="_blank" rel="noopener noreferrer"
                                    className={cn(oswald.className, 'flex h-[46px] items-center justify-center gap-2.5 rounded-full border border-zinc-600 text-sm uppercase tracking-[0.04em] text-white transition hover:border-white active:scale-95')}>
                                    <Icon className="h-[18px] w-[18px] shrink-0" /> {label}
                                </a>
                            ))}
                        </div>
                    </Block>
                    <Dialog open={uberOpen} onOpenChange={setUberOpen}>
                        <DialogContent className="max-w-[340px] rounded-3xl border-none bg-card text-center">
                            <DialogHeader className="items-center sm:text-center">
                                <UberIcon className="mb-2 h-10 w-10" />
                                <DialogTitle>Endereço copiado!</DialogTitle>
                                <DialogDescription className="pt-1 text-center text-zinc-400">No Uber, toque em <strong className="text-white">Para onde?</strong> e cole:</DialogDescription>
                            </DialogHeader>
                            <p className="rounded-2xl bg-zinc-800 px-4 py-3 text-sm">{directions?.address}</p>
                            <a href={directions?.uber} target="_blank" rel="noopener noreferrer" onClick={() => setUberOpen(false)}
                                className="flex h-12 items-center justify-center rounded-full bg-white text-xs font-black uppercase tracking-[0.06em] text-black transition hover:bg-zinc-200 active:scale-[0.98]">
                                Abrir o Uber
                            </a>
                        </DialogContent>
                    </Dialog>
                </>
            )}
        </div>
    );
}
