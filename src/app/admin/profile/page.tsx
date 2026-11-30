'use client';

import { useUser, useFirestore, useDoc, useMemoFirebase, setDocument, useStorage } from '@/firebase';
import { doc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import React, { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Header } from '@/components/header';
import type { NightclubProfile } from '@/types';
import { NightclubProfileForm } from '@/components/nightclub-profile-form';
import { ref as storageRef, uploadString, getDownloadURL } from 'firebase/storage';
import { useToast } from '@/hooks/use-toast';

function AdminProfileFormWrapper() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const storage = useStorage();
    const { toast } = useToast();

    const clubProfileRef = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        return doc(firestore, 'nightclubProfiles', user.uid);
    }, [user, firestore]);

    const { data: clubProfile, isLoading: isProfileLoading } = useDoc<NightclubProfile>(clubProfileRef);
    
    const handleImageUploadAndUpdate = async (
        imageDataUri: string | null,
        imageType: 'profile' | 'cover'
      ) => {
        if (!imageDataUri || !storage || !user?.uid) {
            toast({ variant: 'destructive', title: 'Erro', description: 'Serviço de upload indisponível.' });
            return null;
        }

        const toastId = toast({ title: 'Enviando imagem...', description: 'Aguarde, por favor.' }).id;

        try {
            const filePath = `clubes/${user.uid}/images/${imageType}-${Date.now()}.webp`;
            const fileRef = storageRef(storage, filePath);
            
            await uploadString(fileRef, imageDataUri, 'data_url');
            const downloadUrl = await getDownloadURL(fileRef);

            const profileRef = doc(firestore, 'nightclubProfiles', user.uid);
            const fieldToUpdate = imageType === 'profile' ? 'profilePictureUrl' : 'coverPhotoUrl';
            
            // Usamos setDocument com merge: true para evitar o erro 'No document to update'
            // caso o perfil ainda não exista.
            await setDocument(profileRef, { [fieldToUpdate]: downloadUrl }, { merge: true });

            toast({ id: toastId, title: 'Sucesso!', description: 'Imagem atualizada.' });
            return downloadUrl;

        } catch (error) {
            console.error('Falha no upload da imagem:', error);
            toast({ id: toastId, variant: 'destructive', title: 'Falha no Upload', description: 'Não foi possível salvar a imagem. Tente novamente.'});
            return null;
        }
    };


    if (isUserLoading || isProfileLoading || !firestore || !user) {
        return (
            <div className="flex justify-center items-center py-10">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                 <p className="ml-4 text-muted-foreground">Conectando ao banco de dados...</p>
            </div>
        );
    }
    
    const isEditing = !!clubProfile;

    return (
        <div className="max-w-2xl mx-auto">
            <div className="text-center mb-8">
                <h1 className="text-2xl font-bold">{isEditing ? 'Editar Perfil' : 'Criar seu Perfil'}</h1>
                <p className="text-muted-foreground mt-2 text-sm">
                    {isEditing ? 'Atualize suas informações para manter seus clientes informados.' : 'Preencha as informações abaixo para que todos possam conhecer seu espaço.'}
                </p>
            </div>
            <NightclubProfileForm 
                user={user} 
                clubProfile={clubProfile} 
                firestore={firestore}
                isEditing={isEditing}
                onImageUpload={handleImageUploadAndUpdate}
            />
        </div>
    );
}

export default function AdminProfilePage() {
    const { user, isUserLoading } = useUser();
    const router = useRouter();

    useEffect(() => {
        if (!isUserLoading && !user) {
            router.push('/');
        }
    }, [user, isUserLoading, router]);

     if (isUserLoading || !user) {
        return (
            <div className="flex flex-col min-h-screen bg-background">
                <Header />
                <div className="flex-1 flex justify-center items-center">
                    <Loader2 className="w-12 h-12 animate-spin text-primary" />
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col min-h-screen bg-background text-white">
            <Header />
             <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-8">
                <AdminProfileFormWrapper />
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
