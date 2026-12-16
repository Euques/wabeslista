
'use client';
import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Building2, Loader2, Edit, Calendar, Link as LinkIcon, Users, Wine, Tv, BellRing, Megaphone } from 'lucide-react';
import { Header } from '@/components/header';
import type { NightclubProfile } from '@/types';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Footer } from '@/components/footer';
import { useManagedClub } from '@/hooks/use-managed-club';

export default function DashboardPage() {
    // Casa ativa do painel (a conta pode administrar mais de uma casa)
    const { user, isLoading: isUserLoading, clubId } = useManagedClub();
    const firestore = useFirestore();
    const router = useRouter();

    const clubProfileRef = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        return doc(firestore, 'nightclubProfiles', clubId!);
    }, [user, firestore]);

    const { data: clubProfile, isLoading: isProfileLoading } = useDoc<NightclubProfile>(clubProfileRef);
    
    useEffect(() => {
        if (!isUserLoading && !user) {
            router.push('/login');
            return;
        }

        if (!isUserLoading && user && !isProfileLoading && !clubProfile) {
            router.push('/admin/profile');
        }
    }, [user, isUserLoading, clubProfile, isProfileLoading, router]);

    if (isUserLoading || isProfileLoading || !user || !clubProfile) {
        return (
            <div className="flex flex-col min-h-screen bg-background">
                <Header />
                <div className="flex-1 flex flex-col justify-center items-center gap-4">
                    <Loader2 className="w-12 h-12 animate-spin text-primary" />
                    <p className="text-muted-foreground animate-pulse">Acessando seu painel...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col min-h-screen bg-background text-white">
            <Header />
            <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-8">
                <Card className="bg-card">
                    <CardHeader>
                        <CardTitle className="text-2xl">Bem-vindo(a) ao seu painel, {clubProfile.name || 'Clube'}!</CardTitle>
                        <CardDescription>
                            Aqui você gerencia como seus clientes veem sua marca. Mantenha seu perfil e agenda sempre atualizados.
                        </CardDescription>
                    </CardHeader>
                </Card>

                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                     <Card className="bg-card flex flex-col">
                        <CardHeader>
                            <CardTitle>Perfil</CardTitle>
                            <CardDescription>Edite bio, fotos e redes sociais.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-grow flex items-end">
                            <Link href="/admin/profile" className="w-full">
                                <Button variant="secondary" className="w-full">
                                    <Edit className="mr-2 h-4 w-4"/>
                                    Editar Perfil
                                </Button>
                            </Link>
                        </CardContent>
                    </Card>
                     <Card className="bg-card flex flex-col">
                        <CardHeader>
                            <CardTitle>Agenda</CardTitle>
                            <CardDescription>Gerencie seus próximos eventos.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-grow flex items-end">
                             <Link href="/admin/agenda" className="w-full">
                                <Button variant="secondary" className="w-full">
                                    <Calendar className="mr-2 h-4 w-4"/>
                                    Gerenciar Agenda
                                </Button>
                            </Link>
                        </CardContent>
                    </Card>
                    <Card className="bg-card flex flex-col">
                        <CardHeader>
                            <CardTitle>Convidados</CardTitle>
                            <CardDescription>Gerencie listas e nomes na portaria.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-grow flex items-end">
                             <Link href="/admin/listas" className="w-full">
                                <Button variant="secondary" className="w-full">
                                    <Users className="mr-2 h-4 w-4"/>
                                    Listas de Convidados
                                </Button>
                            </Link>
                        </CardContent>
                    </Card>
                    <Card className="bg-card flex flex-col">
                        <CardHeader>
                            <CardTitle>Links</CardTitle>
                            <CardDescription>Botões importantes no seu perfil.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-grow flex items-end">
                             <Link href="/admin/links" className="w-full">
                                <Button variant="secondary" className="w-full">
                                    <LinkIcon className="mr-2 h-4 w-4"/>
                                    Gerenciar Links
                                </Button>
                            </Link>
                        </CardContent>
                    </Card>
                    <Card className="bg-card flex flex-col">
                        <CardHeader>
                            <CardTitle>Sobre a casa</CardTitle>
                            <CardDescription>Fotos, botões de contato e dados da casa.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-grow flex items-end">
                             <Link href="/admin/sobre" className="w-full">
                                <Button variant="secondary" className="w-full">
                                    <Building2 className="mr-2 h-4 w-4"/>
                                    Gerenciar Sobre
                                </Button>
                            </Link>
                        </CardContent>
                    </Card>
                    <Card className="bg-card flex flex-col">
                        <CardHeader>
                            <CardTitle>Cardápio</CardTitle>
                            <CardDescription>Bebidas, porções e preços da casa.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-grow flex items-end">
                             <Link href="/admin/cardapio" className="w-full">
                                <Button variant="secondary" className="w-full">
                                    <Wine className="mr-2 h-4 w-4"/>
                                    Gerenciar Cardápio
                                </Button>
                            </Link>
                        </CardContent>
                    </Card>
                    <Card className="bg-card flex flex-col">
                        <CardHeader>
                            <CardTitle>TV</CardTitle>
                            <CardDescription>Festas, promoções e listas nas TVs da casa.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-grow flex items-end">
                             <Link href="/admin/tv" className="w-full">
                                <Button variant="secondary" className="w-full">
                                    <Tv className="mr-2 h-4 w-4"/>
                                    Configurar TV
                                </Button>
                            </Link>
                        </CardContent>
                    </Card>
                    <Card className="bg-card flex flex-col">
                        <CardHeader>
                            <CardTitle>Promoters</CardTitle>
                            <CardDescription>Link pessoal de cada promoter, nomes e entradas por festa e quanto pagar.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-grow flex items-end">
                             <Link href="/admin/promoters" className="w-full">
                                <Button variant="secondary" className="w-full">
                                    <Megaphone className="mr-2 h-4 w-4"/>
                                    Gerenciar promoters
                                </Button>
                            </Link>
                        </CardContent>
                    </Card>
                    <Card className="bg-card flex flex-col">
                        <CardHeader>
                            <CardTitle>Notificações</CardTitle>
                            <CardDescription>Notificação no celular de quem ativou as notificações do clube, com o flyer da festa.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-grow flex items-end">
                             <Link href="/admin/notificacoes" className="w-full">
                                <Button variant="secondary" className="w-full">
                                    <BellRing className="mr-2 h-4 w-4"/>
                                    Mandar notificação
                                </Button>
                            </Link>
                        </CardContent>
                    </Card>
                </div>
            </main>
            <Footer />
        </div>
    );
}
