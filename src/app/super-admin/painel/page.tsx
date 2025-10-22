'use client';

import { useMemo } from 'react';
import type { DjProfile } from '@/types';
import { Header } from '@/components/header';
import Image from 'next/image';
import { Loader2, ShieldCheck, Edit, Calendar } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import Link from 'next/link';
import { DjListLoader } from '@/components/dj-list-loader';
import { Button } from '@/components/ui/button';
import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { doc } from 'firebase/firestore';

const SUPER_ADMIN_EMAIL = "euques@gmail.com";

function DjAdminCard({ dj }: { dj: DjProfile }) {
    const eventCount = dj.events?.length || 0;
    return (
         <Card className="bg-card hover:bg-zinc-800/50 transition-colors">
            <div className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className='flex items-center gap-4 min-w-0 w-full sm:w-auto'>
                    <Avatar className="h-14 w-14 border-2 border-zinc-700">
                        <AvatarImage src={dj.profilePictureUrl} data-ai-hint="dj portrait" />
                        <AvatarFallback>{dj.name ? dj.name.substring(0, 2) : 'DJ'}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                            <h4 className="font-bold truncate text-white">{dj.name || 'DJ sem nome'}</h4>
                            {dj.verified && <ShieldCheck className="w-4 h-4 text-blue-500 shrink-0" />}
                        </div>
                        <p className="text-sm text-muted-foreground truncate">{dj.email}</p>
                         {dj.isSuperAdmin && <p className="text-xs font-bold text-primary truncate mt-1">SUPER ADMIN</p>}
                    </div>
                </div>
                <div className='flex gap-2 w-full sm:w-auto sm:shrink-0'>
                    <Link href={`/super-admin/agenda/${dj.id}`} className="flex-1 sm:flex-initial">
                        <Button variant="outline" size="sm" className="w-full">
                            <Calendar className="mr-2 h-4 w-4"/>
                            Eventos ({eventCount})
                        </Button>
                    </Link>
                    <Link href={`/super-admin/perfil/${dj.id}`} className="flex-1 sm:flex-initial">
                        <Button variant="secondary" size="sm" className="w-full">
                            <Edit className="mr-2 h-4 w-4"/>
                            Editar Perfil
                        </Button>
                    </Link>
                </div>
            </div>
        </Card>
    );
}

function SuperAdminDashboard({ djs, isLoading }: { djs: DjProfile[], isLoading: boolean }) {
    return (
        <div className="space-y-8">
            <div className="text-left">
                <h1 className="text-3xl font-bold text-white tracking-wider">Painel Super Admin</h1>
                <p className="text-md text-muted-foreground mt-1">
                    Gerencie todos os DJs da plataforma.
                </p>
            </div>

            {isLoading && (
                <div className="flex justify-center items-center h-40">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
            )}
            {!isLoading && djs.length === 0 && (
                <p className="text-muted-foreground text-center py-10">Nenhum DJ cadastrado na plataforma.</p>
            )}

            <div className="space-y-3">
                {!isLoading && djs.map((dj) => (
                    dj && <DjAdminCard key={dj.id} dj={dj} />
                ))}
            </div>
        </div>
    );
}


export default function SuperAdminPage() {
    const { user, isUserLoading } = useUser();
    const firestore = useFirestore();
    const router = useRouter();

    const djProfileRef = useMemoFirebase(() => {
        if (!isUserLoading && user && firestore) {
            return doc(firestore, 'djProfiles', user.uid);
        }
        return null;
    }, [user, isUserLoading, firestore]);

    const { data: djProfile, isLoading: isProfileLoading } = useDoc<DjProfile>(djProfileRef);
    
    useEffect(() => {
        if (!isUserLoading && !isProfileLoading) {
            if (!user || (user.email !== SUPER_ADMIN_EMAIL && !djProfile?.isSuperAdmin)) {
                router.push('/');
            }
        }
    }, [user, isUserLoading, djProfile, isProfileLoading, router]);

    if (isUserLoading || isProfileLoading || !user) {
        return (
             <div className="flex flex-col min-h-screen bg-background">
                <Header />
                <div className="flex-1 flex justify-center items-center">
                    <Loader2 className="w-12 h-12 animate-spin text-primary" />
                </div>
            </div>
        )
    }

    return (
         <div className="flex flex-col min-h-screen bg-background">
            <Header />
            <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-12">
                 <DjListLoader>
                    {({ djs, isLoading }) => (
                        <SuperAdminDashboard djs={djs} isLoading={isLoading} />
                    )}
                </DjListLoader>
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
