'use client';
import { useForm, Controller } from 'react-hook-form';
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
import { useFirebase, addDocumentNonBlocking, setDocumentNonBlocking } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import type { DjProfile, Event } from '@/types';
import { useEffect } from 'react';
import { ImageUploader } from './image-uploader';
import { Loader2 } from 'lucide-react';
import { formatForInput } from '@/lib/utils';

const eventFormSchema = z.object({
  title: z.string().min(3, 'O título é muito curto').max(50, 'O título é muito longo'),
  date: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Data inválida',
  }),
  venue: z.string().min(3, 'O nome do local é muito curto'),
  city: z.string().min(3, 'O nome da cidade é muito curto'),
  address: z.string().min(5, 'O endereço é muito curto'),
  genre: z.string().min(2, 'O gênero é muito curto'),
  description: z.string().max(500, 'A descrição é muito longa').optional().or(z.literal('')),
  flyerUrl: z.string().url("URL do flyer inválida").optional().or(z.literal('')),
  url: z.string().url("URL do evento inválida").optional().or(z.literal('')),
});

type EventFormValues = z.infer<typeof eventFormSchema>;

interface EventFormProps {
  djProfile: DjProfile;
  eventToEdit?: Event | null;
  onFinished?: () => void;
}

export function EventForm({ djProfile, eventToEdit, onFinished }: EventFormProps) {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();
  const isEditing = !!eventToEdit;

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

  useEffect(() => {
    if (eventToEdit) {
      form.reset({
        title: eventToEdit.title || '',
        date: eventToEdit.date ? formatForInput(eventToEdit.date) : '',
        venue: eventToEdit.venue || '',
        city: eventToEdit.city || '',
        address: eventToEdit.address || '',
        genre: eventToEdit.genre || '',
        description: eventToEdit.description || '',
        flyerUrl: eventToEdit.flyerUrl || '',
        url: eventToEdit.url || '',
      });
    } else {
        form.reset({
          title: '',
          date: '',
          venue: '',
          city: '',
          address: '',
          genre: '',
          description: '',
          flyerUrl: '',
          url: '',
        });
    }
  }, [eventToEdit, form]);

  function onSubmit(data: EventFormValues) {
    if (!user || !firestore || !djProfile?.id || !djProfile.slug) {
      toast({
        variant: 'destructive',
        title: 'Não autenticado ou perfil incompleto',
        description: 'Você precisa estar logado e ter um perfil completo para gerenciar eventos.',
      });
      return;
    }

    const eventData: Omit<Event, 'id'> = {
        title: data.title || '',
        date: new Date(data.date),
        venue: data.venue || '',
        city: data.city || '',
        address: data.address || '',
        genre: data.genre || '',
        description: data.description || '',
        flyerUrl: data.flyerUrl || '',
        url: data.url || '',
        djProfileId: djProfile.id,
        djName: djProfile.name,
        djSlug: djProfile.slug,
        djProfilePictureUrl: djProfile.profilePictureUrl,
    };

    if (isEditing && eventToEdit?.id) {
        const eventRef = doc(firestore, 'djProfiles', user.uid, 'agenda', eventToEdit.id);
        setDocumentNonBlocking(eventRef, eventData, { merge: true });
        toast({
          title: 'Evento Atualizado!',
          description: 'Seu evento foi atualizado com sucesso.',
        });
    } else {
        const agendaCollectionRef = collection(firestore, 'djProfiles', user.uid, 'agenda');
        addDocumentNonBlocking(agendaCollectionRef, eventData);
        toast({
          title: 'Evento Criado!',
          description: 'Seu evento foi adicionado à agenda.',
        });
    }
    
    form.reset();
    onFinished?.();
  }

  if (!djProfile?.id) {
      return (
        <div className="flex items-center justify-center p-8 rounded-lg bg-zinc-900 border border-zinc-800">
            <Loader2 className="animate-spin w-6 h-6 mr-3 text-muted-foreground" />
            <span className="text-muted-foreground">Carregando dados do perfil...</span>
        </div>
      );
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

        <Controller
            control={form.control}
            name="flyerUrl"
            render={({ field: { onChange, value } }) => (
                <FormItem>
                    <FormLabel>Flyer do Evento</FormLabel>
                    <FormControl>
                        <ImageUploader 
                            onUploadComplete={onChange} 
                            storagePath={`djs/${djProfile.id}/flyers/`}
                            fileName="flyer.webp"
                            initialImageUrl={value}
                        />
                    </FormControl>
                    <FormDescription>
                        Faça o upload da imagem do flyer. Recomendamos 1080x1350px.
                    </FormDescription>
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
        <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isEditing ? "Salvar Alterações" : "Adicionar Evento"}
        </Button>
      </form>
    </Form>
  );
}
