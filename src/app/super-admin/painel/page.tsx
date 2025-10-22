'use client';

import { useMemo } from 'react';
import type { DjProfile } from '@/types';
import { Header } from '@/components/header';
import Image from 'next/image';
import { Loader2, ShieldCheck, Edit, Calendar, Copy } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import Link from 'next/link';
import { DjListLoader } from '@/components/dj-list-loader';
import { Button } from '@/components/ui/button';
import { useUser, useFirestore, useDoc, useMemoFirebase, updateDocument } from '@/firebase';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { doc, type DocumentReference } from 'firebase/firestore';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';


const SUPER_ADMIN_EMAIL = "euques@gmail.com";

function DjAdminCard({ dj, currentUser }: { dj: DjProfile, currentUser: any }) {
    const firestore = useFirestore();
    const { toast } = useToast();
    const eventCount = dj.events?.length || 0;

    const [isVerified, setIsVerified] = useState(dj.verified || false);
    const [isSuperAdmin, setIsSuperAdmin] = useState(dj.isSuperAdmin || false);
    
    const handleStatusChange = async (field: 'verified' | 'isSuperAdmin', value: boolean) => {
        if (!firestore) return;
        const djRef = doc(firestore, 'djProfiles', dj.id) as DocumentReference<DjProfile>;

        try {
            await updateDocument(djRef, { [field]: value });
            
            if (field === 'verified') setIsVerified(value);
            if (field === 'isSuperAdmin') setIsSuperAdmin(value);

            toast({
                title: 'Status do DJ atualizado!',
                description: `O status de ${dj.name} foi alterado com sucesso.`,
            });
        } catch (error) {
            console.error("Failed to update DJ status:", error);
            toast({
                variant: "destructive",
                title: 'Falha ao atualizar',
                description: 'Não foi possível alterar o status do DJ.',
            });
            // Revert UI on failure
            if (field === 'verified') setIsVerified(!value);
            if (field === 'isSuperAdmin') setIsSuperAdmin(!value);
        }
    };
    
    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text).then(() => {
             toast({
                title: 'UID Copiado!',
                description: 'O UID do DJ foi copiado para a área de transferência.',
            });
        });
    }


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
                            {isVerified && <ShieldCheck className="w-4 h-4 text-blue-500 shrink-0" />}
                        </div>
                        <p className="text-sm text-muted-foreground truncate">{dj.email}</p>
                         {isSuperAdmin && <p className="text-xs font-bold text-primary truncate mt-1">SUPER ADMIN</p>}
                         <div className="flex items-center gap-2 mt-1">
                            <p className="text-xs text-muted-foreground/60 font-mono truncate">UID: {dj.id}</p>
                             <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground/60 hover:text-muted-foreground" onClick={() => copyToClipboard(dj.id)}>
                                <Copy className="h-3 w-3" />
                            </Button>
                        </div>
                    </div>
                </div>
                <div className="w-full sm:w-auto flex flex-col md:flex-row gap-4 items-start">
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
                    <div className='flex gap-4 items-center justify-end w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-zinc-700/50 sm:border-l sm:pl-4 sm:ml-2'>
                        <div className="flex items-center space-x-2">
                            <Switch 
                                id={`verified-${dj.id}`} 
                                checked={isVerified}
                                onCheckedChange={(value) => handleStatusChange('verified', value)}
                            />
                            <Label htmlFor={`verified-${dj.id}`} className="text-xs">Verificado</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                            <Switch 
                                id={`superadmin-${dj.id}`}
                                checked={isSuperAdmin}
                                onCheckedChange={(value) => handleStatusChange('isSuperAdmin', value)}
                                disabled={dj.email === SUPER_ADMIN_EMAIL}
                            />
                            <Label htmlFor={`superadmin-${dj.id}`} className="text-xs">Super Admin</Label>
                        </div>
                    </div>
                </div>
            </div>
        </Card>
    );
}

function SuperAdminDashboard({ djs, isLoading, currentUser }: { djs: DjProfile[], isLoading: boolean, currentUser: any }) {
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
                    dj && <DjAdminCard key={dj.id} dj={dj} currentUser={currentUser} />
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
                        <SuperAdminDashboard djs={djs} isLoading={isLoading} currentUser={user} />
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

    