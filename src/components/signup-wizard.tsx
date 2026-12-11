'use client';

import { useRef, useState } from 'react';
import { createUserWithEmailAndPassword, updateProfile, type User } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { ArrowLeft, Camera, Check, ChevronRight, Eye, EyeOff, Loader2, UserPlus, type LucideIcon } from 'lucide-react';
import { useAuth, useFirestore } from '@/firebase';
import { Input } from '@/components/ui/input';
import { MenuButton } from '@/components/club/menu-button';
import { usePhotoCropper } from '@/components/photo-crop';
import { PlatformLoginButton } from '@/components/platform-login-button';
import { AccountAuthBox } from '@/components/account-auth-box';
import { useToast } from '@/hooks/use-toast';
import { ensureAccountRole } from '@/lib/roles';
import { isHostessAccount } from '@/lib/staff';
import { formatBrPhone, isValidBrPhone, phoneLocalDigits, toWhatsappE164 } from '@/lib/phone';
import { isValidBirthDate, todayIso } from '@/lib/birth-date';
import { cn } from '@/lib/utils';

type StepId = 'foto' | 'nome' | 'apelido' | 'nascimento' | 'whatsapp' | 'conta';
const STEPS: StepId[] = ['foto', 'nome', 'apelido', 'nascimento', 'whatsapp', 'conta'];
const STEP_TITLES: Record<StepId, string> = {
    foto: 'Sua foto',
    nome: 'Seu nome',
    apelido: 'Como te chamam?',
    nascimento: 'Quando você nasceu?',
    whatsapp: 'Seu WhatsApp',
    conta: 'Crie seu acesso',
};

function normalizeName(name: string) {
    return name.replace(/\s+/g, ' ').trim().toUpperCase();
}

function authErrorText(code?: string) {
    switch (code) {
        case 'auth/email-already-in-use': return 'Este e-mail já tem conta. Volte ao início e toque em "Já tenho conta".';
        case 'auth/invalid-email': return 'Confira o e-mail.';
        case 'auth/weak-password': return 'A senha precisa de pelo menos 6 caracteres.';
        case 'auth/too-many-requests': return 'Muitas tentativas. Espere alguns minutos.';
        case 'auth/network-request-failed': return 'Sem conexão. Tente de novo.';
        default: return 'Tente de novo em instantes.';
    }
}

/**
 * Cadastro do cliente, um campo por vez (foto, nome, apelido, nascimento, WhatsApp) e, no fim,
 * e-mail e senha. Abre com os motivos para criar a conta; "Já tenho conta" mostra o login.
 */
export function SignupWizard({
    title,
    benefits,
    onSignedIn,
}: {
    title: string;
    /** Motivos para criar a conta (tela de abertura) */
    benefits: { icon: LucideIcon; text: string }[];
    onSignedIn: (user: User, info: { isNew: boolean; name?: string }) => Promise<void> | void;
}) {
    const auth = useAuth();
    const firestore = useFirestore();
    const { toast } = useToast();
    const cropper = usePhotoCropper();
    const fileRef = useRef<HTMLInputElement>(null);

    const [screen, setScreen] = useState<'intro' | 'steps' | 'login'>('intro');
    const [step, setStep] = useState(0);
    const [photo, setPhoto] = useState<string | null>(null);
    const [processingPhoto, setProcessingPhoto] = useState(false);
    const [name, setName] = useState('');
    const [nickname, setNickname] = useState('');
    const [birthDate, setBirthDate] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [busy, setBusy] = useState(false);

    const cleanName = normalizeName(name);
    const phoneOk = !phone || isValidBrPhone(phone);
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    const stepId = STEPS[step];
    const ready = (id: StepId) => {
        switch (id) {
            case 'foto': return !processingPhoto;
            case 'nome': return cleanName.length >= 2 && cleanName.includes(' ');
            case 'apelido': return true;
            case 'nascimento': return isValidBirthDate(birthDate);
            case 'whatsapp': return phoneOk;
            case 'conta': return emailOk && password.length >= 6;
        }
    };
    // Passos que podem ficar em branco: o botão vira "Pular"
    const skippable = (stepId === 'foto' && !photo) || (stepId === 'apelido' && !nickname.trim()) || (stepId === 'whatsapp' && !phone);

    const pickPhoto = async (file?: File) => {
        if (!file) return;
        setProcessingPhoto(true);
        try {
            const data = await cropper.pick(file, 'avatar');
            if (data) setPhoto(data);
        } catch (e) {
            toast({ variant: 'destructive', title: 'Não foi possível usar esta foto', description: (e as Error)?.message });
        } finally {
            setProcessingPhoto(false);
        }
    };

    const createAccount = async () => {
        if (!auth || !firestore || busy) return;
        setBusy(true);
        try {
            const cleanEmail = email.trim();
            if (isHostessAccount(cleanEmail)) throw Object.assign(new Error('hostess'), { code: 'auth/invalid-email' });
            const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
            await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
            await ensureAccountRole(firestore, cred.user.uid, 'client', { email: cred.user.email, name: cleanName });
            // O perfil já sai completo (a janela "Complete seu perfil" só pede o que faltar)
            const nick = nickname.trim().slice(0, 30);
            const wa = toWhatsappE164(phone);
            await updateDoc(doc(firestore, 'accounts', cred.user.uid), {
                ...(photo ? { photo } : {}),
                ...(nick ? { nickname: nick } : {}),
                ...(isValidBirthDate(birthDate) ? { birthDate } : {}),
                ...(wa ? { whatsapp: wa } : {}),
            }).catch(err => console.warn('Perfil não completado:', err));
            toast({ title: 'Conta criada!', description: `Bem-vindo(a), ${nick || cleanName.split(' ')[0]}!` });
            await onSignedIn(cred.user, { isNew: true, name: cleanName });
        } catch (err) {
            toast({ variant: 'destructive', title: 'Não foi possível criar a conta', description: authErrorText((err as { code?: string })?.code) });
        } finally {
            setBusy(false);
        }
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!ready(stepId)) return;
        if (stepId === 'conta') createAccount();
        else setStep(step + 1);
    };

    if (screen === 'login') {
        return (
            <div className="space-y-4">
                <button type="button" onClick={() => setScreen('intro')} className="flex items-center gap-2 text-[11px] uppercase tracking-[0.06em] text-zinc-400 hover:text-white">
                    <ArrowLeft className="h-4 w-4" /> Voltar
                </button>
                <AccountAuthBox onSignedIn={onSignedIn} initialMode="login" />
            </div>
        );
    }

    if (screen === 'intro') {
        return (
            <div className="space-y-6">
                <div className="space-y-2 text-center">
                    <UserPlus className="mx-auto h-8 w-8" strokeWidth={1.75} />
                    <h1 className="text-2xl font-black uppercase tracking-tight">{title}</h1>
                    <p className="text-sm text-zinc-400">Leva menos de um minuto. Com a sua conta você:</p>
                </div>
                <ul className="space-y-3 rounded-2xl bg-card p-5">
                    {benefits.map(({ icon: Icon, text }) => (
                        <li key={text} className="flex items-start gap-3 text-sm text-zinc-200">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-800"><Icon className="h-4 w-4" strokeWidth={1.75} /></span>
                            <span className="pt-1.5">{text}</span>
                        </li>
                    ))}
                </ul>
                <div className="space-y-3">
                    {/* Domínio próprio da casa: entrar com a conta da plataforma (vem primeiro, com o "ou" embaixo) */}
                    <PlatformLoginButton />
                    <MenuButton label="Criar minha conta" icon={UserPlus} onClick={() => { setScreen('steps'); setStep(0); }} variant="solid" />
                    <MenuButton label="Já tenho conta · entrar" icon={ChevronRight} onClick={() => setScreen('login')} variant="outline" />
                </div>
            </div>
        );
    }

    return (
        <form onSubmit={submit} className="space-y-5">
            {cropper.dialog}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => { pickPhoto(e.target.files?.[0]); e.target.value = ''; }} />

            <div className="relative flex items-center justify-center">
                <button
                    type="button"
                    onClick={() => (step === 0 ? setScreen('intro') : setStep(step - 1))}
                    aria-label="Voltar"
                    className="absolute left-0 flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"
                >
                    <ArrowLeft className="h-4 w-4" />
                </button>
                <h2 className="text-lg font-semibold uppercase tracking-[0.06em]">{STEP_TITLES[stepId]}</h2>
            </div>

            <div key={stepId} className="animate-in fade-in slide-in-from-right-4 space-y-3 duration-300">
                {stepId === 'foto' && (
                    <div className="flex flex-col items-center gap-3">
                        <button
                            type="button"
                            onClick={() => fileRef.current?.click()}
                            className={cn(
                                'relative flex h-40 w-40 items-center justify-center overflow-hidden rounded-full transition active:scale-95',
                                photo ? 'ring-4 ring-zinc-700' : 'border border-dashed border-white/25 bg-card hover:border-white/50',
                            )}
                            aria-label="Escolher foto"
                        >
                            {processingPhoto ? <Loader2 className="h-6 w-6 animate-spin" /> : photo ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={photo} alt="Sua foto" className="h-full w-full object-cover" />
                            ) : (
                                <span className="flex flex-col items-center gap-2 text-zinc-400">
                                    <Camera className="h-7 w-7" strokeWidth={1.5} />
                                    <span className="text-[10px] uppercase tracking-[0.06em]">Escolher foto</span>
                                </span>
                            )}
                        </button>
                        <p className="text-center text-[11px] uppercase tracking-[0.06em] text-zinc-500">
                            {photo ? 'Toque na foto para trocar' : 'A portaria te reconhece mais rápido'}
                        </p>
                    </div>
                )}

                {stepId === 'nome' && (
                    <>
                        <Input autoFocus value={name} onChange={e => setName(e.target.value)} maxLength={60} autoComplete="name" placeholder="Nome e sobrenome" className="h-14 rounded-full px-6 text-base" />
                        <p className="text-center text-[11px] text-zinc-500">É o nome que vai para as listas e para a portaria.</p>
                    </>
                )}

                {stepId === 'apelido' && (
                    <>
                        <Input
                            autoFocus
                            value={nickname}
                            onChange={e => setNickname(e.target.value)}
                            maxLength={30}
                            autoComplete="nickname"
                            placeholder={cleanName ? `Ex.: ${cleanName.split(' ')[0].charAt(0)}${cleanName.split(' ')[0].slice(1).toLowerCase()}` : 'Apelido'}
                            className="h-14 rounded-full px-6 text-base"
                        />
                        <p className="text-center text-[11px] text-zinc-500">Opcional. É como a casa vai te chamar.</p>
                    </>
                )}

                {stepId === 'nascimento' && (
                    <>
                        <Input
                            autoFocus
                            type="date"
                            value={birthDate}
                            onChange={e => setBirthDate(e.target.value)}
                            min="1920-01-01"
                            max={todayIso()}
                            autoComplete="bday"
                            className={cn('h-14 rounded-full px-6 text-base [color-scheme:dark] [&::-webkit-calendar-picker-indicator]:opacity-50', !birthDate && 'text-muted-foreground')}
                        />
                        <p className="text-center text-[11px] text-zinc-500">A casa lembra do seu aniversário. Só ela vê.</p>
                    </>
                )}

                {stepId === 'whatsapp' && (
                    <>
                        <Input
                            autoFocus
                            type="tel"
                            inputMode="numeric"
                            autoComplete="tel-national"
                            value={phone}
                            onChange={e => setPhone(formatBrPhone(e.target.value))}
                            maxLength={20}
                            placeholder="(11) 91234-5678"
                            className={cn('h-14 rounded-full px-6 text-base', !phoneOk && 'border-red-500')}
                        />
                        <p className={cn('text-center text-[11px]', phoneOk ? 'text-zinc-500' : 'text-red-400')}>
                            {phoneOk ? 'Opcional. Para receber os convites das festas.' : `Coloque o DDD e o número (${phoneLocalDigits(phone).length} de 11).`}
                        </p>
                    </>
                )}

                {stepId === 'conta' && (
                    <>
                        <p className="text-center text-sm text-zinc-400">Último passo! É com isso que você entra de qualquer celular.</p>
                        <Input autoFocus type="email" inputMode="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Seu e-mail" className="h-14 rounded-full px-6 text-base" />
                        <div className="relative">
                            <Input
                                type={showPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                                placeholder="Crie uma senha (6 ou mais)"
                                className="h-14 rounded-full px-6 pr-14 text-base"
                            />
                            <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Esconder senha' : 'Mostrar senha'} className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10">
                                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                        </div>
                    </>
                )}
            </div>

            {stepId === 'conta' ? (
                <MenuButton type="submit" variant="solid" icon={busy ? Loader2 : UserPlus} disabled={busy || !ready('conta')} label="Criar minha conta" className={busy ? '[&_svg]:animate-spin' : undefined} />
            ) : (
                <MenuButton
                    type="submit"
                    variant={ready(stepId) ? 'solid' : 'outline'}
                    icon={skippable ? ChevronRight : Check}
                    disabled={!ready(stepId)}
                    label={skippable ? 'Pular' : 'Continuar'}
                />
            )}

            {/* Progresso discreto: bolinhas, a do passo atual esticada */}
            <div className="flex items-center justify-center gap-1.5" aria-label={`Passo ${step + 1} de ${STEPS.length}`}>
                {STEPS.map((id, i) => (
                    <span key={id} className={cn('h-1.5 rounded-full transition-all duration-300', i === step ? 'w-4 bg-white' : i < step ? 'w-1.5 bg-zinc-400' : 'w-1.5 bg-zinc-700')} />
                ))}
            </div>
        </form>
    );
}
