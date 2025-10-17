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
  tags: z.string().min(2, "Insira pelo menos uma tag/gênero."),
  location: z.string().min(2, "A localização é muito curta."),
  whatsapp: z.string().optional(),
  instagram: z.string().url().optional().or(z.literal('')),
  facebook: z.string().url().optional().or(z.literal('')),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

export function DjProfileForm() {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: '',
      bio: '',
      tags: '',
      location: '',
      whatsapp: '',
      instagram: '',
      facebook: ''
    },
    mode: 'onChange',
  });

  function onSubmit(data: ProfileFormValues) {
    if (!user || !firestore) {
      toast({
        variant: 'destructive',
        title: 'Não autenticado',
        description: 'Você deve estar logado para criar um perfil.',
      });
      return;
    }

    const profileRef = doc(firestore, 'djProfiles', user.uid);
    setDocumentNonBlocking(profileRef, {
      id: user.uid,
      email: user.email,
      name: data.name,
      bio: data.bio,
      location: data.location,
      tags: data.tags.split(',').map(tag => tag.trim()),
      whatsapp: data.whatsapp,
      socials: {
        instagram: data.instagram,
        facebook: data.facebook,
      },
      profilePictureUrl: `https://avatar.vercel.sh/${user.uid}.png`,
      coverPhotoUrl: `https://picsum.photos/seed/${user.uid}/1200/400`
    }, { merge: true });

    toast({
      title: 'Perfil Criado!',
      description: 'Seu perfil de DJ foi criado com sucesso.',
    });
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
        <Button type="submit">Criar Perfil</Button>
      </form>
    </Form>
  );
}
