'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { doc } from 'firebase/firestore';
import {
    Calendar, LayoutDashboard, Link as LinkIcon, Loader2, LogOut, ScanLine, ShieldCheck, User as UserIcon, Users, X,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from './ui/button';
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { DashedDivider, MenuButton, SectionTitle } from '@/components/club/menu-button';
import { ClubFooterInfo, WabesSignature } from '@/components/club/club-footer';
import { useAuth, useUser, useFirestore, useMemoFirebase, useDoc } from '@/firebase';
import type { NightclubProfile } from '@/types';
import { isHostessAccount } from '@/lib/staff';
import { getClubUrl } from '@/lib/utils';

const SUPER_ADMIN_EMAIL = "euques@gmail.com";

/** Menu da conta (administrador / hostess): mesmo visual do menu do clube. */
export function UserNav() {
    const { user, isUserLoading } = useUser();
    const auth = useAuth();
    const firestore = useFirestore();
    const [isSuperAdmin, setIsSuperAdmin] = useState(false);
    const [open, setOpen] = useState(false);
    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);

    // Hostess (login e senha da portaria): só vê Portaria e Sair
    const isHostess = isHostessAccount(user?.email);

    const clubProfileRef = useMemoFirebase(() => {
        if (isUserLoading || !user || !firestore || isHostess) return null;
        return doc(firestore, 'nightclubProfiles', user.uid);
    }, [isUserLoading, user, firestore, isHostess]);
    const { data: clubProfile, isLoading: isProfileLoading } = useDoc<NightclubProfile>(clubProfileRef);

    useEffect(() => {
        if (!user || isUserLoading) { setIsSuperAdmin(false); return; }
        if (user.email === SUPER_ADMIN_EMAIL) { setIsSuperAdmin(true); return; }
        user.getIdTokenResult().then(r => setIsSuperAdmin(!!r.claims.isSuperAdmin)).catch(() => {});
    }, [user, isUserLoading]);

    const handleLogout = async () => {
        setOpen(false);
        if (auth) await auth.signOut();
    };

    if (isUserLoading || isProfileLoading) {
        return <Loader2 className="h-8 w-8 animate-spin text-zinc-500" />;
    }

    if (!user) {
        return (
            <Link href="/login">
                <Button variant="outline" className="rounded-full px-6 border-white/10 hover:bg-white hover:text-black uppercase text-[10px] font-black tracking-widest">
                    Entrar
                </Button>
            </Link>
        );
    }

    const name = isHostess ? 'Hostess' : clubProfile?.name || 'Clube';
    // E-mail interno da hostess: <login>.<clubId>@... → mostra só o login
    const hostessLocal = isHostess ? user.email!.split('@')[0] : '';
    const subtitle = isHostess ? `login: ${hostessLocal.slice(0, hostessLocal.lastIndexOf('.'))}` : user.email;
    const profileUrl = clubProfile?.slug ? getClubUrl(clubProfile, hostname || undefined) : undefined;

    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
                <button
                    type="button"
                    aria-label="Abrir menu da conta"
                    className="flex h-11 items-center gap-3 rounded-full border border-white/10 bg-zinc-900/50 py-1.5 pl-4 pr-1.5 transition hover:bg-zinc-800 active:scale-95"
                >
                    <span className="max-w-[9rem] truncate text-[11px] font-black uppercase tracking-tight text-white/90">{name}</span>
                    <Avatar className="h-8 w-8 border border-white/20">
                        <AvatarImage src={clubProfile?.profilePictureUrl} alt={name} className="object-cover" />
                        <AvatarFallback className="bg-zinc-800 text-[10px] font-black">{name.substring(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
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
                        <div className="flex items-center justify-between gap-3 pb-5">
                            <div className="min-w-0">
                                <SheetTitle className="truncate text-2xl font-black uppercase tracking-tight text-white">Minha conta</SheetTitle>
                                <p className="truncate text-xs text-zinc-500">{subtitle}</p>
                            </div>
                            <SheetClose asChild>
                                <button
                                    type="button"
                                    aria-label="Fechar menu"
                                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-white/10 active:scale-95"
                                >
                                    <X className="h-6 w-6" strokeWidth={1.75} />
                                </button>
                            </SheetClose>
                        </div>
                        <DashedDivider />
                    </div>

                    <nav className="flex-1 space-y-7 px-6 py-7">
                        {isHostess ? (
                            <section className="space-y-3">
                                <SectionTitle>Área da hostess</SectionTitle>
                                <MenuButton label="Portaria" icon={ScanLine} href="/portaria" hint="Escolher a festa e fazer o check-in" />
                            </section>
                        ) : (
                            <>
                                <section className="space-y-3">
                                    <SectionTitle>Área do administrador</SectionTitle>
                                    <MenuButton label="Painel de controle" icon={LayoutDashboard} href="/admin/painel-de-controle" />
                                    <MenuButton label="Minha agenda" icon={Calendar} href="/admin/agenda" />
                                    <MenuButton label="Lista de convidados" icon={Users} href="/admin/listas" />
                                    <MenuButton label="Gerenciar links" icon={LinkIcon} href="/admin/links" />
                                    <MenuButton label="Editar perfil" icon={UserIcon} href="/admin/profile" />
                                </section>

                                <DashedDivider />

                                <section className="space-y-3">
                                    <SectionTitle>Portaria</SectionTitle>
                                    <MenuButton label="Check-in da portaria" icon={ScanLine} href="/portaria" />
                                    {profileUrl && <MenuButton label="Ver minha página" href={profileUrl} variant="outline" />}
                                </section>

                                {isSuperAdmin && (
                                    <>
                                        <DashedDivider />
                                        <section className="space-y-3">
                                            <SectionTitle>Super admin</SectionTitle>
                                            <MenuButton label="Gerenciar clubes" icon={ShieldCheck} href="/super-admin/painel" />
                                        </section>
                                    </>
                                )}
                            </>
                        )}

                        <DashedDivider />
                        <MenuButton label="Sair" icon={LogOut} onClick={handleLogout} variant="outline" />
                    </nav>

                    {/* Rodapé com o clube */}
                    <div className="px-6 pb-8">
                        <DashedDivider />
                        {clubProfile && (
                            <div className="pt-7">
                                <ClubFooterInfo club={clubProfile} />
                            </div>
                        )}
                        <WabesSignature className="pt-7" />
                    </div>
                </div>
            </SheetContent>
        </Sheet>
    );
}
