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
import { useAuth } from '@/firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInAnonymously,
  AuthError,
} from 'firebase/auth';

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

  const handleSignUp = async (values: z.infer<typeof formSchema>) => {
    try {
      await createUserWithEmailAndPassword(auth, values.email, values.password);
      toast({
        title: 'Cadastro realizado com sucesso',
        description: "Você agora está logado.",
      });
    } catch (error) {
      handleAuthError(error as AuthError);
    }
  };

  const handleSignIn = async (values: z.infer<typeof formSchema>) => {
    try {
      await signInWithEmailAndPassword(auth, values.email, values.password);
      toast({
        title: 'Login realizado com sucesso',
        description: "Bem-vindo de volta!",
      });
    } catch (error) {
      handleAuthError(error as AuthError);
    }
  };
  
  const handleAnonymousSignIn = async () => {
    try {
      await signInAnonymously(auth);
      toast({
        title: 'Logado como Convidado',
        description: 'Aproveite a música!',
      });
    } catch (error) {
      handleAuthError(error as AuthError);
    }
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
