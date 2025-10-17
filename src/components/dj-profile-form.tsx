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
import { useFirebase } from '@/firebase';
import { doc, setDoc } from 'firebase/firestore';

const profileFormSchema = z.object({
  displayName: z
    .string()
    .min(2, {
      message: 'O nome de exibição deve ter pelo menos 2 caracteres.',
    })
    .max(30, {
      message: 'O nome de exibição não deve ter mais de 30 caracteres.',
    }),
  bio: z.string().max(160).min(4),
  genre: z.string().min(2),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

export function DjProfileForm() {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      displayName: '',
      bio: '',
      genre: '',
    },
    mode: 'onChange',
  });

  async function onSubmit(data: ProfileFormValues) {
    if (!user) {
      toast({
        variant: 'destructive',
        title: 'Não autenticado',
        description: 'Você deve estar logado para criar um perfil.',
      });
      return;
    }

    try {
      const profileRef = doc(firestore, 'djProfiles', user.uid);
      await setDoc(profileRef, {
        ...data,
        id: user.uid,
        email: user.email,
        coverPhotoUrl: `https://avatar.vercel.sh/${user.uid}.png`
      }, { merge: true });

      toast({
        title: 'Perfil Criado!',
        description: 'Seu perfil de DJ foi criado com sucesso.',
      });
    } catch (error: any) {
      console.error('Erro ao criar perfil: ', error);
      toast({
        variant: 'destructive',
        title: 'Ops! Algo deu errado.',
        description: 'Houve um problema com sua solicitação.',
      });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <FormField
          control={form.control}
          name="displayName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nome de Exibição</FormLabel>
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
                  placeholder="Conte-nos um pouco sobre você"
                  className="resize-none"
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Uma breve descrição do seu estilo de DJ.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="genre"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Gênero Principal</FormLabel>
              <FormControl>
                <Input placeholder="Techno, House, etc." {...field} />
              </FormControl>
              <FormDescription>
                Qual é a sua vibe principal?
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit">Criar Perfil</Button>
      </form>
    </Form>
  );
}
