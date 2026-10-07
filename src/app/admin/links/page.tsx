'use client';

import React, { useState, useEffect } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PlusCircle, Trash2, Link as LinkIcon, Loader2 } from 'lucide-react';
import { useFirestore, updateDocument, useUser, useDoc, useMemoFirebase } from '@/firebase';
import type { NightclubProfile } from '@/types';
import { doc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Header } from '@/components/header';
import { useRouter } from 'next/navigation';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';

const linkSchema = z.object({
    title: z.string().min(1, 'O título é obrigatório.').max(50, 'Título muito longo.'),
    url: z.string().url('URL inválida.'),
});

const formSchema = z.object({
  links: z.array(linkSchema),
});

type LinkFormValues = z.infer<typeof formSchema>;

function LinkManagerForm({ clubProfile }: { clubProfile: NightclubProfile }) {
  const firestore = useFirestore();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [accordionOpen, setAccordionOpen] = useState(clubProfile.linksAccordionOpen || false);
  const [isToggleSubmitting, setIsToggleSubmitting] = useState(false);


  const form = useForm<LinkFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      links: clubProfile.links || [],
    },
    mode: 'onChange',
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'links',
  });

   const handleAccordionToggle = async (isChecked: boolean) => {
    if (!firestore || !clubProfile.id) return;
    setIsToggleSubmitting(true);
    try {
        const profileRef = doc(firestore, 'nightclubProfiles', clubProfile.id);
        await updateDocument(profileRef, { linksAccordionOpen: isChecked });
        setAccordionOpen(isChecked);
        toast({
            title: 'Configuração Salva!',
            description: `O accordion de links agora ficará ${isChecked ? 'aberto' : 'fechado'} por padrão.`,
        });
    } catch (error) {
        console.error("Failed to update accordion setting: ", error);
        toast({
            variant: 'destructive',
            title: 'Falha ao salvar',
            description: 'Não foi possível salvar a configuração do accordion.',
        });
    } finally {
        setIsToggleSubmitting(false);
    }
  };

  const onSubmit = async (data: LinkFormValues) => {
    if (!firestore || !clubProfile.id) return;
    setIsSubmitting(true);
    
    try {
        const profileRef = doc(firestore, 'nightclubProfiles', clubProfile.id);
        await updateDocument(profileRef, { links: data.links });
        toast({
            title: 'Links Atualizados!',
            description: 'Sua lista de links foi salva com sucesso.',
        });
    } catch (error) {
        console.error("Failed to update links: ", error);
        toast({
            variant: 'destructive',
            title: 'Falha ao salvar',
            description: 'Não foi possível atualizar os links. Tente novamente.',
        });
    } finally {
        setIsSubmitting(false);
    }
  };

  return (
    <Card className="bg-card">
        <CardHeader>
            <CardTitle className="flex items-center gap-2">
                <LinkIcon className="w-5 h-5"/>
                Gerenciador de Links
            </CardTitle>
            <CardDescription>
                Adicione links importantes para seus seguidores (ex: ingressos, sets, etc).
            </CardDescription>
        </CardHeader>
        <CardContent>
            <div className="flex items-center space-x-2 rounded-lg bg-zinc-800/50 p-4 mb-6">
                <Switch
                    id="accordion-toggle"
                    checked={accordionOpen}
                    onCheckedChange={handleAccordionToggle}
                    disabled={isToggleSubmitting}
                />
                <Label htmlFor="accordion-toggle" className="flex flex-col cursor-pointer">
                    <span>Manter links visíveis por padrão</span>
                    <span className="text-xs font-normal text-muted-foreground">
                        Se ativado, o menu de links no seu perfil público começará aberto.
                    </span>
                </Label>
                {isToggleSubmitting && <Loader2 className="h-4 w-4 animate-spin ml-auto" />}
            </div>
             <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <div className="space-y-4">
                        {fields.map((field, index) => (
                        <div key={field.id} className="flex items-start gap-2 p-3 rounded-lg bg-zinc-800/50">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-grow">
                                <FormField
                                    control={form.control}
                                    name={`links.${index}.title`}
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormControl>
                                                <Input placeholder="Título do Link" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name={`links.${index}.url`}
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormControl>
                                                <Input placeholder="https://..." {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0"
                                onClick={() => remove(index)}
                            >
                                <Trash2 className="w-4 h-4" />
                            </Button>
                        </div>
                        ))}
                    </div>

                     <div className="flex justify-between items-center mt-4">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => append({ title: '', url: '' })}
                        >
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Adicionar Link
                        </Button>
                        <Button type="submit" disabled={isSubmitting}>
                             {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Salvar Links
                        </Button>
                    </div>
                </form>
            </Form>
        </CardContent>
    </Card>
  );
}

export default function AdminLinksPage() {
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

        // 2. Filtro para Novos Usuários: Só redireciona se o carregamento do perfil terminou 
        // e o documento realmente não existe (null).
        if (!isUserLoading && user && !isProfileLoading && !clubProfile) {
            router.push('/admin/profile');
        }
    }, [user, isUserLoading, clubProfile, isProfileLoading, router]);

    if (isUserLoading || isProfileLoading || !user || !clubProfile) {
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
                 <LinkManagerForm clubProfile={clubProfile} />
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
