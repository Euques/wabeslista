'use client';

import React, { useState } from 'react';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PlusCircle, Trash2, Link as LinkIcon, Loader2 } from 'lucide-react';
import { useFirestore, updateDocument } from '@/firebase';
import type { NightclubProfile } from '@/types';
import { doc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';

const linkSchema = z.object({
    title: z.string().min(1, 'O título é obrigatório.').max(50, 'Título muito longo.'),
    url: z.string().url('URL inválida.'),
});

const formSchema = z.object({
  links: z.array(linkSchema),
});

type LinkFormValues = z.infer<typeof formSchema>;

interface LinkManagerProps {
  clubProfile: NightclubProfile;
}

export function LinkManager({ clubProfile }: LinkManagerProps) {
  const firestore = useFirestore();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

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
