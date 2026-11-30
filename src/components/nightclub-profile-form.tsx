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
import { setDocument } from '@/firebase';
import { collection, doc, getDocs, query, where, type Firestore, serverTimestamp } from 'firebase/firestore';
import type { NightclubProfile } from '@/types';
import { useRouter } from 'next/navigation';
import { Loader2, CheckCircle2, Share2, Sparkles, Image as ImageIcon } from 'lucide-react';
import { ImageUploader } from './image-uploader';
import type { User } from 'firebase/auth';
import { useState, useEffect } from 'react';
import { generateSlug, cn } from '@/lib/utils';
import { useDebounceEffect } from '@/components/useDebounceEffect';
import Image from 'next/image';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const createProfileFormSchema = (firestore: Firestore, userId: string, isEditing: boolean) => z.object({
  name: z
    .string()
    .min(2, {
      message: 'O nome deve ter pelo menos 2 caracteres.',
    })
    .max(50, {
      message: 'O nome não deve ter mais de 50 caracteres.',
    }),
  slug: z.string().min(3, "O slug deve ter pelo menos 3 caracteres.").refine(async (slug) => {
        if (!slug) return true;
        const sanitizedSlug = generateSlug(slug);
        const q = query(collection(firestore, 'nightclubProfiles'), where('slug', '==', sanitizedSlug));
        const snapshot = await getDocs(q);
        return snapshot.empty || (isEditing && snapshot.docs[0].id === userId);
    }, 'Este endereço já está em uso. Tente outro.'),
  bio: z.string().max(500, "A biografia é muito longa.").optional().or(z.literal('')),
  address: z.string().optional().or(z.literal('')),
  tags: z.string().optional().or(z.literal('')),
  location: z.string().min(1, 'A cidade é obrigatória.'),
  whatsapp: z.string().min(10, 'O número deve ter no mínimo 10 dígitos.').regex(/^\d+$/, 'Apenas números são permitidos.'),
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
    onImageUpload?: (imageDataUri: string | null, imageType: 'profile' | 'cover') => Promise<string | null>;
}


const updateNightclubProfile = async (firestore: Firestore, userId: string, data: ProfileFormValues) => {
    const profileRef = doc(firestore, 'nightclubProfiles', userId);
    const finalSlug = generateSlug(data.slug);
    const tagsArray = (data.tags || '').split(',').map(tag => tag.trim()).filter(Boolean);

    const profileData: Partial<NightclubProfile> = {
        name: data.name || '',
        slug: finalSlug,
        bio: data.bio || '',
        address: data.address || '',
        location: data.location || '',
        tags: tagsArray,
        whatsapp: data.whatsapp || '',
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

    await setDocument(profileRef, profileData, { merge: true });
};


export function NightclubProfileForm({ user, currentUser, clubProfile, firestore, isEditing = false, onImageUpload }: NightclubProfileFormProps) {
  const { toast } = useToast();
  const router = useRouter();
  
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);
  
  const profileFormSchema = createProfileFormSchema(firestore, user.uid, isEditing);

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
        instagram: clubProfile.socials?.instagram || '',
        facebook: clubProfile.socials?.facebook || '',
        tiktok: clubProfile.socials?.tiktok || '',
        spotify: clubProfile.socials?.spotify || '',
        soundcloud: clubProfile.socials?.soundcloud || '',
        twitter: clubProfile.socials?.twitter || '',
        youtube: clubProfile.socials?.youtube || '',
      });
      setIsSlugManuallyEdited(!!clubProfile.slug);
    } else {
      reset({
        name: '', slug: '', bio: '', address: '', tags: '', location: '', whatsapp: '',
        instagram: '', facebook: '', tiktok: '', spotify: '', soundcloud: '', twitter: '', youtube: ''
      });
      setIsSlugManuallyEdited(false);
    }
  }, [clubProfile, reset]);
  
  const nameValue = form.watch('name');

  useDebounceEffect(() => {
    if (!isSlugManuallyEdited && nameValue) {
        const newSlug = generateSlug(nameValue);
        form.setValue('slug', newSlug, { shouldValidate: true });
    }
  }, 500, [nameValue, isSlugManuallyEdited, form]);


  const onSubmit = async (data: ProfileFormValues) => {
    try {
        if (isEditing) {
            await updateNightclubProfile(firestore, user.uid, data);
        } else {
             const profileRef = doc(firestore, 'nightclubProfiles', user.uid);
            const finalSlug = generateSlug(data.slug);
            const tagsArray = (data.tags || '').split(',').map(tag => tag.trim()).filter(Boolean);

            const profileData: Partial<NightclubProfile> = {
                id: user.uid,
                email: user.email,
                name: data.name || '',
                slug: finalSlug,
                customDomain: clubProfile?.customDomain || '',
                bio: data.bio || '',
                address: data.address || '',
                location: data.location || '',
                tags: tagsArray,
                whatsapp: data.whatsapp || '',
                socials: {
                    instagram: data.instagram || '',
                    facebook: data.facebook || '',
                    tiktok: data.tiktok || '',
                    spotify: data.spotify || '',
                    soundcloud: data.soundcloud || '',
                    twitter: data.twitter || '',
                    youtube: data.youtube || '',
                },
                profilePictureUrl: clubProfile?.profilePictureUrl || `https://avatar.vercel.sh/${finalSlug}.png`,
                coverPhotoUrl: clubProfile?.coverPhotoUrl || `https://picsum.photos/seed/${finalSlug}/1200/400`,
                createdAt: serverTimestamp(),
                verified: false,
                isSuperAdmin: false,
                isActive: true,
            };
            await setDocument(profileRef, profileData, { merge: true });
        }
        
        toast({
          title: isEditing ? 'Perfil Atualizado!' : 'Perfil Criado!',
          description: `As informações foram salvas com sucesso.`,
        });

        // Não redirecionamos na criação para que o usuário possa ver as opções de personalização que aparecem abaixo
    } catch(e: any) {
         toast({
          variant: 'destructive',
          title: 'Falha ao salvar',
          description: e.message || 'Não foi possível salvar as alterações. Tente novamente.',
        });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
        
        {/* ETAPA 1: INFORMAÇÕES BÁSICAS */}
        <div className="grid gap-6 p-6 rounded-2xl bg-zinc-900/50 border border-white/5">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-primary/10 rounded-lg">
                <Sparkles className="w-5 h-5 text-primary" />
            </div>
            <div>
                <h3 className="text-lg font-bold text-white uppercase tracking-tight leading-none">Informações Básicas</h3>
                <p className="text-xs text-muted-foreground mt-1">Defina o nome e o endereço exclusivo do seu perfil.</p>
            </div>
          </div>

          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Nome da Casa Noturna</FormLabel>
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
                <FormLabel>URL do Perfil (Slug)</FormLabel>
                <FormControl>
                    <div className={cn(
                        "flex h-10 w-full items-center rounded-md border border-input bg-input text-base ring-offset-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 md:text-sm",
                        isSlugValid && "border-green-500",
                        formState.errors.slug && "border-destructive focus-visible:ring-destructive focus-within:ring-destructive"
                    )}>
                        <span className="pl-3 pr-2 text-muted-foreground whitespace-nowrap">
                            club.com.br/clubes/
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
                            {formState.isValidating && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
                            {isSlugValid && !formState.isValidating && <CheckCircle2 className="h-5 w-5 text-green-500" />}
                        </div>
                    </div>
                </FormControl>
                <FormDescription>
                  Este será o endereço do seu perfil. Use apenas letras minúsculas, números e hifens.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          
          {!isEditing && (
            <Button 
                type="submit" 
                className="w-full mt-2 h-12 text-xs font-black uppercase tracking-widest" 
                disabled={form.formState.isSubmitting}
            >
                {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Criar Perfil e Começar Personalização
            </Button>
          )}
        </div>

        {/* ETAPA 2: PERSONALIZAÇÃO (APARECE APÓS CRIADO) */}
        {isEditing && (
            <div className="space-y-8 animate-in fade-in slide-in-from-top-4 duration-700">
                
                <div className="flex items-center gap-3 px-2">
                    <div className="p-2 bg-blue-500/10 rounded-lg">
                        <ImageIcon className="w-5 h-5 text-blue-400" />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-white uppercase tracking-tight leading-none">Personalização</h3>
                        <p className="text-xs text-muted-foreground mt-1">Agora dê vida ao seu perfil com fotos e detalhes.</p>
                    </div>
                </div>

                <div className="space-y-4 rounded-2xl border border-white/5 bg-zinc-900/50 p-6">
                    <FormLabel>Imagens do Perfil</FormLabel>
                    <FormDescription>
                        A primeira impressão é a que fica. Escolha boas imagens para atrair seu público.
                    </FormDescription>

                    <div className="relative w-full aspect-[2/1] rounded-xl overflow-hidden bg-zinc-800 flex items-center justify-center border border-white/5">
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
                                aspect={2}
                            />}
                        </div>
                    </div>

                    <div className="flex justify-center -mt-24 sm:-mt-32">
                        <div className="relative group w-40 h-40 sm:w-48 sm:h-48">
                            <Avatar className="w-full h-full border-8 border-[#050505] shadow-2xl">
                                <AvatarImage src={clubProfile?.profilePictureUrl} key={clubProfile?.profilePictureUrl} className="object-cover" />
                                <AvatarFallback className="bg-zinc-800 text-2xl font-black">{form.getValues('name')?.substring(0, 2) || 'CL'}</AvatarFallback>
                            </Avatar>
                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-full p-4">
                                {onImageUpload && <ImageUploader
                                    onUploadComplete={(url) => onImageUpload(url, 'profile')}
                                    initialImageUrl={clubProfile?.profilePictureUrl}
                                    aspect={1}
                                    circularCrop={true}
                                />}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="grid gap-6 p-6 rounded-2xl bg-zinc-900/50 border border-white/5">
                    <FormField
                    control={form.control}
                    name="bio"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Sobre o Clube (Opcional)</FormLabel>
                        <FormControl>
                            <Textarea
                            placeholder="Conte-nos um pouco sobre a casa, os estilos musicais e o que torna o lugar especial..."
                            className="resize-none bg-zinc-950 border-white/5"
                            rows={5}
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
                                <FormLabel>Sua Cidade</FormLabel>
                                <FormControl>
                                    <Input placeholder="São Paulo, SP" className="bg-zinc-950 border-white/5" {...field} />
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
                                <FormLabel>WhatsApp para Contato</FormLabel>
                                <FormControl>
                                    <Input placeholder="DDD + Número (só números)" className="bg-zinc-950 border-white/5" {...field} />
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
                        <FormLabel>Endereço Completo (Opcional)</FormLabel>
                        <FormControl>
                            <Input placeholder="Avenida Principal, 123 - Bairro, Cidade - Estado" className="bg-zinc-950 border-white/5" {...field} />
                        </FormControl>
                        <FormDescription>
                            Isso será usado para gerar o mapa de "Como Chegar".
                        </FormDescription>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    <FormField
                    control={form.control}
                    name="tags"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Estilos / Tags (Opcional)</FormLabel>
                        <FormControl>
                            <Input placeholder="Techno, House, Hip Hop, Open Air" className="bg-zinc-950 border-white/5" {...field} />
                        </FormControl>
                        <FormDescription>
                            Separe os estilos musicais por vírgula.
                        </FormDescription>
                        <FormMessage />
                        </FormItem>
                    )}
                    />

                    <Accordion type="single" collapsible className="w-full border border-white/5 rounded-xl overflow-hidden bg-zinc-950/50">
                        <AccordionItem value="social-links" className="border-b-0">
                            <AccordionTrigger className="px-4 hover:no-underline py-4">
                            <div className="flex items-center gap-2">
                                <Share2 className="w-4 h-4 text-zinc-500" />
                                <span className="text-sm font-bold uppercase tracking-widest">Redes Sociais</span>
                            </div>
                            </AccordionTrigger>
                            <AccordionContent className="px-4 pb-6 space-y-4 pt-2 border-t border-white/5">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <FormField control={form.control} name="instagram" render={({ field }) => (
                                        <FormItem><FormLabel>Instagram</FormLabel><Input className="bg-zinc-900 border-white/5" {...field} /></FormItem>
                                    )} />
                                    <FormField control={form.control} name="facebook" render={({ field }) => (
                                        <FormItem><FormLabel>Facebook</FormLabel><Input className="bg-zinc-900 border-white/5" {...field} /></FormItem>
                                    )} />
                                    <FormField control={form.control} name="tiktok" render={({ field }) => (
                                        <FormItem><FormLabel>TikTok</FormLabel><Input className="bg-zinc-900 border-white/5" {...field} /></FormItem>
                                    )} />
                                    <FormField control={form.control} name="youtube" render={({ field }) => (
                                        <FormItem><FormLabel>YouTube</FormLabel><Input className="bg-zinc-900 border-white/5" {...field} /></FormItem>
                                    )} />
                                    <FormField control={form.control} name="soundcloud" render={({ field }) => (
                                        <FormItem><FormLabel>SoundCloud</FormLabel><Input className="bg-zinc-900 border-white/5" {...field} /></FormItem>
                                    )} />
                                    <FormField control={form.control} name="spotify" render={({ field }) => (
                                        <FormItem><FormLabel>Spotify</FormLabel><Input className="bg-zinc-900 border-white/5" {...field} /></FormItem>
                                    )} />
                                </div>
                            </AccordionContent>
                        </AccordionItem>
                    </Accordion>
                </div>

                <Button type="submit" className="w-full h-14 text-xs font-black uppercase tracking-widest shadow-xl" disabled={form.formState.isSubmitting}>
                    {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Salvar Alterações
                </Button>
            </div>
        )}
      </form>
    </Form>
  );
}
