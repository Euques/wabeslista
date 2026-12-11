'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, Disc3, Loader2, ScanLine, Users } from 'lucide-react';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { MenuButton } from '@/components/club/menu-button';
import { useProducerClub } from '@/hooks/use-producer-club';

/** Área do produtor: escolhe a casa e vai para os eventos, as listas (com as hostess) e a portaria. */
export default function ProducerHomePage() {
    const { user, isLoading, clubs, club, clubId, setActiveClub } = useProducerClub();
    const router = useRouter();

    useEffect(() => {
        if (!isLoading && !user) router.push('/login');
    }, [isLoading, user, router]);

    return (
        <div className="flex min-h-screen flex-col bg-background text-white">
            <Header />
            <main className="container mx-auto w-full max-w-md flex-1 space-y-6 p-4 lg:p-6">
                {isLoading || !user ? (
                    <div className="flex justify-center py-20"><Loader2 className="h-10 w-10 animate-spin text-zinc-500" /></div>
                ) : !club ? (
                    <div className="space-y-3 py-16 text-center">
                        <Disc3 className="mx-auto h-10 w-10 text-zinc-500" strokeWidth={1.5} />
                        <h1 className="text-xl font-black uppercase tracking-tight">Área do produtor</h1>
                        <p className="text-sm text-zinc-400">Você ainda não é produtor de nenhuma casa. Peça o link de convite para a casa onde você faz as suas festas.</p>
                    </div>
                ) : (
                    <>
                        <div className="space-y-1">
                            <div className="flex items-center gap-3">
                                <Disc3 className="h-6 w-6" strokeWidth={1.75} />
                                <h1 className="text-2xl font-black uppercase tracking-tight">Área do produtor</h1>
                            </div>
                            <p className="text-sm text-zinc-400">Seus eventos no {club.name}. Você vê e cuida só das suas festas.</p>
                        </div>
                        {clubs.length > 1 && (
                            <div className="flex flex-wrap gap-2">
                                {clubs.map(c => (
                                    <button
                                        key={c.id}
                                        type="button"
                                        onClick={() => setActiveClub(c.id)}
                                        className={`h-9 rounded-full px-4 text-[11px] font-bold uppercase tracking-[0.06em] ${c.id === clubId ? 'bg-white text-black' : 'bg-zinc-800 text-zinc-300'}`}
                                    >
                                        {c.name}
                                    </button>
                                ))}
                            </div>
                        )}
                        <div className="space-y-3">
                            <MenuButton label="Meus eventos" icon={Calendar} href="/produtor/agenda" hint="Criar e editar as suas festas" />
                            <MenuButton label="Listas e hostess" icon={Users} href="/produtor/listas" hint="Listas dos seus eventos e a sua equipe da portaria" />
                            <MenuButton label="Check-in da portaria" icon={ScanLine} href={club.slug ? `/portaria?clube=${encodeURIComponent(club.slug)}` : '/portaria'} />
                        </div>
                    </>
                )}
            </main>
            <Footer />
        </div>
    );
}
