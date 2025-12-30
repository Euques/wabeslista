'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Globe, Loader2 } from 'lucide-react';
import { useFirestore, updateDocument } from '@/firebase';
import type { NightclubProfile } from '@/types';
import { doc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';

const domainSchema = z.object({
  customDomain: z.string().optional().or(z.literal('')),
});

type DomainFormValues = z.infer<typeof domainSchema>;

interface CustomDomainManagerProps {
  clubProfile: NightclubProfile;
}

export function CustomDomainManager({ clubProfile }: CustomDomainManagerProps) {
  const firestore = useFirestore();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<DomainFormValues>({
    resolver: zodResolver(domainSchema),
    defaultValues: {
      customDomain: clubProfile.customDomain || '',
    },
    mode: 'onChange',
  });

  const onSubmit = async (data: DomainFormValues) => {
    if (!firestore || !clubProfile.id) return;
    setIsSubmitting(true);
    
    try {
        const profileRef = doc(firestore, 'nightclubProfiles', clubProfile.id);
        await updateDocument(profileRef, { customDomain: data.customDomain });
        toast({
            title: 'Domínio Atualizado!',
            description: 'Seu domínio personalizado foi salvo com sucesso.',
        });
    } catch (error) {
        console.error("Failed to update custom domain: ", error);
        toast({
            variant: 'destructive',
            title: 'Falha ao salvar',
            description: 'Não foi possível atualizar o domínio. Tente novamente.',
        });
    } finally {
        setIsSubmitting(false);
    }
  };

  return (
    <Card className="bg-card">
        <CardHeader>
            <CardTitle className="flex items-center gap-2">
                <Globe className="w-5 h-5"/>
                Domínio Personalizado
            </CardTitle>
            <CardDescription>
                Associe seu próprio domínio ao perfil do seu clube.
            </CardDescription>
        </CardHeader>
        <CardContent>
             <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                     <FormField
                        control={form.control}
                        name="customDomain"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Seu Domínio</FormLabel>
                                <FormControl>
                                    <Input placeholder="www.seuclube.com.br" {...field} />
                                </FormControl>
                                <FormDescription>
                                  Insira seu domínio **sem** "https://" ou "http://". Antes de salvar, certifique-se de ter apontado seu domínio para o Firebase Hosting.
                                </FormDescription>
                                <FormMessage />
                            </FormItem>
                        )}
                        />
                    <div className="flex justify-end">
                        <Button type="submit" disabled={isSubmitting}>
                             {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Salvar Domínio
                        </Button>
                    </div>
                </form>
            </Form>
        </CardContent>
    </Card>
  );
}
