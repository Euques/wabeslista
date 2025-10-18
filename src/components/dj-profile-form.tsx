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
import { useFirebase, setDocumentNonBlocking } from '@/firebase';
import { doc } from 'firebase/firestore';
import type { DjProfile } from '@/types';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { User } from 'firebase/auth';
import { ImageUploader } from './image-uploader';

const generateSlug = (name: string) => {
  if (!name) return '';
  return name
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
};

const profileFormSchema = z.object({
  name: z
    .string()
    .min(2, {
      message: 'O nome de exibição deve ter pelo menos 2 caracteres.',
    })
    .max(50, {
      message: 'O nome de exibição não deve ter mais de 50 caracteres.',
    }),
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
  profilePictureUrl: z.string().url("URL da foto de perfil inválida.").optional().or(z.literal('')),
  coverPhotoUrl: z.string().url("URL da foto de capa inválida.").optional().or(z.literal('')),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

interface DjProfileFormProps {
    user: User;
    djProfile?: DjProfile | null;
}

export function DjProfileForm({ user, djProfile }: DjProfileFormProps) {
  const { firestore } = useFirebase();
  const { toast } = useToast();
  const router = useRouter();
  const isEditing = !!djProfile;

  const defaultValues: ProfileFormValues = {
      name: djProfile?.name || '',
      bio: djProfile?.bio || '',
      tags: djProfile && djProfile.tags ? djProfile.tags.join(', ') : '',
      location: djProfile?.location || '',
      whatsapp: djProfile?.whatsapp || '',
      instagram: djProfile && djProfile.socials ? djProfile.socials.instagram || '' : '',
      facebook: djProfile && djProfile.socials ? djProfile.socials.facebook || '' : '',
      tiktok: djProfile && djProfile.socials ? djProfile.socials.tiktok || '' : '',
      spotify: djProfile && djProfile.socials ? djProfile.socials.spotify || '' : '',
      soundcloud: djProfile && djProfile.socials ? djProfile.socials.soundcloud || '' : '',
      twitter: djProfile && djProfile.socials ? djProfile.socials.twitter || '' : '',
      profilePictureUrl: djProfile?.profilePictureUrl || '',
      coverPhotoUrl: djProfile?.coverPhotoUrl || '',
  };

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: defaultValues,
    mode: 'onChange',
  });

  async function onSubmit(data: ProfileFormValues) {
    if (!user || !firestore) {
      toast({
        variant: 'destructive',
        title: 'Não autenticado',
        description: 'Você deve estar logado para gerenciar seu perfil.',
      });
      return;
    }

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
      profilePictureUrl: data.profilePictureUrl || djProfile?.profilePictureUrl || `https://avatar.vercel.sh/${slug}.png`,
      coverPhotoUrl: data.coverPhotoUrl || djProfile?.coverPhotoUrl || `https://picsum.photos/seed/${slug}/1200/400`,
    };

    setDocumentNonBlocking(profileRef, profileData, { merge: true });

    toast({
      title: isEditing ? 'Perfil Atualizado!' : 'Perfil Criado!',
      description: `Seu perfil de DJ foi ${isEditing ? 'atualizado' : 'criado'} com sucesso.`,
    });

    if (!isEditing) {
        router.push('/admin/dashboard');
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <Controller
          control={form.control}
          name="profilePictureUrl"
          render={({ field: { onChange, value } }) => (
            <FormItem>
              <FormLabel>Foto de Perfil</FormLabel>
              <FormControl>
                <ImageUploader 
                  onUploadComplete={onChange} 
                  storagePath={`djs/${user.uid}/images/`}
                  fileName="profile.webp"
                  initialImageUrl={value}
                  aspect={1}
                />
              </FormControl>
              <FormDescription>
                Sua foto de perfil. Recomendamos uma imagem quadrada.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <Controller
          control={form.control}
          name="coverPhotoUrl"
          render={({ field: { onChange, value } }) => (
            <FormItem>
              <FormLabel>Foto de Capa</FormLabel>
              <FormControl>
                <ImageUploader 
                  onUploadComplete={onChange} 
                  storagePath={`djs/${user.uid}/images/`}
                  fileName="cover.webp"
                  initialImageUrl={value}
                  aspect={16 / 9}
                />
              </FormControl>
              <FormDescription>
                Sua imagem de capa. Recomendamos 16:9 (ex: 1600x900px).
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        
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
                Este é o seu nome de exibição público.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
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
              <FormLabel>SoundCloud URL</FormLabel>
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
