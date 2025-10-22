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
import { setDocument, updateDocument } from '@/firebase';
import { collection, doc, getDocs, query, where, type Firestore, serverTimestamp } from 'firebase/firestore';
import type { DjProfile } from '@/types';
import { useRouter } from 'next/navigation';
import { Loader2, CheckCircle2 } from 'lucide-react';
import { ImageUploader } from './image-uploader';
import type { User } from 'firebase/auth';
import { useState, useEffect, useCallback, useTransition } from 'react';
import { generateSlug, cn } from '@/lib/utils';
import { useDebounceEffect } from '@/components/useDebounceEffect';
import { useStorage } from '@/firebase';
import { ref as storageRef, uploadString, getDownloadURL, deleteObject } from 'firebase/storage';
import Image from 'next/image';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import { Switch } from './ui/switch';
import { setAdminClaim } from '@/firebase/admin-actions';
import { Label } from '@/components/ui/label';


const SUPER_ADMIN_EMAIL = "euques@gmail.com";

const createProfileFormSchema = (firestore: Firestore, userId: string, isEditing: boolean) => z.object({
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
        // If not empty and editing, check if the found doc belongs to the current user.
        return snapshot.empty || (isEditing && snapshot.docs[0].id === userId);
    }, 'Este endereço já está em uso. Tente outro.'),
  bio: z.string().max(500, "A biografia é muito longa.").optional().or(z.literal('')),
  tags: z.string().optional().or(z.literal('')),
  location: z.string().min(1, 'A cidade é obrigatória.'),
  whatsapp: z.string().optional().or(z.literal('')),
  instagram: z.string().url({ message: "URL do Instagram inválida." }).optional().or(z.literal('')),
  facebook: z.string().url({ message: "URL do Facebook inválida." }).optional().or(z.literal('')),
  tiktok: z.string().url({ message: "URL do TikTok inválida." }).optional().or(z.literal('')),
  spotify: z.string().url({ message: "URL do Spotify inválida." }).optional().or(z.literal('')),
  soundcloud: z.string().url({ message: "URL do SoundCloud inválida." }).optional().or(z.literal('')),
  twitter: z.string().url({ message: "URL do Twitter/X inválida." }).optional().or(z.literal('')),
});


type ProfileFormValues = z.infer<ReturnType<typeof createProfileFormSchema>>;

interface DjProfileFormProps {
    user: User;
    firestore: Firestore;
    djProfile: DjProfile | null;
    currentUser: User; // The currently logged-in user
}


export function DjProfileForm({ user, djProfile, firestore, currentUser }: DjProfileFormProps) {
  const { toast } = useToast();
  const router = useRouter();
  const storage = useStorage();
  const isEditing = !!djProfile;
  const [isPending, startTransition] = useTransition();
  
  const [profilePictureUrl, setProfilePictureUrl] = useState(djProfile?.profilePictureUrl || '');
  const [coverPhotoUrl, setCoverPhotoUrl] = useState(djProfile?.coverPhotoUrl || '');
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);
  
  const [isVerified, setIsVerified] = useState(djProfile?.verified || false);
  const [isSuperAdminState, setIsSuperAdminState] = useState(djProfile?.isSuperAdmin || false);
  
  const profileFormSchema = createProfileFormSchema(firestore, user.uid, isEditing);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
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
    },
    mode: 'onChange',
  });
  
  const { formState, handleSubmit, reset } = form;
  const isSlugValid = !formState.errors.slug && formState.dirtyFields.slug;
  const isCurrentUserSuperAdmin = currentUser.email === SUPER_ADMIN_EMAIL;

  useEffect(() => {
    if (djProfile) {
      reset({
        name: djProfile.name || '',
        slug: djProfile.slug || '',
        bio: djProfile.bio || '',
        tags: djProfile.tags?.join(', ') || '',
        location: djProfile.location || '',
        whatsapp: djProfile.whatsapp || '',
        instagram: djProfile.socials?.instagram || '',
        facebook: djProfile.socials?.facebook || '',
        tiktok: djProfile.socials?.tiktok || '',
        spotify: djProfile.socials?.spotify || '',
        soundcloud: djProfile.socials?.soundcloud || '',
        twitter: djProfile.socials?.twitter || '',
      });
      setProfilePictureUrl(djProfile.profilePictureUrl || '');
      setCoverPhotoUrl(djProfile.coverPhotoUrl || '');
      setIsVerified(djProfile.verified || false);
      setIsSuperAdminState(djProfile.isSuperAdmin || false);
      setIsSlugManuallyEdited(!!djProfile.slug);
    }
  }, [djProfile, reset]);
  
  const nameValue = form.watch('name');

  useDebounceEffect(() => {
    if (!isSlugManuallyEdited && nameValue) {
        const newSlug = generateSlug(nameValue);
        form.setValue('slug', newSlug, { shouldValidate: true });
    }
  }, 500, [nameValue, isSlugManuallyEdited, form]);


  const handleImageUploadAndUpdate = async (
    imageDataUri: string | null,
    imageType: 'profile' | 'cover'
  ) => {
    if (!imageDataUri) return;
    if (!storage || !user.uid) {
        toast({ variant: 'destructive', title: 'Erro', description: 'Perfil não está pronto para upload.' });
        return;
    }

    const toastId = toast({ title: 'Enviando imagem...', description: 'Aguarde, por favor.' }).id;

    try {
        const filePath = `djs/${user.uid}/images/${imageType}.webp`;
        const fileRef = storageRef(storage, filePath);
        
        // Upload the new image
        await uploadString(fileRef, imageDataUri, 'data_url');
        const downloadUrl = await getDownloadURL(fileRef);

        // Update the document in Firestore
        const fieldToUpdate = imageType === 'profile' ? 'profilePictureUrl' : 'coverPhotoUrl';
        const profileRef = doc(firestore, 'djProfiles', user.uid);
        await updateDocument(profileRef, { [fieldToUpdate]: downloadUrl });

        // Update local state to reflect the change immediately
        if (imageType === 'profile') {
            setProfilePictureUrl(downloadUrl);
        } else {
            setCoverPhotoUrl(downloadUrl);
        }

        toast({ id: toastId, title: 'Sucesso!', description: 'Imagem atualizada.' });

    } catch (error) {
        console.error('Falha no upload da imagem:', error);
        toast({ id: toastId, variant: 'destructive', title: 'Falha no Upload', description: 'Não foi possível salvar a imagem. Tente novamente.'});
    }
  };
  
  const handleStatusChange = (field: 'verified' | 'isSuperAdmin', value: boolean) => {
      if (!isCurrentUserSuperAdmin) return;
      startTransition(async () => {
          try {
              if (field === 'isSuperAdmin') {
                  await setAdminClaim(user.uid, value);
              }
              const djRef = doc(firestore, 'djProfiles', user.uid);
              await updateDocument(djRef, { [field]: value });

              if (field === 'verified') setIsVerified(value);
              if (field === 'isSuperAdmin') setIsSuperAdminState(value);
              
              toast({ title: 'Status do DJ atualizado!' });
          } catch (error: any) {
              console.error(`Failed to update DJ status for field ${field}:`, error);
              toast({ variant: "destructive", title: 'Falha ao atualizar', description: error.message || `Não foi possível alterar o status do DJ.` });
              if (field === 'verified') setIsVerified(!value);
              if (field === 'isSuperAdmin') setIsSuperAdminState(!value);
          }
      });
  };

  const onSubmit = async (data: ProfileFormValues) => {
    try {
        const profileRef = doc(firestore, 'djProfiles', user.uid);
        const finalSlug = generateSlug(data.slug);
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
            profilePictureUrl: profilePictureUrl || `https://avatar.vercel.sh/${finalSlug}.png`,
            coverPhotoUrl: coverPhotoUrl || `https://picsum.photos/seed/${finalSlug}/1200/400`,
        };

        if (!isEditing) {
            profileData.createdAt = serverTimestamp();
            profileData.verified = false;
            profileData.isSuperAdmin = false;
        }

        await setDocument(profileRef, profileData, { merge: true });
        
        toast({
          title: isEditing ? 'Perfil Atualizado!' : 'Perfil Criado!',
          description: `Seu perfil foi ${isEditing ? 'atualizado' : 'criado'} com sucesso.`,
        });

        if (!isEditing) {
            router.push('/admin/painel-de-controle');
        }
    } catch(e: any) {
         toast({
          variant: 'destructive',
          title: 'Falha ao salvar',
          description: e.message || 'Não foi possível salvar seu perfil. Tente novamente.',
        });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
        
        <div className="space-y-4 rounded-lg border bg-card p-4">
            <FormLabel>Imagens do Perfil</FormLabel>
            <FormDescription>
                A primeira impressão é a que fica. Escolha boas imagens.
            </FormDescription>

            <div className="relative w-full aspect-[2/1] rounded-md overflow-hidden bg-muted flex items-center justify-center">
                 {coverPhotoUrl && (
                    <Image
                        src={coverPhotoUrl}
                        alt="Foto de Capa"
                        layout="fill"
                        objectFit="cover"
                        key={coverPhotoUrl} 
                    />
                 )}
                 <div className="absolute bottom-2 right-2 w-48 z-10">
                     <ImageUploader 
                        onUploadComplete={(url) => handleImageUploadAndUpdate(url, 'cover')} 
                        initialImageUrl={coverPhotoUrl}
                        aspect={2}
                    />
                 </div>
            </div>

            <div className="flex justify-center -mt-16">
                <div className="relative group w-32 h-32">
                    <Avatar className="w-full h-full border-4 border-card shadow-lg">
                        <AvatarImage src={profilePictureUrl} key={profilePictureUrl} />
                        <AvatarFallback>{form.getValues('name')?.substring(0, 2) || 'DJ'}</AvatarFallback>
                    </Avatar>
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-full">
                         <div className="w-28">
                             <ImageUploader
                                onUploadComplete={(url) => handleImageUploadAndUpdate(url, 'profile')}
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
                                "pl-36 md:pl-40 pr-10",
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
              <FormLabel>Gêneros / Tags (Opcional)</FormLabel>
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
              <FormLabel>WhatsApp (Contato / Opcional)</FormLabel>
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
              <FormLabel>Instagram URL (Opcional)</FormLabel>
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
              <FormLabel>Facebook URL (Opcional)</FormLabel>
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
              <FormLabel>TikTok URL (Opcional)</FormLabel>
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
              <FormLabel>Spotify URL (Opcional)</FormLabel>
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
              <FormLabel>SoundCloud URL (Opcional)</FormLabel>
              <FormControl>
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
              <FormLabel>Twitter/X URL (Opcional)</FormLabel>
              <FormControl>
                <Input placeholder="https://x.com/seudj" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {isCurrentUserSuperAdmin && (
          <div className='flex flex-col gap-4 rounded-lg border border-yellow-500/50 p-4'>
            <h3 className='font-semibold'>Painel Super Admin</h3>
             <div className='flex gap-6 items-center'>
              <div className="flex items-center space-x-2">
                  <Switch 
                      id={`verified-switch`} 
                      checked={isVerified}
                      onCheckedChange={(value) => handleStatusChange('verified', value)}
                      disabled={isPending}
                  />
                  <Label htmlFor={`verified-switch`} className="text-sm">DJ Verificado</Label>
              </div>
              <div className="flex items-center space-x-2">
                  <Switch 
                      id={`superadmin-switch`}
                      checked={isSuperAdminState}
                      onCheckedChange={(value) => handleStatusChange('isSuperAdmin', value)}
                      disabled={isPending || user.email === SUPER_ADMIN_EMAIL}
                  />
                  <Label htmlFor={`superadmin-switch`} className="text-sm">É Super Admin</Label>
              </div>
            </div>
          </div>
        )}

        <Button type="submit" className="w-full" size="lg" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isEditing ? 'Salvar Alterações' : 'Criar Perfil e Acessar Painel'}
        </Button>
      </form>
    </Form>
  );
}
