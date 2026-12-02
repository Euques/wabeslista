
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
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { setDocument, updateDocument, useStorage } from '@/firebase';
import { collection, doc, Timestamp, getDoc, setDoc, updateDoc, Firestore, serverTimestamp } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type { NightclubProfile, Event } from '@/types';
import { useEffect, useState, useCallback } from 'react';
import { ImageUploader } from './image-uploader';
import { Loader2, Cake, ListPlus } from 'lucide-react';
import { formatForInput, generateSlug } from '@/lib/utils';
import { ref as storageRef, uploadString, getDownloadURL } from 'firebase/storage';
import Image from 'next/image';

const eventFormSchema = z.object({
  title: z.string().min(3, 'O título é muito curto').max(50, 'O título é muito longo'),
  date: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Data inválida',
  }),
  venue: z.string().min(3, 'O nome do local é muito curto'),
  city: z.string().min(3, 'O nome da cidade é muito curto'),
  address: z.string().optional().or(z.literal('')),
  description: z.string().max(500, 'A descrição é muito longa').optional().or(z.literal('')),
  url: z.string().url("URL do evento inválida").optional().or(z.literal('')),
  birthdaysEnabled: z.boolean(),
  birthdayRules: z.string().max(500, 'A regra é muito longa').optional().or(z.literal('')),
  vipListEnabled: z.boolean(),
  vipListRules: z.string().max(500, 'A regra é muito longa').optional().or(z.literal('')),
});

type EventFormValues = z.infer<typeof eventFormSchema>;

interface EventFormProps {
  user: User;
  firestore: Firestore;
  clubProfile: NightclubProfile;
  eventToEdit?: Event | null;
  onFinished?: () => void;
}

export function EventForm({ user, firestore, clubProfile, eventToEdit, onFinished }: EventFormProps) {
  const { toast } = useToast();
  const storage = useStorage();
  const isEditing = !!eventToEdit;

  const [flyerUrl, setFlyerUrl] = useState(eventToEdit?.flyerUrl || '');
  
  const form = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      title: '',
      date: '',
      venue: '',
      city: '',
      address: '',
      description: '',
      url: '',
      birthdaysEnabled: true,
      birthdayRules: '',
      vipListEnabled: true,
      vipListRules: '',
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
        description: eventToEdit.description || '',
        url: eventToEdit.url || '',
        // Eventos antigos (sem o campo) contam como habilitados
        birthdaysEnabled: eventToEdit.birthdaysEnabled !== false,
        birthdayRules: eventToEdit.birthdayRules || '',
        // Eventos antigos (sem o campo) ficam desligados: não cria lista sem o dono pedir
        vipListEnabled: eventToEdit.vipListEnabled === true,
        vipListRules: eventToEdit.vipListRules || '',
      });
      setFlyerUrl(eventToEdit.flyerUrl || '');
    } else {
        form.reset({
          title: '',
          date: '',
          venue: clubProfile?.name || '',
          city: clubProfile?.location || '',
          address: clubProfile?.address || '',
          description: '',
          url: '',
          birthdaysEnabled: true,
          birthdayRules: '',
          vipListEnabled: true,
          vipListRules: '',
        });
        setFlyerUrl('');
    }
  }, [eventToEdit, form, clubProfile]);

 const handleFlyerUpload = useCallback((url: string | null) => {
    if (url) {
      setFlyerUrl(url);
    }
  }, []);

  async function onSubmit(data: EventFormValues) {
    if (!user || !firestore) return;
    
    const profileRef = doc(firestore, 'nightclubProfiles', user.uid);
    const freshClubProfileSnap = await getDoc(profileRef);

    if (!freshClubProfileSnap.exists() || !freshClubProfileSnap.data()?.name) {
        toast({
            variant: 'destructive',
            title: 'Perfil incompleto',
            description: 'O perfil do seu clube precisa ter um nome antes de criar eventos.',
        });
        return;
    }

    const freshClubProfile = freshClubProfileSnap.data() as NightclubProfile;
    const slug = freshClubProfile.slug || generateSlug(freshClubProfile.name);
    let finalFlyerUrl = flyerUrl;

    try {
       const agendaCollectionRef = collection(firestore, 'nightclubProfiles', user.uid, 'agenda');
      // ID definido antes de salvar: usado no flyer e na lista VIP automática
      const eventRef = isEditing && eventToEdit?.id
        ? doc(agendaCollectionRef, eventToEdit.id)
        : doc(agendaCollectionRef);
      const eventId = eventRef.id;

      // Only upload if flyerUrl is a new data URI
      if (flyerUrl && flyerUrl.startsWith('data:image')) {
        if (!storage) throw new Error("Serviço de Storage não está disponível.");
        const filePath = `clubes/${user.uid}/events/${eventId}/flyer.webp`;
        const fileRef = storageRef(storage, filePath);
        
        await uploadString(fileRef, flyerUrl, 'data_url');
        finalFlyerUrl = await getDownloadURL(fileRef);
      }

      const eventData: Omit<Event, 'id'> = {
          title: data.title || '',
          date: Timestamp.fromDate(new Date(data.date)),
          venue: data.venue || '',
          city: data.city || '',
          address: data.address || '',
          description: data.description || '',
          flyerUrl: finalFlyerUrl || '',
          url: data.url || '',
          birthdaysEnabled: data.birthdaysEnabled,
          birthdayRules: (data.birthdayRules || '').trim(),
          vipListEnabled: data.vipListEnabled,
          vipListRules: (data.vipListRules || '').trim(),
          vipListId: eventToEdit?.vipListId ?? null,
          // Denormalized club data
          clubProfileId: user.uid,
          clubName: freshClubProfile.name,
          clubSlug: slug,
          clubCustomDomain: freshClubProfile.customDomain || '',
          clubProfilePictureUrl: freshClubProfile.profilePictureUrl || '',
          clubIsVerified: freshClubProfile.verified || false,
          lastUpdatedAt: serverTimestamp(),
      };

      await setDocument(eventRef, eventData, { merge: true });

      // Lista VIP automática: cria na primeira vez, depois só reabre/encerra e atualiza a regra
      const vipRules = (data.vipListRules || '').trim();
      const listsRef = collection(eventRef, 'guestLists');
      const existingVipRef = eventToEdit?.vipListId ? doc(listsRef, eventToEdit.vipListId) : null;
      const existingVip = existingVipRef ? await getDoc(existingVipRef) : null;
      if (existingVipRef && existingVip?.exists()) {
          await updateDoc(existingVipRef, data.vipListEnabled
              ? { isActive: true, rules: vipRules }
              : { isActive: false, rules: vipRules });
      } else if (data.vipListEnabled) {
          const vipRef = doc(listsRef);
          await setDoc(vipRef, {
              title: 'Lista VIP',
              isActive: true,
              isPublic: true,
              createdAt: serverTimestamp(),
              guestCount: 0,
              maxGuests: null,
              closesAt: null,
              type: 'standard',
              autoVip: true,
              rules: vipRules,
          });
          await updateDoc(eventRef, { vipListId: vipRef.id });
      }

      toast(isEditing
          ? { title: 'Evento Atualizado!', description: 'As informações do evento foram salvas.' }
          : { title: 'Evento Criado!', description: data.vipListEnabled ? 'Evento adicionado à agenda com a Lista VIP pronta.' : 'Seu evento foi adicionado à agenda.' });

      // Update lastEventUpdate on Club Profile
      await updateDocument(profileRef, { lastEventUpdate: serverTimestamp() });
      
      form.reset();
      setFlyerUrl('');
      onFinished?.();
    } catch(e) {
        console.error(e);
        toast({
            variant: 'destructive',
            title: 'Falha ao salvar',
            description: 'Não foi possível salvar os detalhes do evento. Tente novamente.',
        });
    }
  }

  if (!clubProfile?.id) {
      return (
        <div className="flex items-center justify-center p-8 rounded-lg bg-card border border-border">
            <Loader2 className="animate-spin w-6 h-6 mr-3 text-muted-foreground" />
            <span className="text-muted-foreground">Carregando dados do perfil...</span>
        </div>
      );
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className={[
          'space-y-8',
          // Campos sem contorno, no tom dos accordions do perfil, um pouco mais claro
          '[&_input]:h-12 [&_input]:rounded-xl [&_input]:border-0 [&_input]:bg-[hsl(240_3.8%_16%)] [&_input]:text-white [&_input]:placeholder:text-zinc-500',
          '[&_textarea]:rounded-xl [&_textarea]:border-0 [&_textarea]:bg-[hsl(240_3.8%_16%)] [&_textarea]:text-white [&_textarea]:placeholder:text-zinc-500',
          '[&_input:focus-visible]:ring-1 [&_input:focus-visible]:ring-white/50 [&_input:focus-visible]:ring-offset-0 [&_textarea:focus-visible]:ring-1 [&_textarea:focus-visible]:ring-white/50 [&_textarea:focus-visible]:ring-offset-0',
          // Rótulos e textos de ajuda mais legíveis
          '[&_input]:[color-scheme:dark] [&_label]:text-zinc-100',
          // Botões (ex.: enviar flyer) brancos
          '[&_label.cursor-pointer]:bg-white [&_label.cursor-pointer]:text-black [&_label.cursor-pointer]:hover:bg-zinc-200 [&_label.cursor-pointer]:rounded-full',
        ].join(' ')}
      >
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
              <FormDescription>Se o evento for no seu clube, repita o nome aqui.</FormDescription>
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
              <FormLabel>Endereço do Evento (Opcional)</FormLabel>
              <FormControl>
                <Input placeholder="Av. Principal, 123, Bairro" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
       
        <div className="rounded-2xl bg-[hsl(240_3.8%_12%)] p-4 space-y-4">
            <FormItem>
                <FormLabel>Flyer do Evento (Opcional)</FormLabel>
                 {flyerUrl && (
                    <div className="mt-4 mb-4 relative w-full aspect-[1/1] max-w-sm mx-auto rounded-md overflow-hidden bg-muted">
                        <Image 
                            src={flyerUrl} 
                            alt="Preview do Flyer" 
                            layout="fill" 
                            objectFit="contain" 
                        />
                    </div>
                )}
                <FormControl>
                    <ImageUploader 
                        onUploadComplete={handleFlyerUpload} 
                        cropEnabled={false}
                        initialImageUrl={flyerUrl}
                    />
                </FormControl>
                 <FormDescription>
                    O flyer será enviado sem recorte.
                </FormDescription>
            </FormItem>
        </div>
        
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
        {/* Aniversariantes */}
        <div className="rounded-2xl bg-[hsl(240_3.8%_12%)] p-4 space-y-4">
          <FormField
            control={form.control}
            name="birthdaysEnabled"
            render={({ field }) => (
              <FormItem className="flex items-start justify-between gap-4 space-y-0">
                <div className="space-y-1">
                  <FormLabel className="flex items-center gap-2 text-base">
                    <Cake className="h-4 w-4 text-pink-400" /> Aniversariantes
                  </FormLabel>
                  <FormDescription>
                    {field.value
                      ? 'Clientes podem criar a própria lista de aniversário para esta festa.'
                      : 'Desligado: o botão "Comemorar aniversário" não aparece para esta festa.'}
                  </FormDescription>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} className="data-[state=checked]:bg-white data-[state=unchecked]:bg-zinc-700" />
                </FormControl>
              </FormItem>
            )}
          />
          {form.watch('birthdaysEnabled') && (
            <FormField
              control={form.control}
              name="birthdayRules"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Regra do aniversariante (Opcional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Ex: Com 10 convidados o aniversariante ganha 1 garrafa de espumante. Com 20, ganha camarote."
                      className="resize-none"
                      rows={3}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>Aparece para o cliente na hora de criar a lista e na página da lista dele.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
        </div>

        {/* Lista VIP */}
        <div className="rounded-2xl bg-[hsl(240_3.8%_12%)] p-4 space-y-4">
          <FormField
            control={form.control}
            name="vipListEnabled"
            render={({ field }) => (
              <FormItem className="flex items-start justify-between gap-4 space-y-0">
                <div className="space-y-1">
                  <FormLabel className="flex items-center gap-2 text-base">
                    <ListPlus className="h-4 w-4 text-white" /> Lista VIP
                  </FormLabel>
                  <FormDescription>
                    {field.value
                      ? 'Cria automaticamente a "Lista VIP" pública desta festa, sem limite de nomes.'
                      : eventToEdit?.vipListId
                        ? 'Desligado: a Lista VIP fica encerrada (os nomes já enviados continuam salvos).'
                        : 'Desligado: nenhuma lista é criada automaticamente.'}
                  </FormDescription>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} className="data-[state=checked]:bg-white data-[state=unchecked]:bg-zinc-700" />
                </FormControl>
              </FormItem>
            )}
          />
          {form.watch('vipListEnabled') && (
            <FormField
              control={form.control}
              name="vipListRules"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Regra da lista VIP (Opcional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Ex: Nomes na lista têm entrada free até 00h. Depois, R$ 30."
                      className="resize-none"
                      rows={3}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>Aparece embaixo do botão da lista na página do evento e na página da lista.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
        </div>

        <Button
          type="submit"
          disabled={form.formState.isSubmitting}
          className="h-12 w-full rounded-full bg-white text-black font-black uppercase tracking-[0.14em] text-xs hover:bg-zinc-200"
        >
            {(form.formState.isSubmitting) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isEditing ? "Salvar Alterações" : "Adicionar Evento"}
        </Button>
      </form>
    </Form>
  );
}
