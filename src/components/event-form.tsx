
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
import { setDocument, updateDocument, useStorage, useCollection, useMemoFirebase } from '@/firebase';
import { collection, doc, Timestamp, getDoc, setDoc, updateDoc, Firestore, serverTimestamp, deleteField } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type { NightclubProfile, Event, ClubProducer } from '@/types';
import { useEffect, useState, useCallback, useMemo } from 'react';
import { ImageUploader } from './image-uploader';
import { Loader2, Cake, ListPlus, BellRing, Disc3 } from 'lucide-react';
import { formatEventDateBRT, formatForInput, generateSlug, getEventEnd } from '@/lib/utils';
import { draftsToLots, lotsToDrafts, TicketLotsEditor, type LotDraft } from './ticket-lots-editor';
import { isPlatformSuperAdmin } from '@/lib/super-admin';
import { getAuth } from 'firebase/auth';
import { clubSiteUrl, eventPushImage, eventPushUrl, pushResultText, sendClubPush } from '@/lib/push-send';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ref as storageRef, uploadString, getDownloadURL } from 'firebase/storage';
import Image from 'next/image';
import { RemoveButton } from './card-controls';

const baseEventFormSchema = z.object({
  title: z.string().min(3, 'O título é muito curto').max(50, 'O título é muito longo'),
  date: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Data inválida',
  }),
  subtitle: z.string().max(60, 'O subtítulo é muito longo').optional().or(z.literal('')),
  venue: z.string(),
  address: z.string().optional().or(z.literal('')),
  description: z.string().max(500, 'A descrição é muito longa').optional().or(z.literal('')),
  url: z.string().url("URL do evento inválida").optional().or(z.literal('')),
  birthdaysEnabled: z.boolean(),
  birthdayRules: z.string().max(500, 'A regra é muito longa').optional().or(z.literal('')),
  vipListEnabled: z.boolean(),
  vipListRules: z.string().max(500, 'A regra é muito longa').optional().or(z.literal('')),
  /** Hora de término "HH:mm" (antes do início = madrugada do dia seguinte) */
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Informe a hora de término'),
});

/**
 * Término do evento a partir do início ("yyyy-MM-ddTHH:mm") e da hora de término ("HH:mm").
 * Hora de término igual ou antes da de início = madrugada do dia seguinte.
 */
function computeEventEnd(start: string, endTime: string): Date | null {
  const startDate = new Date(start);
  if (isNaN(startDate.getTime()) || !/^\d{2}:\d{2}$/.test(endTime)) return null;
  const end = new Date(`${start.slice(0, 10)}T${endTime}`);
  if (end.getTime() <= startDate.getTime()) end.setDate(end.getDate() + 1);
  return end;
}

type EventFormValues = z.infer<typeof baseEventFormSchema>;

/** Perfil sem endereço: o nome do local é obrigatório (é o que aparece nos cards). */
function buildEventFormSchema(venueRequired: boolean) {
  return baseEventFormSchema.superRefine((data, ctx) => {
    if (venueRequired && data.venue.trim().length < 3) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['venue'], message: 'Informe o nome do local' });
    }
  });
}

/** Explica quando o evento termina (ex.: "Termina sáb., 07/12 às 04:00 · 6h de festa"). */
function EventEndHint({ start, endTime }: { start: string; endTime: string }) {
  const end = computeEventEnd(start, endTime);
  const startDate = new Date(start);
  if (!end || isNaN(startDate.getTime())) {
    return <p className="text-sm text-muted-foreground">O evento sai da agenda no horário de término.</p>;
  }
  const minutes = Math.round((end.getTime() - startDate.getTime()) / 60000);
  const duration = `${Math.floor(minutes / 60)}h${minutes % 60 ? String(minutes % 60).padStart(2, '0') : ''}`;
  const nextDay = end.getDate() !== startDate.getDate();
  return (
    <p className="text-sm text-muted-foreground">
      Termina {nextDay ? 'na madrugada de ' : ''}{format(end, "EEE, dd/MM 'às' HH:mm", { locale: ptBR })} · {duration} de festa. O evento sai da agenda nesse horário.
    </p>
  );
}

interface EventFormProps {
  user: User;
  firestore: Firestore;
  clubProfile: NightclubProfile;
  eventToEdit?: Event | null;
  onFinished?: () => void;
  /** Excluir o evento (aparece no fim do formulário, só ao editar) */
  onDelete?: () => void;
  /** Área do produtor: o evento fica marcado como dele (sem notificação para os clientes da casa) */
  producer?: { uid: string; name: string } | null;
}

export function EventForm({ user, firestore, clubProfile, eventToEdit, onFinished, onDelete, producer }: EventFormProps) {
  const { toast } = useToast();
  const storage = useStorage();
  // Casa do evento (a conta pode administrar outra casa que não a dela)
  const clubId = clubProfile?.id || user.uid;
  const isEditing = !!eventToEdit;
  // Festa nova: avisa quem ativou as notificações do clube (dá para desligar antes de salvar)
  const [notifyClients, setNotifyClients] = useState(!producer);

  // Venda de ingressos: em construção, só o super admin liga (depois vai para o dono da casa)
  const [canSellTickets, setCanSellTickets] = useState(false);
  const [ticketSales, setTicketSales] = useState(eventToEdit?.ticketSales === true);
  const [ticketLots, setTicketLots] = useState<LotDraft[]>(() => lotsToDrafts(eventToEdit?.ticketLots));
  useEffect(() => {
      // A agenda do super admin passa um "user" com o uid da casa: vale quem está logado de verdade
      const me = firestore ? getAuth(firestore.app).currentUser : null;
      if (me && firestore && !producer) isPlatformSuperAdmin(firestore, me).then(setCanSellTickets);
  }, [firestore, producer]);
  useEffect(() => {
      setTicketSales(eventToEdit?.ticketSales === true);
      setTicketLots(lotsToDrafts(eventToEdit?.ticketLots));
  }, [eventToEdit]);

  // Painel da casa: de qual produtor é o evento (vazio = da casa)
  const producersQuery = useMemoFirebase(
    () => (producer || !firestore ? null : collection(firestore, 'nightclubProfiles', clubId, 'producers')),
    [producer, firestore, clubId],
  );
  const { data: producers } = useCollection<ClubProducer>(producersQuery);
  const [assignedProducer, setAssignedProducer] = useState(eventToEdit?.producerUid || '');

  const [flyerUrl, setFlyerUrl] = useState(eventToEdit?.flyerUrl || '');
  const venueRequired = !clubProfile?.address?.trim();
  const eventFormSchema = useMemo(() => buildEventFormSchema(venueRequired), [venueRequired]);

  const form = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      title: '',
      subtitle: '',
      date: '',
      venue: '',
      address: '',
      description: '',
      url: '',
      birthdaysEnabled: true,
      birthdayRules: '',
      vipListEnabled: true,
      vipListRules: '',
      endTime: '',
    },
    mode: 'onChange',
  });

  useEffect(() => {
    if (eventToEdit) {
      form.reset({
        title: eventToEdit.title || '',
        subtitle: eventToEdit.subtitle || '',
        date: eventToEdit.date ? formatForInput(eventToEdit.date) : '',
        venue: eventToEdit.venue || '',
        address: eventToEdit.address || '',
        description: eventToEdit.description || '',
        url: eventToEdit.url || '',
        // Eventos antigos (sem o campo) contam como habilitados
        birthdaysEnabled: eventToEdit.birthdaysEnabled !== false,
        birthdayRules: eventToEdit.birthdayRules || '',
        // Eventos antigos (sem o campo) ficam desligados: não cria lista sem o dono pedir
        vipListEnabled: eventToEdit.vipListEnabled === true,
        vipListRules: eventToEdit.vipListRules || '',
        // Eventos antigos (sem término): sugere início + 5h, que era a regra usada até aqui
        endTime: (() => { const end = getEventEnd(eventToEdit); return end ? format(end, 'HH:mm') : ''; })(),
      });
      setFlyerUrl(eventToEdit.flyerUrl || '');
    } else {
        form.reset({
          title: '',
          subtitle: '',
          date: '',
          venue: clubProfile?.name || '',
          address: clubProfile?.address || '',
          description: '',
          url: '',
          birthdaysEnabled: true,
          birthdayRules: '',
          vipListEnabled: true,
          vipListRules: '',
          endTime: '',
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
    
    // Lotes: confere antes de salvar qualquer coisa
    const lotsResult = canSellTickets ? draftsToLots(ticketLots) : { lots: [] };
    if (canSellTickets && ticketSales && (lotsResult.error || !lotsResult.lots.length)) {
        toast({ variant: 'destructive', title: 'Confira os lotes', description: lotsResult.error || 'Crie pelo menos um lote para vender ingressos.' });
        return;
    }

    const profileRef = doc(firestore, 'nightclubProfiles', clubId);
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
       const agendaCollectionRef = collection(firestore, 'nightclubProfiles', clubId, 'agenda');
      // ID definido antes de salvar: usado no flyer e na lista VIP automática
      const eventRef = isEditing && eventToEdit?.id
        ? doc(agendaCollectionRef, eventToEdit.id)
        : doc(agendaCollectionRef);
      const eventId = eventRef.id;

      // Only upload if flyerUrl is a new data URI
      if (flyerUrl && flyerUrl.startsWith('data:image')) {
        if (!storage) throw new Error("Serviço de Storage não está disponível.");
        const filePath = `clubes/${clubId}/events/${eventId}/flyer.webp`;
        const fileRef = storageRef(storage, filePath);
        
        await uploadString(fileRef, flyerUrl, 'data_url');
        finalFlyerUrl = await getDownloadURL(fileRef);
      }

      const eventData: Omit<Event, 'id'> = {
          title: data.title || '',
          date: Timestamp.fromDate(new Date(data.date)),
          // O evento some da agenda exatamente no término
          endDate: Timestamp.fromDate(computeEventEnd(data.date, data.endTime)!),
          subtitle: (data.subtitle || '').trim(),
          venue: data.venue || '',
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
          clubProfileId: clubId,
          clubName: freshClubProfile.name,
          clubSlug: slug,
          clubCustomDomain: freshClubProfile.customDomain || '',
          clubProfilePictureUrl: freshClubProfile.profilePictureUrl || '',
          clubIsVerified: freshClubProfile.verified || false,
          clubAddress: (freshClubProfile.address || '').trim(),
          lastUpdatedAt: serverTimestamp(),
      };
      // Dono do evento: o produtor que criou, ou o escolhido pela casa (vazio = evento da casa)
      const owner = eventData as unknown as Record<string, unknown>;
      if (producer) {
          if (!isEditing) { owner.producerUid = producer.uid; owner.producerName = producer.name.slice(0, 60); }
      } else if (assignedProducer) {
          const p = producers?.find(x => x.uid === assignedProducer || x.id === assignedProducer);
          owner.producerUid = assignedProducer;
          owner.producerName = (p?.name || p?.email || eventToEdit?.producerName || 'Produtor').slice(0, 60);
      } else if (eventToEdit?.producerUid) {
          owner.producerUid = deleteField();
          owner.producerName = deleteField();
      }

      if (canSellTickets) {
          owner.ticketSales = ticketSales;
          owner.ticketLots = lotsResult.lots;
      }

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

      // Notificação automática da festa nova (não segura o formulário: o resultado vem num aviso)
      if (!isEditing && notifyClients && !producer) {
          const club = { ...freshClubProfile, id: clubId };
          const site = clubSiteUrl(club);
          sendClubPush(firestore, user, club, {
              title: `Nova festa: ${eventData.title}`.slice(0, 80),
              body: [formatEventDateBRT(eventData.date), data.vipListEnabled ? 'Lista VIP aberta' : ''].filter(Boolean).join(' · '),
              url: eventPushUrl(site, { id: eventId, title: eventData.title, date: eventData.date }),
              image: eventPushImage(site, eventId),
              tag: `festa-${eventId}`,
          })
              .then(result => { if (!('error' in result && result.error === 'none')) toast({ title: pushResultText(result) }); })
              .catch(err => {
                  // O motivo fica no console e no aviso, para dar para descobrir o que houve
                  console.error('Notificação da festa:', err);
                  const detail = String((err as { code?: string; message?: string })?.code || (err as Error)?.message || '').slice(0, 120);
                  toast({ variant: 'destructive', title: 'A notificação da festa não foi enviada', description: detail ? `Tente de novo pela tela Notificações. (${detail})` : 'Tente de novo pela tela Notificações.' });
              });
      }
      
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
        <div className="flex items-center justify-center p-8 rounded-lg bg-card">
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
          // Campos seguem o padrão global (sem contorno, cinza claro); aqui só a altura e os rótulos
          '[&_input]:h-12 [&_label]:text-zinc-100',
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
          name="subtitle"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Subtítulo (Opcional)</FormLabel>
              <FormControl>
                <Input placeholder="Ex: Pagode e funk · Chegue cedo" maxLength={60} {...field} />
              </FormControl>
              <FormDescription>
                Aparece abaixo do título nos cards: gênero, cidade, uma chamada… Logo abaixo, os cards mostram se a festa tem VIP e Ingresso.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        {/* Início (data e hora) e término (hora): o evento some da agenda no término */}
        <div className="space-y-2">
          <div className="grid grid-cols-[1fr_8rem] gap-3">
            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Início</FormLabel>
                  <FormControl>
                    <Input type="datetime-local" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="endTime"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Término</FormLabel>
                  <FormControl>
                    <Input type="time" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <EventEndHint start={form.watch('date')} endTime={form.watch('endTime')} />
        </div>
        <FormField
          control={form.control}
          name="venue"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{venueRequired ? 'Nome do Local' : 'Nome do Local (Opcional)'}</FormLabel>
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
       
        <div className="rounded-2xl bg-card p-4 space-y-4">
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
                        preset="flyer"
                        initialImageUrl={flyerUrl}
                    />
                </FormControl>
                 <FormDescription>
                    O flyer vai inteiro, sem recorte, já otimizado para carregar rápido.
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
        <div className="rounded-2xl bg-card p-4 space-y-4">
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
        <div className="rounded-2xl bg-card p-4 space-y-4">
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

        {/* Painel da casa: passar o evento para um produtor (ou de volta para a casa) */}
        {!producer && ((producers && producers.length > 0) || eventToEdit?.producerUid) && (
          <div className="space-y-2 rounded-2xl bg-card p-4">
            <label htmlFor="event-producer" className="flex items-center gap-2 text-base font-medium">
              <Disc3 className="h-4 w-4 text-white" /> Produtor do evento
            </label>
            <select
              id="event-producer"
              value={assignedProducer}
              onChange={e => setAssignedProducer(e.target.value)}
              className="h-12 w-full rounded-xl border border-white/10 bg-black px-3 text-sm text-white"
            >
              <option value="">Da casa (sem produtor)</option>
              {(producers || []).map(p => (
                <option key={p.id} value={p.uid || p.id}>{p.name || p.email || 'Produtor'}</option>
              ))}
              {eventToEdit?.producerUid && !(producers || []).some(p => (p.uid || p.id) === eventToEdit.producerUid) && (
                <option value={eventToEdit.producerUid}>{eventToEdit.producerName || 'Produtor'} (saiu da casa)</option>
              )}
            </select>
            <p className="text-sm text-muted-foreground">O produtor vê e edita este evento, as listas e a portaria dele.</p>
          </div>
        )}

        {canSellTickets && (
          <TicketLotsEditor enabled={ticketSales} onEnabledChange={setTicketSales} lots={ticketLots} onLotsChange={setTicketLots} />
        )}

        {/* Festa nova: notificação para os clientes */}
        {!isEditing && !producer && (
          <div className="flex items-start justify-between gap-4 rounded-2xl bg-card p-4">
            <div className="space-y-1">
              <p className="flex items-center gap-2 text-base font-medium">
                <BellRing className="h-4 w-4 text-white" /> Notificar os clientes
              </p>
              <p className="text-sm text-muted-foreground">
                {notifyClients
                  ? 'Ao adicionar, quem ativou as notificações do clube recebe a festa no celular, com o flyer.'
                  : 'Desligado: a festa entra na agenda sem notificação.'}
              </p>
            </div>
            <Switch checked={notifyClients} onCheckedChange={setNotifyClients} className="data-[state=checked]:bg-white data-[state=unchecked]:bg-zinc-700" />
          </div>
        )}

        <Button
          type="submit"
          disabled={form.formState.isSubmitting}
          className="h-12 w-full rounded-full bg-white text-black font-black uppercase tracking-[0.06em] text-xs hover:bg-zinc-200"
        >
            {(form.formState.isSubmitting) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isEditing ? "Salvar Alterações" : "Adicionar Evento"}
        </Button>
        {isEditing && onDelete && (
          <RemoveButton label="Excluir evento" disabled={form.formState.isSubmitting} onClick={onDelete} />
        )}
      </form>
    </Form>
  );
}
