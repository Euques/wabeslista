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

// Helper function to generate a URL-friendly slug
const generateSlug = (name: string) => {
  if (!name) return '';
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '') // remove invalid chars
    .replace(/\s+/g, '-') // collapse whitespace and replace by -
    .replace(/-+/g, '-'); // collapse dashes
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
  bio: z.string().max(500, "A biografia é muito longa.").min(10, "A biografia é muito curta."),
  tags: z.string().optional(),
  location: z.string().min(2, "A localização é muito curta."),
  whatsapp: z.string().optional(),
  instagram: z.string().url({ message: "URL do Instagram inválida." }).optional().or(z.literal('')),
  facebook: z.string().url({ message: "URL do Facebook inválida." }).optional().or(z.literal('')),
  tiktok: z.string().url({ message: "URL do TikTok inválida." }).optional().or(z.literal('')),
  spotify: z.string().url({ message: "URL do Spotify inválida." }).optional().or(z.literal('')),
  soundcloud: z.string().url({ message: "URL do SoundCloud inválida." }).optional().or(z.literal('')),
  twitter: z.string().url({ message: "URL do Twitter/X inválida." }).optional().or(z.literal('')),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

interface DjProfileFormProps {
    djProfile?: DjProfile | null;
}

export function DjProfileForm({ djProfile }: DjProfileFormProps) {
  const { firestore, user, isUserLoading } = useFirebase();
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

    const profileData: DjProfile = {
      ...djProfile, // Preserve existing data like photos if editing
      id: user.uid,
      email: user.email,
      name: data.name,
      slug: slug,
      bio: data.bio,
      location: data.location,
      tags: data.tags ? data.tags.split(',').map(tag => tag.trim()).filter(t => t) : [],
      whatsapp: data.whatsapp,
      socials: {
        instagram: data.instagram,
        facebook: data.facebook,
        tiktok: data.tiktok,
        spotify: data.spotify,
        soundcloud: data.soundcloud,
        twitter: data.twitter,
      },
      // If creating, add placeholders
      profilePictureUrl: djProfile?.profilePictureUrl ?? `https://avatar.vercel.sh/${slug}.png`,
      coverPhotoUrl: djProfile?.coverPhotoUrl ?? `https://picsum.photos/seed/${slug}/1200/400`,
    }

    await setDocumentNonBlocking(profileRef, profileData, { merge: true });

    toast({
      title: isEditing ? 'Perfil Atualizado!' : 'Perfil Criado!',
      description: `Seu perfil de DJ foi ${isEditing ? 'atualizado' : 'criado'} com sucesso.`,
    });

    if (!isEditing) {
        router.push('/admin/dashboard');
    }
  }

  // Ensure user is loaded before rendering the form
  if (isUserLoading) {
    return (
        <div className="flex items-center justify-center p-8 rounded-lg bg-zinc-900 border border-zinc-800">
            <Loader2 className="animate-spin w-6 h-6 mr-3 text-muted-foreground" />
            <span className="text-muted-foreground">Carregando...</span>
        </div>
    );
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
              <FormLabel>Bio</FormLabel>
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
