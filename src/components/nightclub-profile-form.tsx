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
import { setDocument, updateDocument, useStorage } from '@/firebase';
import { deleteStoredImage } from '@/lib/storage-cleanup';
import { collection, doc, getDocs, query, where, type Firestore, serverTimestamp } from 'firebase/firestore';
import type { NightclubProfile } from '@/types';
import { parseGeo } from '@/lib/club-contact';
import { useRouter } from 'next/navigation';
import { Loader2, CheckCircle2, Share2, Store, Image as ImageIcon, AlertCircle, Info, LocateFixed, Trash2, type LucideIcon } from 'lucide-react';
import { ImageUploader } from './image-uploader';
import { AppLogoWarning } from '@/components/club/club-app';
import type { User } from 'firebase/auth';
import { useState, useEffect } from 'react';
import { generateSlug, cn, RESERVED_SLUGS } from '@/lib/utils';
import { useDebounceEffect } from '@/components/useDebounceEffect';
import Image from 'next/image';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';

/** Título de cada seção do formulário: ícone branco, nome e uma linha explicando. */
function SectionHeader({ icon: Icon, title, description }: { icon: LucideIcon; title: string; description: string }) {
  return (
    <div className="flex items-center gap-3 px-2">
      <div className="rounded-lg bg-white/10 p-2">
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div>
        <h3 className="text-lg font-bold uppercase leading-none tracking-tight text-white">{title}</h3>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

const createProfileFormSchema = (firestore: Firestore, userId: string, isEditing: boolean) => z.object({
  name: z
    .string()
    .min(2, {
      message: 'O nome deve ter pelo menos 2 caracteres.',
    })
    .max(50, {
      message: 'O nome não deve ter mais de 50 caracteres.',
    }),
  slug: z.string().min(3, "O slug deve ter pelo menos 3 caracteres.")
    // Endereços da plataforma (ex.: /admin, /eventos) não podem virar perfil de clube
    .refine(slug => !RESERVED_SLUGS.includes(generateSlug(slug)), "Este endereço é reservado. Escolha outro.")
    .refine(async (slug) => {
        if (!slug) return true;
        const sanitizedSlug = generateSlug(slug);
        const q = query(collection(firestore, 'nightclubProfiles'), where('slug', '==', sanitizedSlug));
        const snapshot = await getDocs(q);
        // Se estiver editando, permite o próprio slug. Se for novo, o slug não pode existir.
        return snapshot.empty || (isEditing && snapshot.docs[0].id === userId);
    }, 'Este endereço já está em uso. Tente outro.'),
  bio: z.string().max(500, "A biografia é muito longa.").optional().or(z.literal('')),
  address: z.string().optional().or(z.literal('')),
  tags: z.string().optional().or(z.literal('')),
  location: isEditing 
    ? z.string().min(1, 'A cidade é obrigatória.') 
    : z.string().optional().or(z.literal('')),
  whatsapp: isEditing 
    ? z.string().min(10, 'O número deve ter no mínimo 10 dígitos.').regex(/^\d+$/, 'Apenas números são permitidos.')
    : z.string().optional().or(z.literal('')),
  phone: z.string().optional().or(z.literal('')),
  contactEmail: z.string().trim().email('E-mail inválido.').optional().or(z.literal('')),
  geo: z.string().refine(v => !v.trim() || !!parseGeo(v), 'Use o formato -23.53605, -46.30863').optional(),
  shareMessage: z.string().max(300, 'Texto muito longo.').optional().or(z.literal('')),
  instagram: z.string().url({ message: "URL do Instagram inválida." }).optional().or(z.literal('')),
  facebook: z.string().url({ message: "URL do Facebook inválida." }).optional().or(z.literal('')),
  tiktok: z.string().url({ message: "URL do TikTok inválida." }).optional().or(z.literal('')),
  spotify: z.string().url({ message: "URL do Spotify inválida." }).optional().or(z.literal('')),
  soundcloud: z.string().url({ message: "URL do SoundCloud inválida." }).optional().or(z.literal('')),
  twitter: z.string().url({ message: "URL do Twitter/X inválida." }).optional().or(z.literal('')),
  youtube: z.string().url({ message: "URL do YouTube inválida." }).optional().or(z.literal('')),
});

type ProfileFormValues = z.infer<ReturnType<typeof createProfileFormSchema>>;

interface NightclubProfileFormProps {
    user: User;
    currentUser?: User;
    clubProfile: NightclubProfile | null;
    firestore: Firestore;
    isEditing?: boolean;
    onImageUpload?: (imageDataUri: string | null, imageType: 'profile' | 'cover' | 'header') => Promise<string | null>;
}

export function NightclubProfileForm({ user, currentUser, clubProfile, firestore, isEditing = false, onImageUpload }: NightclubProfileFormProps) {
  const { toast } = useToast();
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Casa do formulário: a que está sendo editada, ou (cadastro novo) a da própria conta
  const clubId = clubProfile?.id || user.uid;
  const profileFormSchema = createProfileFormSchema(firestore, clubId, isEditing);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: '',
      slug: '',
      bio: '',
      address: '',
      tags: '',
      location: '',
      whatsapp: '',
      phone: '',
      contactEmail: '',
      geo: '',
      shareMessage: '',
      instagram: '',
      facebook: '',
      tiktok: '',
      spotify: '',
      soundcloud: '',
      twitter: '',
      youtube: '',
    },
    mode: 'onChange',
  });
  
  const { formState, handleSubmit, reset } = form;
  const isSlugValid = !formState.errors.slug && formState.dirtyFields.slug;

  useEffect(() => {
    if (clubProfile) {
      reset({
        name: clubProfile.name || '',
        slug: clubProfile.slug || '',
        bio: clubProfile.bio || '',
        address: clubProfile.address || '',
        tags: clubProfile.tags?.join(', ') || '',
        location: clubProfile.location || '',
        whatsapp: clubProfile.whatsapp || '',
        phone: clubProfile.phone || '',
        contactEmail: clubProfile.contactEmail || '',
        geo: clubProfile.geo ? `${clubProfile.geo.lat}, ${clubProfile.geo.lng}` : '',
        shareMessage: clubProfile.shareMessage || '',
        instagram: clubProfile.socials?.instagram || '',
        facebook: clubProfile.socials?.facebook || '',
        tiktok: clubProfile.socials?.tiktok || '',
        spotify: clubProfile.socials?.spotify || '',
        soundcloud: clubProfile.socials?.soundcloud || '',
        twitter: clubProfile.socials?.twitter || '',
        youtube: clubProfile.socials?.youtube || '',
      });
      setIsSlugManuallyEdited(!!clubProfile.slug);
    }
  }, [clubProfile, reset]);
  
  const nameValue = form.watch('name');

  useDebounceEffect(() => {
    if (!isSlugManuallyEdited && nameValue && !isEditing) {
        const newSlug = generateSlug(nameValue);
        form.setValue('slug', newSlug, { shouldValidate: true });
    }
  }, 500, [nameValue, isSlugManuallyEdited, form, isEditing]);

  // Ponto da casa pela localização do aparelho (o dono precisa estar nela)
  const markMyLocation = () => {
    if (!navigator.geolocation) { toast({ variant: 'destructive', title: 'Este aparelho não informa a localização' }); return; }
    navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
            form.setValue('geo', `${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`, { shouldValidate: true, shouldDirty: true });
            toast({ title: 'Ponto marcado!', description: `Precisão de ${Math.round(coords.accuracy)} metros. Salve o perfil para valer.` });
        },
        () => toast({ variant: 'destructive', title: 'Não foi possível pegar a localização', description: 'Permita o acesso à localização no navegador.' }),
        { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const onSubmit = async (data: ProfileFormValues) => {
    setIsSubmitting(true);
    try {
        const profileRef = doc(firestore, 'nightclubProfiles', clubId);
        const finalSlug = generateSlug(data.slug);
        const tagsArray = (data.tags || '').split(',').map(tag => tag.trim()).filter(Boolean);

        const profileData: Partial<NightclubProfile> = {
            id: clubId,
            // E-mail de contato da casa: o de quem cadastrou (editar não troca pelo de outro administrador)
            ...(isEditing ? {} : { email: user.email }),
            name: data.name || '',
            slug: finalSlug,
            bio: data.bio || '',
            address: data.address || '',
            location: data.location || '',
            tags: tagsArray,
            whatsapp: data.whatsapp || '',
            phone: data.phone || '',
            contactEmail: data.contactEmail || '',
            geo: parseGeo(data.geo || ''),
            shareMessage: data.shareMessage?.trim() || '',
            socials: {
                instagram: data.instagram || '',
                facebook: data.facebook || '',
                tiktok: data.tiktok || '',
                spotify: data.spotify || '',
                soundcloud: data.soundcloud || '',
                twitter: data.twitter || '',
                youtube: data.youtube || '',
            },
        };

        if (!isEditing) {
            // Dados de criação inicial
            profileData.customDomain = '';
            profileData.profilePictureUrl = `https://avatar.vercel.sh/${finalSlug}.png`;
            profileData.coverPhotoUrl = `https://picsum.photos/seed/${finalSlug}/1200/400`;
            profileData.createdAt = serverTimestamp();
            profileData.verified = false;
            profileData.isSuperAdmin = false;
            profileData.isActive = true;
        }

        await setDocument(profileRef, profileData, { merge: true });
        
        toast({
            title: isEditing ? 'Perfil Atualizado!' : 'Perfil Criado!',
            description: isEditing ? 'As alterações foram salvas.' : 'Agora você pode personalizar seu perfil.',
        });

    } catch(e: any) {
         console.error("Erro ao salvar perfil:", e);
         toast({
          variant: 'destructive',
          title: 'Erro ao salvar',
          description: e.message || 'Ocorreu um erro inesperado. Tente novamente.',
        });
    } finally {
        setIsSubmitting(false);
    }
  };

  // Tira a logo do nome: o cabeçalho volta a mostrar o nome em texto
  const storage = useStorage();
  const removeHeaderLogo = async () => {
    try {
      const previousUrl = clubProfile?.headerLogoUrl;
      await updateDocument(doc(firestore, 'nightclubProfiles', clubId), { headerLogoUrl: '' });
      deleteStoredImage(storage, previousUrl, clubId);
      toast({ title: 'Logo do nome removida', description: 'O cabeçalho volta a mostrar o nome em texto.' });
    } catch {
      toast({ variant: 'destructive', title: 'Não foi possível remover a logo' });
    }
  };

  const onValidationError = (errors: any) => {
      console.warn("Erros de validação do formulário:", errors);
      toast({
          variant: 'destructive',
          title: 'Campos Obrigatórios',
          description: 'Por favor, preencha todos os campos corretamente para continuar.',
      });
  };

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit(onSubmit, onValidationError)} className="space-y-8">

        {/* INFORMAÇÕES BÁSICAS */}
        <section className="space-y-4">
          <SectionHeader icon={Store} title="Informações básicas" description="O nome e o endereço exclusivo do seu perfil." />
          <div className="grid gap-4 rounded-2xl bg-card p-6 shadow-xl">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome da casa</FormLabel>
                    <FormControl>
                      <Input placeholder="Ex: Club XYZ" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
               <FormField
                control={form.control}
                name="slug"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Endereço do perfil</FormLabel>
                    <FormControl>
                        <div className={cn(
                            "flex h-10 w-full items-center rounded-md border border-input bg-input text-base ring-offset-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 md:text-sm",
                            isSlugValid && "border-green-500",
                            formState.errors.slug && "border-destructive focus-within:ring-destructive"
                        )}>
                            <span className="pl-3 pr-2 text-muted-foreground whitespace-nowrap text-xs sm:text-sm">
                                club.wabes.com.br/
                            </span>
                            <Input
                                placeholder="club-xyz"
                                {...field}
                                onChange={(e) => {
                                    setIsSlugManuallyEdited(true);
                                    const value = e.target.value.replace(/\s/g, '-').toLowerCase();
                                    field.onChange(value);
                                }}
                               className="h-auto flex-1 border-none bg-transparent p-0 pl-0 pr-10 shadow-none ring-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                            />
                             <div className="flex items-center pr-3">
                                {formState.isValidating && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                                {isSlugValid && !formState.isValidating && <CheckCircle2 className="h-4 w-4 text-green-500" />}
                                {formState.errors.slug && <AlertCircle className="h-4 w-4 text-destructive" />}
                            </div>
                        </div>
                    </FormControl>
                    <FormDescription className="text-[10px]">
                      Apenas letras minúsculas, números e hifens.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
          </div>
        </section>

        {isEditing && (
          <div className="space-y-8 animate-in fade-in slide-in-from-top-4 duration-700">

            {/* IDENTIDADE */}
            <section className="space-y-4">
              <SectionHeader icon={ImageIcon} title="Identidade" description="Capa, foto do perfil e a logo com o nome da casa." />
              <div className="space-y-6 rounded-2xl bg-card p-6 shadow-xl">
                <div className="space-y-4">
                    <FormLabel>Capa e foto do perfil</FormLabel>
                    <div className="relative w-full aspect-[2/1] rounded-xl overflow-hidden bg-zinc-800 flex items-center justify-center">
                        {clubProfile?.coverPhotoUrl && (
                            <Image
                                src={clubProfile.coverPhotoUrl}
                                alt="Foto de Capa"
                                fill
                                className="object-cover"
                                key={clubProfile.coverPhotoUrl}
                            />
                        )}
                        <div className="absolute bottom-4 right-4 z-10">
                            {onImageUpload && <ImageUploader
                                onUploadComplete={(url) => onImageUpload(url, 'cover')}
                                initialImageUrl={clubProfile?.coverPhotoUrl}
                                preset="cover"
                            />}
                        </div>
                    </div>

                    <div className="flex justify-center -mt-24 sm:-mt-32">
                        <div className="relative group w-40 h-40 sm:w-48 sm:h-48">
                            <Avatar className="w-full h-full border-8 border-card shadow-2xl">
                                <AvatarImage src={clubProfile?.profilePictureUrl} key={clubProfile?.profilePictureUrl} className="object-cover" />
                                <AvatarFallback className="bg-zinc-800 text-2xl font-black">{form.getValues('name')?.substring(0, 2) || 'CL'}</AvatarFallback>
                            </Avatar>
                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-full p-4">
                                {onImageUpload && <ImageUploader
                                    onUploadComplete={(url) => onImageUpload(url, 'profile')}
                                    initialImageUrl={clubProfile?.profilePictureUrl}
                                    preset="logo"
                                />}
                            </div>
                        </div>
                    </div>
                    <AppLogoWarning url={clubProfile?.profilePictureUrl} className="mt-3 px-4" />
                </div>

                {/* Logo do nome: no lugar do nome em texto no cabeçalho */}
                <div className="space-y-3">
                    <div>
                        <FormLabel>Logo do nome no cabeçalho</FormLabel>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Aparece no topo das páginas no lugar do nome em texto. Use uma imagem com fundo
                            transparente (PNG): as bordas vazias são cortadas e a logo fica na altura do cabeçalho.
                        </p>
                    </div>
                    {/* Prévia do cabeçalho */}
                    <div className="flex h-16 items-center rounded-xl bg-black px-4">
                        {clubProfile?.headerLogoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={clubProfile.headerLogoUrl} alt={clubProfile.name} className="block h-8 w-auto max-w-full object-contain object-left" />
                        ) : (
                            <span className="truncate text-2xl font-bold uppercase tracking-wider text-white">{nameValue || clubProfile?.name || 'CLUB'}</span>
                        )}
                    </div>
                    <div className="flex gap-2">
                        {onImageUpload && (
                            <ImageUploader
                                onUploadComplete={(url) => onImageUpload(url, 'header')}
                                initialImageUrl={clubProfile?.headerLogoUrl}
                                preset="wordmark"
                                className="flex-1"
                            />
                        )}
                        {clubProfile?.headerLogoUrl && (
                            <Button type="button" variant="outline" onClick={removeHeaderLogo} aria-label="Remover logo do nome">
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        )}
                    </div>
                </div>
              </div>
            </section>

            {/* SOBRE A CASA */}
            <section className="space-y-4">
              <SectionHeader icon={Info} title="Sobre a casa" description="Descrição, contato, endereço e estilos musicais." />
              <div className="grid gap-6 rounded-2xl bg-card p-6 shadow-xl">
                    <FormField
                    control={form.control}
                    name="bio"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Sobre o clube</FormLabel>
                        <FormControl>
                            <Textarea
                            placeholder="Descreva o que torna o seu lugar especial..."
                            className="resize-none"
                            rows={4}
                            {...field}
                            />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField
                            control={form.control}
                            name="location"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Cidade e estado</FormLabel>
                                <FormControl>
                                    <Input placeholder="Ex: São Paulo, SP" {...field} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="whatsapp"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>WhatsApp</FormLabel>
                                <FormControl>
                                    <Input placeholder="DDD + Número" {...field} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>

                    <FormField
                    control={form.control}
                    name="address"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Endereço completo</FormLabel>
                        <FormControl>
                            <Input placeholder="Rua, Número, Bairro..." {...field} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />

                    <FormField
                    control={form.control}
                    name="geo"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Ponto no mapa (Uber e Waze)</FormLabel>
                        <div className="flex flex-col gap-2 sm:flex-row">
                            <FormControl>
                                <Input placeholder="-23.53605, -46.30863" {...field} />
                            </FormControl>
                            <Button type="button" variant="secondary" className="shrink-0 rounded-full" onClick={markMyLocation}>
                                <LocateFixed className="mr-2 h-4 w-4" /> Estou na casa
                            </Button>
                        </div>
                        <FormDescription className="text-[10px]">Toque em &quot;Estou na casa&quot; quando estiver nela, ou clique com o botão direito no local no Google Maps e cole aqui os números.</FormDescription>
                        <FormMessage />
                        </FormItem>
                    )}
                    />

                    <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Telefone para ligar</FormLabel>
                        <FormControl>
                            <Input placeholder="DDD + Número" {...field} />
                        </FormControl>
                        <FormDescription className="text-[10px]">Vazio: o botão de ligar usa o WhatsApp.</FormDescription>
                        <FormMessage />
                        </FormItem>
                    )}
                    />

                    <FormField
                    control={form.control}
                    name="contactEmail"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>E-mail de contato</FormLabel>
                        <FormControl>
                            <Input placeholder="contato@suacasa.com.br" {...field} />
                        </FormControl>
                        <FormDescription className="text-[10px]">Aparece na página da casa. Vazio: o botão de e-mail não aparece.</FormDescription>
                        <FormMessage />
                        </FormItem>
                    )}
                    />

                    <FormField
                    control={form.control}
                    name="shareMessage"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Texto do &quot;Envie para um amigo&quot;</FormLabel>
                        <FormControl>
                            <Textarea rows={2} placeholder="Olha esse lugar! Agenda, cardápio e promoções:" {...field} />
                        </FormControl>
                        <FormDescription className="text-[10px]">Mensagem que vai para o WhatsApp. O link da página entra sozinho no final.</FormDescription>
                        <FormMessage />
                        </FormItem>
                    )}
                    />

                    <FormField
                    control={form.control}
                    name="tags"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Estilos musicais</FormLabel>
                        <FormControl>
                            <Input placeholder="Techno, House, Hip Hop..." {...field} />
                        </FormControl>
                        <FormDescription className="text-[10px]">Separe por vírgula.</FormDescription>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
              </div>
            </section>

            {/* REDES SOCIAIS */}
            <section className="space-y-4">
              <SectionHeader icon={Share2} title="Redes sociais" description="Links que aparecem no seu perfil." />
              <div className="grid grid-cols-1 gap-4 rounded-2xl bg-card p-6 shadow-xl sm:grid-cols-2">
                {([
                  ['instagram', 'Instagram', 'https://instagram.com/suacasa'],
                  ['facebook', 'Facebook', 'https://facebook.com/suacasa'],
                  ['tiktok', 'TikTok', 'https://tiktok.com/@suacasa'],
                  ['youtube', 'YouTube', 'https://youtube.com/@suacasa'],
                ] as const).map(([name, label, placeholder]) => (
                  <FormField key={name} control={form.control} name={name} render={({ field }) => (
                    <FormItem>
                      <FormLabel>{label}</FormLabel>
                      <FormControl>
                        <Input placeholder={placeholder} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                ))}
              </div>
            </section>
          </div>
        )}

        {/* Salvar: sempre no fim da página */}
        <Button
            type="submit"
            className="w-full h-12 text-xs font-black uppercase tracking-[0.06em] shadow-xl"
            disabled={isSubmitting}
        >
            {isSubmitting ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> {isEditing ? 'Salvando...' : 'Criando...'}</>
            ) : (
                isEditing ? 'Salvar alterações' : 'Criar perfil e continuar'
            )}
        </Button>
      </form>
    </Form>
  );
}
