'use client';
import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Loader2, User, Calendar, Edit } from 'lucide-react';
import { Header } from '@/components/header';
import type { DjProfile } from '@/types';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export default function DashboardPage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const router = useRouter();

    const djProfileRef = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        return doc(firestore, 'djProfiles', user.uid);
    }, [user, firestore]);

    const { data: djProfile, isLoading: isProfileLoading } = useDoc<DjProfile>(djProfileRef);
    const isLoading = isUserLoading || isProfileLoading;

    useEffect(() => {
        if (!isUserLoading && !user) {
            router.push('/');
        }
        if (!isProfileLoading && user && !djProfile) {
            router.push('/admin/profile');
        }
    }, [user, isUserLoading, djProfile, isProfileLoading, router]);

    if (isLoading) {
        return (
            <div className="flex flex-col min-h-screen bg-background">
                <Header />
                <div className="flex-1 flex justify-center items-center">
                    <Loader2 className="w-12 h-12 animate-spin text-primary" />
                </div>
            </div>
        );
    }
    
    if (!user) {
         return (
            <div className="flex flex-col min-h-screen bg-background">
                <Header />
                <div className="flex-1 flex flex-col justify-center items-center text-center p-4">
                    <h1 className="text-2xl font-bold text-destructive mb-4">Acesso Negado</h1>
                    <p className="text-lg text-muted-foreground">Você precisa estar logado para acessar esta página.</p>
                </div>
            </div>
        );
    }
    
    // Render a loading state while djProfile is undefined but we are not in the initial loading state.
    // This can happen briefly during navigation or after profile creation.
    if (!djProfile) {
        return (
             <div className="flex flex-col min-h-screen bg-background">
                <Header />
                <div className="flex-1 flex justify-center items-center">
                    <Loader2 className="w-12 h-12 animate-spin text-primary" />
                    <p className="ml-4">Carregando perfil...</p>
                </div>
            </div>
        )
    }

    return (
        <div className="flex flex-col min-h-screen bg-background text-white">
            <Header />
            <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-8">
                <Card className="bg-zinc-900 border-zinc-800">
                    <CardHeader>
                        <CardTitle className="text-3xl">Bem-vindo(a) ao seu painel, {djProfile.name}!</CardTitle>
                        <CardDescription>
                            Aqui você pode gerenciar seu perfil, agenda e muito mais. Este é o seu espaço para controlar todas as informações que seus fãs veem. Mantenha tudo atualizado!
                        </CardDescription>
                    </CardHeader>
                </Card>

                <div className="grid md:grid-cols-2 gap-8">
                     <Card className="bg-zinc-900 border-zinc-800 flex flex-col">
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
                     <Card className="bg-zinc-900 border-zinc-800 flex flex-col">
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
                </div>
            </main>
        </div>
    );
}
