'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { useAuth, initiateAnonymousSignIn, initiateEmailSignIn, initiateEmailSignUp } from '@/firebase';
import { type AuthError } from 'firebase/auth';

const formSchema = z.object({
  email: z.string().email({ message: 'Endereço de e-mail inválido.' }),
  password: z
    .string()
    .min(6, { message: 'A senha deve ter pelo menos 6 caracteres.' }),
});

export function AuthForm() {
  const auth = useAuth();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const handleAuthError = (error: AuthError) => {
    console.error('Erro de autenticação:', error);
    toast({
      variant: 'destructive',
      title: 'Falha na autenticação',
      description: error.message || 'Ocorreu um erro inesperado.',
    });
  };

  const handleSignUp = (values: z.infer<typeof formSchema>) => {
    initiateEmailSignUp(auth, values.email, values.password)
      .then(() => {
        toast({
          title: 'Cadastro realizado com sucesso',
          description: "Você agora está logado.",
        });
      })
      .catch((error: AuthError) => {
        handleAuthError(error);
      });
  };

  const handleSignIn = (values: z.infer<typeof formSchema>) => {
    initiateEmailSignIn(auth, values.email, values.password)
      .then(() => {
        toast({
          title: 'Login realizado com sucesso',
          description: "Bem-vindo de volta!",
        });
      })
      .catch((error: AuthError) => {
        handleAuthError(error);
      });
  };
  
  const handleAnonymousSignIn = () => {
    initiateAnonymousSignIn(auth)
      .then(() => {
        toast({
          title: 'Logado como Convidado',
          description: 'Aproveite a música!',
        });
      })
      .catch((error: AuthError) => {
        handleAuthError(error);
      });
  };

  return (
    <Form {...form}>
      <form className="space-y-6 mt-6">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input placeholder="dj@example.com" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Senha</FormLabel>
              <FormControl>
                <Input type="password" placeholder="••••••••" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex flex-col space-y-2">
          <Button type="button" onClick={form.handleSubmit(handleSignIn)}>
            Entrar
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={form.handleSubmit(handleSignUp)}
          >
            Cadastrar
          </Button>
           <Button
            type="button"
            variant="ghost"
            onClick={handleAnonymousSignIn}
            className="text-muted-foreground"
          >
            Continuar como Convidado
          </Button>
        </div>
      </form>
    </Form>
  );
}
