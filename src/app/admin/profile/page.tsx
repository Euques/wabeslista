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
import { Footer } from '@/components/footer';
import { deleteStoredImage } from '@/lib/storage-cleanup';
import { useManagedClub } from '@/hooks/use-managed-club';

function AdminProfileFormWrapper() {
    // Casa ativa do painel (sem casa ainda: o cadastro cria a casa com o ID da própria conta)
    const { user, isLoading: isUserLoading, clubId } = useManagedClub();
    const firestore = useFirestore();
    const storage = useStorage();
    const { toast } = useToast();

    const clubProfileRef = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        return doc(firestore, 'nightclubProfiles', clubId!);
    }, [user, firestore]);

    const { data: clubProfile, isLoading: isProfileLoading } = useDoc<NightclubProfile>(clubProfileRef);
    
    const handleImageUploadAndUpdate = async (
        imageDataUri: string | null,
        imageType: 'profile' | 'cover' | 'header'
      ) => {
        if (!imageDataUri || !storage || !clubId) {
            toast({ variant: 'destructive', title: 'Erro', description: 'Serviço de upload indisponível.' });
            return null;
        }

        const toastId = toast({ title: 'Enviando imagem...', description: 'Aguarde, por favor.' }).id;

        try {
            const filePath = `clubes/${clubId!}/images/${imageType}-${Date.now()}.webp`;
            const fileRef = storageRef(storage, filePath);
            
            await uploadString(fileRef, imageDataUri, 'data_url');
            const downloadUrl = await getDownloadURL(fileRef);

            const profileRef = doc(firestore, 'nightclubProfiles', clubId!);
            const fieldToUpdate = imageType === 'profile' ? 'profilePictureUrl' : imageType === 'header' ? 'headerLogoUrl' : 'coverPhotoUrl';
            
            // Usamos setDocument com merge: true para evitar o erro 'No document to update'
            // caso o perfil ainda não exista.
            const previousUrl = (clubProfile as Record<string, any> | null | undefined)?.[fieldToUpdate] as string | undefined;
            await setDocument(profileRef, { [fieldToUpdate]: downloadUrl }, { merge: true });
            // A imagem anterior não é mais usada: sai do servidor
            if (previousUrl && previousUrl !== downloadUrl) deleteStoredImage(storage, previousUrl, clubId!);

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
    
    // Casa nova só o super admin cria (Gerenciar clubes): sem casa, leva para o pedido
    if (!clubProfile) {
        return (
            <div className="mx-auto max-w-md space-y-4 py-10 text-center">
                <h1 className="text-2xl font-bold">Sua conta ainda não tem uma casa</h1>
                <p className="text-sm text-muted-foreground">Peça para a equipe Club montar a sua casa na plataforma. Quando ela estiver pronta, o painel aparece aqui.</p>
                <a href="/para-casas" className="inline-flex h-12 items-center justify-center rounded-full bg-white px-6 text-sm font-bold uppercase tracking-[0.04em] text-black">Quero minha casa na plataforma</a>
            </div>
        );
    }

    const isEditing = true;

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
            <Footer />
        </div>
    );
}
