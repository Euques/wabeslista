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
import { collection, serverTimestamp } from 'firebase/firestore';
import type { DjProfile } from '@/types';

const eventFormSchema = z.object({
  title: z.string().min(3, 'O título é muito curto').max(50, 'O título é muito longo'),
  date: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Data inválida',
  }),
  venue: z.string().min(3, 'O nome do local é muito curto'),
  city: z.string().min(3, 'O nome da cidade é muito curto'),
  address: z.string().min(5, 'O endereço é muito curto'),
  genre: z.string().min(2, 'O gênero é muito curto'),
  description: z.string().max(500, 'A descrição é muito longa').optional(),
  flyerUrl: z.string().url("URL do flyer inválida").optional().or(z.literal('')),
  url: z.string().url("URL do evento inválida").optional().or(z.literal('')),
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
      venue: '',
      city: '',
      address: '',
      genre: '',
      description: '',
      flyerUrl: '',
      url: '',
    },
    mode: 'onChange',
  });

  function onSubmit(data: EventFormValues) {
    if (!user || !firestore || !djProfile) {
      toast({
        variant: 'destructive',
        title: 'Não autenticado ou perfil incompleto',
        description: 'Você precisa estar logado e ter um perfil para criar um evento.',
      });
      return;
    }

    if (!djProfile.slug) {
      toast({
        variant: 'destructive',
        title: 'Perfil Incompleto',
        description: 'Seu perfil de DJ não possui um slug. Por favor, edite seu perfil.',
      });
      return;
    }
    
    const agendaCollectionRef = collection(firestore, 'djProfiles', user.uid, 'agenda');
    addDocumentNonBlocking(agendaCollectionRef, {
        ...data,
        date: new Date(data.date), // Store as a Timestamp
        djProfileId: user.uid,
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
          name="venue"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nome do Local</FormLabel>
              <FormControl>
                <Input placeholder="Ex: Club A" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="city"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Cidade</FormLabel>
              <FormControl>
                <Input placeholder="Ex: São Paulo" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="address"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Endereço do Evento</FormLabel>
              <FormControl>
                <Input placeholder="Av. Principal, 123, Bairro" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="genre"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Gênero Musical Principal</FormLabel>
              <FormControl>
                <Input placeholder="House, Techno, Hip Hop" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="flyerUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>URL do Flyer (Opcional)</FormLabel>
              <FormControl>
                <Input placeholder="https://example.com/flyer.jpg" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="url"
          render={({ field }) => (
            <FormItem>
              <FormLabel>URL do Evento (Opcional)</FormLabel>
              <FormControl>
                <Input placeholder="https://example.com/evento" {...field} />
              </FormControl>
              <FormDescription>Link para ingressos, mais informações, etc.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Descrição (Opcional)</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Descreva o evento, line-up, etc."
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
