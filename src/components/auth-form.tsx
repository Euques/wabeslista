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
import { useAuth, useFirestore } from '@/firebase';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { ensureAccountRole, homeForRole } from '@/lib/roles';
import { isHostessAccount } from '@/lib/staff';
import {
  type AuthError,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
} from 'firebase/auth';
import Link from 'next/link';
import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { PlatformLoginButton } from '@/components/platform-login-button';

const formSchema = z.object({
  email: z.string().email({ message: 'Endereço de e-mail inválido.' }),
  password: z
    .string()
    .min(6, { message: 'A senha deve ter pelo menos 6 caracteres.' }),
});

interface AuthFormProps {
  authType: 'login' | 'signup';
}

export function AuthForm({ authType }: AuthFormProps) {
  const auth = useAuth();
  const firestore = useFirestore();
  // Toda conta nova começa como cliente (casa nova só o super admin cria). Quem já administra
  // uma casa vai para o painel; o resto, para o início. Devolve para onde ir.
  const markAccount = async (uid: string, email: string | null) => {
    if (isHostessAccount(email)) return homeForRole('staff');
    if (!firestore) return '/';
    const ownsClub = !!(await getDoc(doc(firestore, 'nightclubProfiles', uid)).catch(() => null))?.exists();
    const account = await ensureAccountRole(firestore, uid, ownsClub ? 'owner' : 'client', { email });
    if (account?.role === 'promoter') return '/promoter';
    const manages = ownsClub || !!account?.managerOf?.length
        || !(await getDocs(query(collection(firestore, 'nightclubProfiles'), where('adminUids', 'array-contains', uid), limit(1))).catch(() => null))?.empty;
    return manages ? '/admin/painel-de-controle' : '/';
  };
  const router = useRouter();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  // "Esqueci minha senha": manda o link para criar ou trocar a senha (serve também para quem só entrava com o Google)
  const [resetMode, setResetMode] = useState(false);
  const [resetSent, setResetSent] = useState('');
  const [resetBusy, setResetBusy] = useState(false);


  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const handleAuthError = (error: AuthError) => {
    console.error('Erro de autenticação:', error);
    let description = 'Ocorreu um erro inesperado.';
    
    switch (error.code) {
      case 'auth/email-already-in-use':
        description = 'Este e-mail já está em uso. Tente fazer login.';
        break;
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        description = 'E-mail ou senha incorretos. Se você entrava com o Google ou esqueceu a senha, toque em "Esqueci minha senha".';
        break;
      case 'auth/too-many-requests':
        description = 'Muitas tentativas. Espere alguns minutos e tente de novo.';
        break;
      default:
        description = error.message || description;
    }

    toast({
      variant: 'destructive',
      title: 'Falha na autenticação',
      description: description,
    });
  };

  const handleSignUp = async (values: z.infer<typeof formSchema>) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, values.email, values.password);
      const home = await markAccount(cred.user.uid, cred.user.email);
      toast({ title: 'Conta criada!', description: 'Bem-vindo(a)!' });
      router.push(home);
    } catch (error) {
      handleAuthError(error as AuthError);
    }
  };

  const handleSignIn = async (values: z.infer<typeof formSchema>) => {
    try {
      const cred = await signInWithEmailAndPassword(auth, values.email, values.password);
      const home = await markAccount(cred.user.uid, cred.user.email);
      toast({
        title: 'Login realizado com sucesso',
        description: "Bem-vindo(a) de volta!",
      });
      router.push(home);
    } catch (error) {
      handleAuthError(error as AuthError);
    }
  };
  
  const handleReset = async () => {
    const email = form.getValues('email').trim();
    if (!z.string().email().safeParse(email).success) {
      form.setError('email', { message: 'Digite o seu e-mail para receber o link.' });
      return;
    }
    setResetBusy(true);
    try {
      auth.languageCode = 'pt-BR';
      await sendPasswordResetEmail(auth, email);
      setResetSent(email);
    } catch (error) {
      handleAuthError(error as AuthError);
    } finally {
      setResetBusy(false);
    }
  };

  const isLogin = authType === 'login';

  return (
    <div className="mt-6">
        {!resetMode && <PlatformLoginButton />}
        <Form {...form}>
            <form onSubmit={resetMode ? (e) => { e.preventDefault(); handleReset(); } : form.handleSubmit(isLogin ? handleSignIn : handleSignUp)} className="space-y-4 pt-4">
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
                {resetMode ? (
                    resetSent ? (
                        <p className="rounded-lg bg-white/10 p-3 text-sm leading-relaxed">
                            Se existir uma conta com <strong>{resetSent}</strong>, enviamos um link para criar uma nova senha. Veja a caixa de entrada e o spam.
                        </p>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            Digite o seu e-mail e enviaremos um link para criar uma nova senha. Serve também para quem entrava com o Google.
                        </p>
                    )
                ) : (
                <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                        <FormItem>
                          <FormLabel>Senha</FormLabel>
                          <div className="relative">
                            <FormControl>
                                <Input type={showPassword ? 'text' : 'password'} placeholder="••••••••" {...field} />
                            </FormControl>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="absolute inset-y-0 right-0 h-full w-10 text-muted-foreground hover:bg-transparent"
                                onClick={() => setShowPassword((prev) => !prev)}
                            >
                                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                            </Button>
                          </div>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                )}
                {isLogin && !resetMode && (
                    <button type="button" onClick={() => setResetMode(true)} className="-mt-2 text-sm text-muted-foreground underline">
                        Esqueci minha senha
                    </button>
                )}
                <Button type="submit" className="w-full" disabled={resetBusy}>
                    {resetMode ? (resetSent ? 'Enviar de novo' : 'Enviar link') : isLogin ? 'Entrar' : 'Criar Conta'}
                </Button>
                {resetMode && (
                    <button type="button" onClick={() => { setResetMode(false); setResetSent(''); }} className="w-full text-sm text-muted-foreground underline">
                        Voltar para o login
                    </button>
                )}
            </form>
        </Form>
        <div className="mt-4 text-center text-sm">
            {isLogin ? (
                <>
                    Não tem uma conta?{' '}
                    <Link href="/signup" className="underline">
                        Cadastre-se
                    </Link>
                </>
            ) : (
                <>
                    Já tem uma conta?{' '}
                    <Link href="/login" className="underline">
                        Faça login
                    </Link>
                </>
            )}
        </div>
    </div>
  );
}
