'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useFirebase, addDocumentNonBlocking } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import type { DjProfile } from '@/types';

const eventFormSchema = z.object({
  title: z.string().min(3, 'O título é muito curto').max(50, 'O título é muito longo'),
  date: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Data inválida',
  }),
  location: z.string().min(3, 'O local é muito curto'),
  description: z.string().max(280, 'A descrição é muito longa').optional(),
});

type EventFormValues = z.infer<typeof eventFormSchema>;

interface EventFormProps {
  djProfile: DjProfile;
}

export function EventForm({ djProfile }: EventFormProps) {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();

  const form = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      title: '',
      date: '',
      location: '',
      description: '',
    },
    mode: 'onChange',
  });

  function onSubmit(data: EventFormValues) {
    if (!user || !firestore) {
      toast({
        variant: 'destructive',
        title: 'Não autenticado',
        description: 'Você precisa estar logado para criar um evento.',
      });
      return;
    }
    
    const eventsCollectionRef = collection(firestore, 'events');
    addDocumentNonBlocking(eventsCollectionRef, {
        ...data,
        date: new Date(data.date).toISOString(),
        djProfileId: user.uid,
        djName: djProfile.displayName,
        djCoverPhotoUrl: djProfile.coverPhotoUrl,
    });


    toast({
      title: 'Evento Criado!',
      description: 'Seu evento foi adicionado à agenda.',
    });

    form.reset();
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Título do Evento</FormLabel>
              <FormControl>
                <Input placeholder="Sunset Party" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="date"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Data e Hora</FormLabel>
              <FormControl>
                <Input type="datetime-local" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="location"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Local</FormLabel>
              <FormControl>
                <Input placeholder="Praia Central, 123" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Descrição</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Descreva o evento..."
                  className="resize-none"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit">Adicionar Evento</Button>
      </form>
    </Form>
  );
}
