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
import type { DjProfile } from '@/types';
import { useRouter } from 'next/navigation';
import { Loader2, CheckCircle2 } from 'lucide-react';
import { ImageUploader } from './image-uploader';
import type { User } from 'firebase/auth';
import { useState, useEffect, useCallback } from 'react';
import { generateSlug, cn } from '@/lib/utils';
import { useDebounceEffect } from '@/components/useDebounceEffect';
import { useStorage } from '@/firebase';
import { ref as storageRef, uploadString, getDownloadURL } from 'firebase/storage';
import Image from 'next/image';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import { Switch } from './ui/switch';

const SUPER_ADMIN_EMAIL = "euques@gmail.com";

const createProfileFormSchema = (firestore: Firestore, userId: string) => z.object({
  name: z
    .string()
    .min(2, {
      message: 'O nome de exibição deve ter pelo menos 2 caracteres.',
    })
    .max(50, {
      message: 'O nome de exibição não deve ter mais de 50 caracteres.',
    }),
  slug: z.string().min(3, "O slug deve ter pelo menos 3 caracteres.").refine(async (slug) => {
        if (!slug) return true;
        const sanitizedSlug = generateSlug(slug);
        const q = query(collection(firestore, 'djProfiles'), where('slug', '==', sanitizedSlug));
        const snapshot = await getDocs(q);
        // If snapshot is empty, the slug is available.
        // If not empty, we need to check if the found doc belongs to the current user.
        return snapshot.empty || snapshot.docs[0].id === userId;
    }, 'Este endereço já está em uso. Tente outro.'),
  bio: z.string().max(500, "A biografia é muito longa.").optional().or(z.literal('')),
  tags: z.string().min(1, 'Você precisa adicionar pelo menos uma tag.'),
  location: z.string().min(1, 'A cidade é obrigatória.'),
  whatsapp: z.string().min(10, 'O número do WhatsApp é obrigatório e deve ter pelo menos 10 dígitos.'),
  instagram: z.string().url({ message: "URL do Instagram inválida." }).optional().or(z.literal('')),
  facebook: z.string().url({ message: "URL do Facebook inválida." }).optional().or(z.literal('')),
  tiktok: z.string().url({ message: "URL do TikTok inválida." }).optional().or(z.literal('')),
  spotify: z.string().url({ message: "URL do Spotify inválida." }).optional().or(z.literal('')),
  soundcloud: z.string().url({ message: "URL do SoundCloud inválida." }).optional().or(z.literal('')),
  twitter: z.string().url({ message: "URL do Twitter/X inválida." }).optional().or(z.literal('')),
  verified: z.boolean().optional(),
  isSuperAdmin: z.boolean().optional(),
});


type ProfileFormValues = z.infer<ReturnType<typeof createProfileFormSchema>>;

interface DjProfileFormProps {
    user: User;
    firestore: Firestore;
    djProfile: DjProfile | null;
    onProfileUpdate?: (profile: DjProfile) => void;
    currentUser: User; // The currently logged-in user
}


export function DjProfileForm({ user, djProfile, firestore, onProfileUpdate, currentUser }: DjProfileFormProps) {
  const { toast } = useToast();
  const router = useRouter();
  const storage = useStorage();
  const isEditing = !!djProfile;
  
  const [profilePictureUrl, setProfilePictureUrl] = useState(djProfile?.profilePictureUrl || '');
  const [coverPhotoUrl, setCoverPhotoUrl] = useState(djProfile?.coverPhotoUrl || '');
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(isEditing);
  
  const isSuperAdminEditing = currentUser?.email === SUPER_ADMIN_EMAIL;

  const defaultValues: Partial<ProfileFormValues> = {
    name: djProfile?.name || '',
    slug: djProfile?.slug || '',
    bio: djProfile?.bio || '',
    tags: djProfile?.tags?.join(', ') || '',
    location: djProfile?.location || '',
    whatsapp: djProfile?.whatsapp || '',
    instagram: djProfile?.socials?.instagram || '',
    facebook: djProfile?.socials?.facebook || '',
    tiktok: djProfile?.socials?.tiktok || '',
    spotify: djProfile?.socials?.spotify || '',
    soundcloud: djProfile?.socials?.soundcloud || '',
    twitter: djProfile?.socials?.twitter || '',
    verified: djProfile?.verified || false,
    isSuperAdmin: djProfile?.isSuperAdmin || false,
  };
  
  const profileFormSchema = createProfileFormSchema(firestore, user.uid);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues,
    mode: 'onChange',
  });
  
  const { formState, handleSubmit } = form;
  const isSlugValid = !formState.errors.slug && formState.dirtyFields.slug;
  
  const handleImageUpload = async (imageDataUri: string, path: string): Promise<string> => {
    if (!storage || !imageDataUri.startsWith('data:image')) {
        return imageDataUri; // Return original if not a data URI or storage is unavailable
    }
    try {
        const fileRef = storageRef(storage, path);
        await uploadString(fileRef, imageDataUri, 'data_url');
        return await getDownloadURL(fileRef);
    } catch (error) {
        console.error("Image upload failed:", error);
        toast({
          variant: 'destructive',
          title: 'Falha no Upload da Imagem',
          description: 'Não foi possível salvar uma das imagens. Tente novamente.',
        });
        throw error; // Propagate error to stop form submission
    }
  };


  const handleProfilePictureUpload = useCallback((url: string | null) => {
    if (url) {
        setProfilePictureUrl(url);
        if(onProfileUpdate && djProfile) onProfileUpdate({ ...djProfile, profilePictureUrl: url });
    }
  }, [onProfileUpdate, djProfile]);

  const handleCoverPhotoUpload = useCallback((url: string | null) => {
    if (url) {
        setCoverPhotoUrl(url);
        if(onProfileUpdate && djProfile) onProfileUpdate({ ...djProfile, coverPhotoUrl: url });
    }
  }, [onProfileUpdate, djProfile]);

  useEffect(() => {
    form.reset(defaultValues);
    setProfilePictureUrl(djProfile?.profilePictureUrl || '');
    setCoverPhotoUrl(djProfile?.coverPhotoUrl || '');
    setIsSlugManuallyEdited(!!djProfile?.slug);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [djProfile, form.reset]);
  
  const nameValue = form.watch('name');

  useDebounceEffect(() => {
    if (!isSlugManuallyEdited && nameValue) {
        const newSlug = generateSlug(nameValue);
        form.setValue('slug', newSlug, { shouldValidate: true });
    }
  }, 500, [nameValue, isSlugManuallyEdited, form]);


  const onSubmit = async (data: ProfileFormValues) => {
    try {
        const profileRef = doc(firestore, 'djProfiles', user.uid);
        const finalSlug = generateSlug(data.slug);

        // Upload images if they are new (data URIs)
        const finalProfilePicUrl = await handleImageUpload(profilePictureUrl, `djs/${user.uid}/images/profile.webp`);
        const finalCoverPhotoUrl = await handleImageUpload(coverPhotoUrl, `djs/${user.uid}/images/cover.webp`);
        
        const tagsArray = (data.tags || '').split(',').map(tag => tag.trim()).filter(Boolean);

        const profileData: Partial<DjProfile> = {
            id: user.uid,
            email: user.email,
            name: data.name || '',
            slug: finalSlug,
            bio: data.bio || '',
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
            },
            profilePictureUrl: finalProfilePicUrl || `https://avatar.vercel.sh/${finalSlug}.png`,
            coverPhotoUrl: finalCoverPhotoUrl || `https://picsum.photos/seed/${finalSlug}/1200/400`,
            verified: data.verified,
            isSuperAdmin: data.isSuperAdmin
        };

        if (!isEditing) {
            profileData.createdAt = serverTimestamp();
        }
        
        await setDocument(profileRef, profileData, { merge: true });
        if(onProfileUpdate && djProfile) onProfileUpdate({ ...djProfile, ...profileData } as DjProfile);

        toast({
          title: isEditing ? 'Perfil Atualizado!' : 'Perfil Criado!',
          description: `Seu perfil de DJ foi ${isEditing ? 'atualizado' : 'criado'} com sucesso.`,
        });

        if (!isEditing) {
            router.push('/admin/painel-de-controle');
        }
    } catch(e) {
        // Error toast is handled inside handleImageUpload if it's an upload error
        if (!(e instanceof Error && e.message.includes("Image upload failed"))) {
             toast({
              variant: 'destructive',
              title: 'Falha ao salvar',
              description: 'Não foi possível salvar seu perfil. Tente novamente.',
            });
        }
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
        
        {isSuperAdminEditing && (
            <div className="space-y-4 rounded-lg border bg-card p-4">
                 <FormLabel>Configurações de Admin</FormLabel>
                 <FormDescription>
                    Gerencie as permissões e o status deste DJ.
                </FormDescription>
                 <FormField
                    control={form.control}
                    name="verified"
                    render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm mt-4">
                            <div className="space-y-0.5">
                                <FormLabel>Selo de Verificado</FormLabel>
                                <FormDescription>
                                    Ative para exibir o selo de verificado no perfil do DJ.
                                </FormDescription>
                            </div>
                            <FormControl>
                                <Switch
                                    checked={field.value}
                                    onCheckedChange={field.onChange}
                                />
                            </FormControl>
                        </FormItem>
                    )}
                    />
                 <FormField
                    control={form.control}
                    name="isSuperAdmin"
                    render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm mt-2">
                            <div className="space-y-0.5">
                                <FormLabel>Super Admin</FormLabel>
                                <FormDescription>
                                   Concede a este usuário acesso ao painel Super Admin.
                                </FormDescription>
                            </div>
                            <FormControl>
                                <Switch
                                    checked={field.value}
                                    onCheckedChange={field.onChange}
                                    disabled={user.email === SUPER_ADMIN_EMAIL}
                                />
                            </FormControl>
                        </FormItem>
                    )}
                    />
            </div>
        )}

        <div className="space-y-4 rounded-lg border bg-card p-4">
            <FormLabel>Imagens do Perfil</FormLabel>
            <FormDescription>
                A primeira impressão é a que fica. Escolha boas imagens.
            </FormDescription>

            <div className="relative w-full aspect-[16/9] rounded-md overflow-hidden bg-muted flex items-center justify-center">
                 {coverPhotoUrl && (
                    <Image
                        src={coverPhotoUrl}
                        alt="Foto de Capa"
                        layout="fill"
                        objectFit="cover"
                    />
                 )}
                 <div className="absolute bottom-2 right-2 w-48 z-10">
                     <ImageUploader 
                        onUploadComplete={handleCoverPhotoUpload} 
                        initialImageUrl={coverPhotoUrl}
                        aspect={16 / 9}
                    />
                 </div>
            </div>

            <div className="flex justify-center -mt-16">
                <div className="relative group w-32 h-32">
                    <Avatar className="w-full h-full border-4 border-card shadow-lg">
                        <AvatarImage src={profilePictureUrl} />
                        <AvatarFallback>{form.getValues('name')?.substring(0, 2) || 'DJ'}</AvatarFallback>
                    </Avatar>
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-full">
                         <div className="w-28">
                             <ImageUploader
                                onUploadComplete={handleProfilePictureUpload}
                                initialImageUrl={profilePictureUrl}
                                aspect={1}
                                circularCrop={true}
                            />
                         </div>
                    </div>
                </div>
            </div>

        </div>

        <div className="pt-8 grid gap-6">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Nome Artístico</FormLabel>
                <FormControl>
                  <Input placeholder="DJ Sparkle" {...field} />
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
                    <div className="relative">
                        <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground text-sm">
                            godj.com.br/djs/
                        </span>
                        <Input 
                            placeholder="dj-sparkle" 
                            {...field}
                            onChange={(e) => {
                                setIsSlugManuallyEdited(true);
                                const value = e.target.value.replace(/\s/g, '-').toLowerCase();
                                field.onChange(value);
                            }}
                            className={cn(
                                "pl-28 pr-10",
                                isSlugValid && "border-green-500",
                                formState.errors.slug && "border-destructive focus-visible:ring-destructive"
                            )}
                        />
                         <div className="absolute inset-y-0 right-0 flex items-center pr-3">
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
        </div>
        <FormField
          control={form.control}
          name="bio"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Bio (Opcional)</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Conte-nos um pouco sobre sua trajetória..."
                  className="resize-none"
                  rows={5}
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Uma breve descrição do seu estilo e carreira.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="location"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Sua Cidade</FormLabel>
              <FormControl>
                <Input placeholder="São Paulo, SP" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="tags"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Gêneros / Tags</FormLabel>
              <FormControl>
                <Input placeholder="Techno, House, Hip Hop" {...field} />
              </FormControl>
              <FormDescription>
                Separe as tags por vírgula.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="whatsapp"
          render={({ field }) => (
            <FormItem>
              <FormLabel>WhatsApp (Contato)</FormLabel>
              <FormControl>
                <Input placeholder="11999998888" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="instagram"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Instagram URL</FormLabel>
              <FormControl>
                <Input placeholder="https://instagram.com/seudj" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="facebook"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Facebook URL</FormLabel>
              <FormControl>
                <Input placeholder="https://facebook.com/seudj" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
         <FormField
          control={form.control}
          name="tiktok"
          render={({ field }) => (
            <FormItem>
              <FormLabel>TikTok URL</FormLabel>
              <FormControl>
                <Input placeholder="https://tiktok.com/@seudj" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
         <FormField
          control={form.control}
          name="spotify"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Spotify URL</FormLabel>
              <FormControl>
                <Input placeholder="https://open.spotify.com/artist/..." {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
         <FormField
          control={form.control}
          name="soundcloud"
          render={({ field }) => (
            <FormItem>
              <FormLabel>SoundCloud URL</FormLabel>              <FormControl>
                <Input placeholder="https://soundcloud.com/seudj" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
         <FormField
          control={form.control}
          name="twitter"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Twitter/X URL</FormLabel>
              <FormControl>
                <Input placeholder="https://x.com/seudj" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className="w-full" size="lg" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isEditing ? 'Salvar Alterações' : 'Criar Perfil e Acessar Painel'}
        </Button>
      </form>
    </Form>
  );
}
