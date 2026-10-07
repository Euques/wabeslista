'use client';
import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Loader2, Edit, Calendar, Link as LinkIcon } from 'lucide-react';
import { Header } from '@/components/header';
import type { NightclubProfile } from '@/types';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { CustomDomainManager } from '@/components/custom-domain-manager';

export default function DashboardPage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const router = useRouter();

    const clubProfileRef = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        return doc(firestore, 'nightclubProfiles', user.uid);
    }, [user, firestore]);

    const { data: clubProfile, isLoading: isProfileLoading } = useDoc<NightclubProfile>(clubProfileRef);
    
    useEffect(() => {
        // 1. Redireciona para o login se não estiver autenticado
        if (!isUserLoading && !user) {
            router.push('/login');
            return;
        }

        // 2. Filtro para Novos Usuários: Se o carregamento terminou e não há perfil, 
        // força a criação do perfil antes de liberar o painel.
        if (!isProfileLoading && !clubProfile && !isUserLoading && user) {
            router.push('/admin/profile');
        }
    }, [user, isUserLoading, clubProfile, isProfileLoading, router]);

    // Exibe o carregamento enquanto decide se redireciona ou se carrega os dados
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

    // Se o código chegar aqui, significa que o usuário já tem um cadastro completo (clubProfile existe)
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

                <div className="grid md:grid-cols-3 gap-8">
                     <Card className="bg-card flex flex-col">
                        <CardHeader>
                            <CardTitle>Gerenciar Perfil</CardTitle>
                            <CardDescription>Edite sua bio, fotos, redes sociais e tags.</CardDescription>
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
                            <CardTitle>Gerenciar Agenda</CardTitle>
                            <CardDescription>Adicione, edite ou remova seus próximos eventos.</CardDescription>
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
                            <CardTitle>Gerenciar Links</CardTitle>
                            <CardDescription>Adicione e edite seus links importantes.</CardDescription>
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
                </div>
                
                <div className="space-y-8">
                    <CustomDomainManager clubProfile={clubProfile} />
                </div>

            </main>
            <footer className="py-8 text-center flex flex-col items-center justify-center gap-4">
                <div className="text-2xl font-bold tracking-wider text-white">CLUB</div>
                <a 
                  href="https://wabes.com.br" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-[10px] text-muted-foreground/60 hover:text-muted-foreground transition-colors"
                >
                  © {new Date().getFullYear()} - CLUB BY WABES - TODOS OS DIREITOS RESERVADOS
                </a>
            </footer>
        </div>
    );
}
