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
import { collection, doc, getDocs, query, where, type Firestore } from 'firebase/firestore';
import type { DjProfile } from '@/types';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { ImageUploader } from './image-uploader';
import type { User } from 'firebase/auth';
import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';


const generateSlug = (name: string) => {
  if (!name) return '';
  return name
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
};

const createProfileFormSchema = (firestore: Firestore, userId: string) => z.object({
  name: z
    .string()
    .min(2, {
      message: 'O nome de exibição deve ter pelo menos 2 caracteres.',
    })
    .max(50, {
      message: 'O nome de exibição não deve ter mais de 50 caracteres.',
    })
    .refine(async (name) => {
        const slug = generateSlug(name);
        const q = query(collection(firestore, 'djProfiles'), where('slug', '==', slug), where('id', '!=', userId));
        const snapshot = await getDocs(q);
        return snapshot.empty;
    }, 'Este nome artístico já está em uso. Tente outro.'),
  bio: z.string().max(500, "A biografia é muito longa.").optional().or(z.literal('')),
  tags: z.string().optional().or(z.literal('')),
  location: z.string().optional().or(z.literal('')),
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
}


export function DjProfileForm({ user, djProfile, firestore }: DjProfileFormProps) {
  const { toast } = useToast();
  const router = useRouter();
  const isEditing = !!djProfile;
  
  const [profilePictureUrl, setProfilePictureUrl] = useState(djProfile?.profilePictureUrl || '');
  const [coverPhotoUrl, setCoverPhotoUrl] = useState(djProfile?.coverPhotoUrl || '');

  const defaultValues: Partial<ProfileFormValues> = {
    name: djProfile?.name || '',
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
  };
  
  const profileFormSchema = createProfileFormSchema(firestore, user.uid);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues,
    mode: 'onChange',
  });
  
  useEffect(() => {
    setProfilePictureUrl(djProfile?.profilePictureUrl || '');
    setCoverPhotoUrl(djProfile?.coverPhotoUrl || '');
    form.reset(defaultValues);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [djProfile, form.reset]);


  async function onSubmit(data: ProfileFormValues) {
    const profileRef = doc(firestore, 'djProfiles', user.uid);
    const slug = generateSlug(data.name);

    const tagsArray = (data.tags || '').split(',').map(tag => tag.trim()).filter(Boolean);

    const profileData: DjProfile = {
      id: user.uid,
      email: user.email,
      name: data.name || '',
      slug: slug,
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
      profilePictureUrl: profilePictureUrl || `https://avatar.vercel.sh/${slug}.png`,
      coverPhotoUrl: coverPhotoUrl || `https://picsum.photos/seed/${slug}/1200/400`,
      verified: djProfile?.verified || false
    };

    try {
        await setDocument(profileRef, profileData, { merge: true });

        toast({
          title: isEditing ? 'Perfil Atualizado!' : 'Perfil Criado!',
          description: `Seu perfil de DJ foi ${isEditing ? 'atualizado' : 'criado'} com sucesso.`,
        });

        if (!isEditing) {
            router.push('/admin/painel-de-controle');
        }
    } catch(e) {
        toast({
          variant: 'destructive',
          title: 'Falha ao salvar',
          description: 'Não foi possível salvar seu perfil. Tente novamente.',
        });
    }
  }

  if (!firestore) {
    return (
      <div className="flex justify-center items-center py-10">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        <p className="ml-4 text-muted-foreground">Conectando ao banco de dados...</p>
      </div>
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        
        <div className="space-y-4">
          <FormItem>
              <FormLabel>Foto de Capa</FormLabel>
              <ImageUploader 
                  onUploadComplete={setCoverPhotoUrl} 
                  storagePath={`djs/${user.uid}/images/`}
                  fileName="cover.webp"
                  initialImageUrl={coverPhotoUrl}
                  aspect={16 / 9}
              />
          </FormItem>
          <FormItem className="flex flex-col items-center">
              <FormLabel>Foto de Perfil</FormLabel>
              <div className="w-36 h-36">
                  <ImageUploader
                      onUploadComplete={setProfilePictureUrl}
                      storagePath={`djs/${user.uid}/images/`}
                      fileName="profile.webp"
                      initialImageUrl={profilePictureUrl}
                      aspect={1}
                      className="rounded-full"
                  />
              </div>
          </FormItem>
        </div>

        <div className="pt-8">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Nome Artístico</FormLabel>
                <FormControl>
                  <Input placeholder="DJ Sparkle" {...field} />
                </FormControl>
                <FormDescription>
                  Este é o seu nome de exibição público. A URL do seu perfil será gerada a partir dele.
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
              <FormLabel>Sua Cidade (Opcional)</FormLabel>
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
