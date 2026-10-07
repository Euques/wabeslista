'use client';

import { useUser, useFirestore, useDoc, useMemoFirebase, setDocument, useStorage } from '@/firebase';
import { doc } from 'firebase/firestore';
import { useRouter, useParams } from 'next/navigation';
import React, { useEffect } from 'react';
import { Loader2, ShieldCheck, ArrowLeft } from 'lucide-react';
import { Header } from '@/components/header';
import type { NightclubProfile } from '@/types';
import { NightclubProfileForm } from '@/components/nightclub-profile-form';
import type { User } from 'firebase/auth';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { ref as storageRef, uploadString, getDownloadURL } from 'firebase/storage';
import { useToast } from '@/hooks/use-toast';
import { CustomDomainManager } from '@/components/custom-domain-manager';

const SUPER_ADMIN_EMAIL = "euques@gmail.com";

function AdminProfileFormWrapper({ clubId, currentUser }: { clubId: string, currentUser: User }) {
    const firestore = useFirestore();
    const storage = useStorage();
    const { toast } = useToast();

    const clubProfileRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return doc(firestore, 'nightclubProfiles', clubId);
    }, [firestore, clubId]);

    const { data: clubProfile, isLoading: isProfileLoading } = useDoc<NightclubProfile>(clubProfileRef);
    
    // Criamos um objeto de usuário "fake" para passar ao formulário, 
    // representando o clube que está sendo editado.
    const fakeUser = React.useMemo(() => {
        return { 
            uid: clubId, 
            email: clubProfile?.email || '' 
        } as User;
    }, [clubId, clubProfile]);

    const handleImageUploadAndUpdate = async (
        imageDataUri: string | null,
        imageType: 'profile' | 'cover'
      ) => {
        if (!imageDataUri || !storage || !clubId) {
            toast({ variant: 'destructive', title: 'Erro', description: 'Serviço de upload indisponível.' });
            return null;
        }

        const toastId = toast({ title: 'Enviando imagem...', description: 'Aguarde, por favor.' }).id;

        try {
            const filePath = `clubes/${clubId}/images/${imageType}-${Date.now()}.webp`;
            const fileRef = storageRef(storage, filePath);
            
            await uploadString(fileRef, imageDataUri, 'data_url');
            const downloadUrl = await getDownloadURL(fileRef);

            const profileRef = doc(firestore, 'nightclubProfiles', clubId);
            const fieldToUpdate = imageType === 'profile' ? 'profilePictureUrl' : 'coverPhotoUrl';
            
            // Usamos setDocument com merge: true para garantir que a imagem seja salva
            // mesmo que o documento do perfil ainda não exista ou esteja sendo criado.
            await setDocument(profileRef, { [fieldToUpdate]: downloadUrl }, { merge: true });

            toast({ id: toastId, title: 'Sucesso!', description: 'Imagem atualizada.' });
            return downloadUrl;

        } catch (error) {
            console.error('Falha no upload da imagem:', error);
            toast({ id: toastId, variant: 'destructive', title: 'Falha no Upload', description: 'Não foi possível salvar a imagem. Tente novamente.'});
            return null;
        }
    };


    if (isProfileLoading || !firestore || !fakeUser) {
        return (
            <div className="flex justify-center items-center py-10">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                 <p className="ml-4 text-muted-foreground">Carregando perfil do clube...</p>
            </div>
        );
    }
    
    return (
        <div className="max-w-2xl mx-auto space-y-12">
            <NightclubProfileForm 
                user={fakeUser} 
                currentUser={currentUser} 
                clubProfile={clubProfile} 
                firestore={firestore} 
                isEditing={true}
                onImageUpload={handleImageUploadAndUpdate}
            />
            <div className="pt-8 border-t border-zinc-800">
                {clubProfile && <CustomDomainManager clubProfile={clubProfile} />}
            </div>
        </div>
    );
}

export default function SuperAdminEditProfilePage() {
    const { user, isUserLoading } = useUser();
    const router = useRouter();
    const params = useParams();
    const clubId = params.clubId as string;
    const firestore = useFirestore();

    const currentUserProfileRef = useMemoFirebase(() => {
        if (!isUserLoading && user && firestore) {
            return doc(firestore, 'nightclubProfiles', user.uid);
        }
        return null;
    }, [user, isUserLoading, firestore]);
    
    const { data: currentUserProfile, isLoading: isCurrentUserProfileLoading } = useDoc<NightclubProfile>(currentUserProfileRef);

    const clubProfileRef = useMemoFirebase(() => {
        if (!firestore || !clubId) return null;
        return doc(firestore, 'nightclubProfiles', clubId);
    }, [firestore, clubId]);
    
    const { data: clubProfile } = useDoc<NightclubProfile>(clubProfileRef);

    useEffect(() => {
         if (!isUserLoading && !isCurrentUserProfileLoading) {
            if (!user || (user.email !== SUPER_ADMIN_EMAIL && !currentUserProfile?.isSuperAdmin)) {
                router.push('/');
            }
        }
    }, [user, isUserLoading, currentUserProfile, isCurrentUserProfileLoading, router]);

     if (isUserLoading || isCurrentUserProfileLoading || !user) {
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
                 <div className="flex justify-between items-center">
                    <div className="text-left">
                         <Link href="/super-admin/painel">
                            <Button variant="ghost" className='mb-4'>
                                <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para o painel
                            </Button>
                        </Link>
                        <h1 className="text-3xl font-bold flex items-center gap-2">
                            {clubProfile?.verified && <ShieldCheck className="w-6 h-6 text-blue-500" />}
                            Editando Perfil de: {clubProfile?.name || 'Clube'}
                        </h1>
                        <p className="text-muted-foreground mt-2">
                           Faça alterações no perfil deste clube como Super Admin.
                        </p>
                    </div>
                </div>
                <AdminProfileFormWrapper clubId={clubId} currentUser={user} />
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
