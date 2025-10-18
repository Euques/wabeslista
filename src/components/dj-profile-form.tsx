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
import { useFirebase, setDocumentNonBlocking } from '@/firebase';
import { doc } from 'firebase/firestore';
import type { DjProfile } from '@/types';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { User } from 'firebase/auth';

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
  tags: z.any().optional(),
  location: z.string().optional().or(z.literal('')),
  whatsapp: z.string().optional().or(z.literal('')),
  instagram: z.string().url({ message: "URL do Instagram inválida." }).optional().or(z.literal('')),
  facebook: z.string().url({ message: "URL do Facebook inválida." }).optional().or(z.literal('')),
  tiktok: z.string().url({ message: "URL do TikTok inválida." }).optional().or(z.literal('')),
  spotify: z.string().url({ message: "URL do Spotify inválida." }).optional().or(z.literal('')),
  soundcloud: z.string().url({ message: "URL do SoundCloud inválida." }).optional().or(z.literal('')),
  twitter: z.string().url({ message: "URL do Twitter/X inválida." }).optional().or(z.literal('')),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

interface DjProfileFormProps {
    user: User;
    djProfile?: DjProfile | null;
    isProfileLoading: boolean;
}

export function DjProfileForm({ user, djProfile, isProfileLoading }: DjProfileFormProps) {
  const { firestore } = useFirebase();
  const { toast } = useToast();
  const router = useRouter();
  const isEditing = !!djProfile;

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: '',
      bio: '',
      tags: '',
      location: '',
      whatsapp: '',
      instagram: '',
      facebook: '',
      tiktok: '',
      spotify: '',
      soundcloud: '',
      twitter: ''
    },
    mode: 'onChange',
  });

  useEffect(() => {
    if (djProfile) {
        form.reset({
            name: djProfile.name || '',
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
    }
  }, [djProfile, form]);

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

    // This is the definitive fix. It handles two cases for `data.tags`:
    // 1. If the user didn't change the input, react-hook-form might return the original array.
    // 2. If the user did change the input, it will be a string.
    const tagsArray = Array.isArray(data.tags)
      ? data.tags
      : (data.tags || '').split(',').map((tag:string) => tag.trim()).filter(Boolean);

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
      profilePictureUrl: djProfile?.profilePictureUrl ?? `https://avatar.vercel.sh/${slug}.png`,
      coverPhotoUrl: djProfile?.coverPhotoUrl ?? `https://picsum.photos/seed/${slug}/1200/400`,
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
  
  if (isProfileLoading && !djProfile) {
    return <div className="flex justify-center items-center py-10"><Loader2 className="w-8 h-8 animate-spin" /></div>;
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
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
