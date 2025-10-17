'use client';

import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Header } from '@/components/header';
import type { DjProfile } from '@/types';
import { DjProfileForm } from '@/components/dj-profile-form';

export default function AdminProfilePage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const router = useRouter();

    const djProfileRef = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        return doc(firestore, 'djProfiles', user.uid);
    }, [user, firestore]);

    const { data: djProfile, isLoading: isProfileLoading } = useDoc<DjProfile>(djProfileRef);
    const isLoading = isUserLoading || isProfileLoading;
    const isEditing = !!djProfile;

    useEffect(() => {
        if (!isUserLoading && !user) {
            router.push('/');
        }
    }, [user, isUserLoading, router]);

     if (isLoading && !djProfile && isUserLoading) {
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

    return (
        <div className="flex flex-col min-h-screen bg-background text-white">
            <Header />
            <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-8">
                 <div className="max-w-2xl mx-auto">
                    <div className="text-center mb-8">
                        <h1 className="text-3xl font-bold">{isEditing ? 'Editar Perfil' : 'Criar seu Perfil de DJ'}</h1>
                        <p className="text-muted-foreground mt-2">
                           {isEditing ? 'Atualize suas informações para manter seus fãs informados.' : 'Preencha as informações abaixo para que todos possam te conhecer.'}
                        </p>
                    </div>
                    {isUserLoading ? (
                         <div className="flex justify-center items-center py-10">
                            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : (
                        <DjProfileForm user={user} djProfile={djProfile} isProfileLoading={isProfileLoading} />
                    )}
                </div>
            </main>
        </div>
    );
}

    