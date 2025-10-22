'use client';

import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import React, { useEffect, createContext, useState, useContext, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { Header } from '@/components/header';
import type { DjProfile } from '@/types';
import { DjProfileForm } from '@/components/dj-profile-form';
import type { User } from 'firebase/auth';
import Image from 'next/image';

type ProfileContextType = {
    profile: DjProfile | null;
    setProfile: React.Dispatch<React.SetStateAction<DjProfile | null>>;
};

const ProfileContext = createContext<ProfileContextType | null>(null);

export const useProfileContext = () => {
    const context = useContext(ProfileContext);
    if (!context) {
        throw new Error('useProfileContext must be used within a ProfileProvider');
    }
    return context;
};

const ProfileProvider = ({ children, initialProfile }: { children: ReactNode, initialProfile: DjProfile | null }) => {
    const [profile, setProfile] = useState<DjProfile | null>(initialProfile);

    useEffect(() => {
        setProfile(initialProfile);
    }, [initialProfile]);

    return (
        <ProfileContext.Provider value={{ profile, setProfile }}>
            {children}
        </ProfileContext.Provider>
    );
};


function AdminProfileFormWrapper({ user }: { user: User }) {
    const firestore = useFirestore();
    const { setProfile } = useProfileContext();


    const djProfileRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return doc(firestore, 'djProfiles', user.uid);
    }, [firestore, user.uid]);

    const { data: djProfile, isLoading: isProfileLoading } = useDoc<DjProfile>(djProfileRef);
    
    if (isProfileLoading || !firestore) {
        return (
            <div className="flex justify-center items-center py-10">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                 <p className="ml-4 text-muted-foreground">Conectando ao banco de dados...</p>
            </div>
        );
    }
    
    const isEditing = !!djProfile;

    return (
        <div className="max-w-2xl mx-auto">
            <div className="text-center mb-8">
                <h1 className="text-3xl font-bold">{isEditing ? 'Editar Perfil' : 'Criar seu Perfil de DJ'}</h1>
                <p className="text-muted-foreground mt-2">
                    {isEditing ? 'Atualize suas informações para manter seus fãs informados.' : 'Preencha as informações abaixo para que todos possam te conhecer.'}
                </p>
            </div>
            <DjProfileForm user={user} currentUser={user} djProfile={djProfile} firestore={firestore} onProfileUpdate={setProfile} />
        </div>
    );
}

export default function AdminProfilePage() {
    const { user, isUserLoading } = useUser();
    const router = useRouter();
    const firestore = useFirestore();

    const djProfileRef = useMemoFirebase(() => {
        if (!firestore || !user?.uid) return null;
        return doc(firestore, 'djProfiles', user.uid);
    }, [firestore, user?.uid]);

    const { data: initialProfile } = useDoc<DjProfile>(djProfileRef);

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
                <ProfileProvider initialProfile={initialProfile || null}>
                    <AdminProfileFormWrapper user={user} />
                </ProfileProvider>
            </main>
            <footer className="py-8 text-center flex flex-col items-center justify-center gap-4">
                <Image src="/logo.png" alt="Logo GoDJ" width={100} height={33} className="brightness-0 invert" />
                <a 
                  href="https://wabes.com.br" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-[10px] text-muted-foreground/60 hover:text-muted-foreground transition-colors"
                >
                  © {new Date().getFullYear()} - GODJ BY WABES - TODOS OS DIREITOS RESERVADOS
                </a>
            </footer>
        </div>
    );
}
