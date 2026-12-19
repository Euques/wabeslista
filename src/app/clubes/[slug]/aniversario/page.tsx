'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { collection, doc, getDocs, increment, updateDoc, limit, orderBy, query, serverTimestamp, setDoc, Timestamp, where, writeBatch } from 'firebase/firestore';
import { AlertCircle, ArrowLeft, Cake, Calendar, Camera, Check, ChevronRight, Eye, EyeOff, Gift, Loader2 } from 'lucide-react';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, type AuthError } from 'firebase/auth';
import { useAuth, useFirestore } from '@/firebase';
import { useClubBySlug } from '@/hooks/use-club-by-slug';
import type { Event } from '@/types';
import { Header } from '@/components/header';
import { BackToClubCard } from '@/components/club/back-to-club-card';
import { DashedDivider, MenuButton, SectionTitle } from '@/components/club/menu-button';
import { ManagedImage } from '@/components/managed-image';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { bdayLabel, cn, EVENT_QUERY_LOOKBACK_MS, formatInBRT, getClubUrl, isEventOver } from '@/lib/utils';
import { getClubPagePath, getGuestListPath, publicNameId } from '@/lib/guest-list';
import { usePhotoCropper } from '@/components/photo-crop';
import { ClubFooter } from '@/components/club/club-footer';
import { SharePageButton } from '@/components/club/share-page-button';
import { EventDateLine } from '@/components/club/event-date-line';
import { formatBrPhone, isValidBrPhone, phoneLocalDigits, toWhatsappE164 } from '@/lib/phone';
import { isValidBirthDate, todayIso } from '@/lib/birth-date';
import { isHostessAccount } from '@/lib/staff';
import { ensureAccountRole, useAccount, type Account } from '@/lib/roles';
import { notifyServer } from '@/lib/notify-client';

function normalizeName(name: string) {
    return name.replace(/\s+/g, ' ').trim().toUpperCase();
}

/** Mesma chave usada pela página da lista para lembrar os QR codes deste aparelho. */
function listStorageKey(eventId: string, listId: string) {
    return `vip-list:${eventId}:${listId}`;
}

/** Passos do cadastro, um campo por vez. */
type StepId = 'foto' | 'nome' | 'apelido' | 'nascimento' | 'whatsapp' | 'conta' | 'confirmar';
const DATA_STEPS: StepId[] = ['foto', 'nome', 'apelido', 'nascimento', 'whatsapp'];
const STEP_TITLES: Record<StepId, string> = {
    foto: 'Sua foto',
    nome: 'Seu nome',
    apelido: 'Como te chamam?',
    nascimento: 'Quando você nasceu?',
    whatsapp: 'Seu WhatsApp',
    conta: 'Crie sua conta',
    confirmar: 'Tudo certo?',
};

/** Cliente cria a própria lista de aniversário: escolhe o evento, preenche os dados e manda a foto. */
export default function BirthdayPage() {
    const { slug } = useParams();
    const router = useRouter();
    const firestore = useFirestore();
    const { toast } = useToast();
    const { club, isLoading: isClubLoading } = useClubBySlug(slug);
    // Logado: a lista fica na conta (aparece em Minhas listas, em qualquer aparelho)
    const { user, role, account, isLoading: isAccountLoading } = useAccount();
    const personUid = user && role && role !== 'staff' ? user.uid : null;
    const auth = useAuth();

    const [hostname, setHostname] = useState('');
    useEffect(() => setHostname(window.location.hostname), []);

    const [events, setEvents] = useState<Event[] | null>(null);
    const [selected, setSelected] = useState<Event | null>(null);
    const [name, setName] = useState('');
    const [birthDate, setBirthDate] = useState('');
    const [phone, setPhone] = useState('');
    const [photo, setPhoto] = useState<string | null>(null);
    const [nickname, setNickname] = useState('');
    // Conta no último passo (quem não está logado)
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [hasAccount, setHasAccount] = useState(false);
    // Já cadastrado: começa com os dados da conta (nome, apelido, nascimento, WhatsApp e foto)
    useEffect(() => {
        if (!personUid || !account) return;
        const fullName = account.name || user?.displayName || '';
        if (fullName) setName(prev => prev || fullName.toUpperCase());
        if (account.nickname) setNickname(prev => prev || account.nickname!);
        if (account.birthDate) setBirthDate(prev => prev || account.birthDate!);
        if (account.whatsapp) setPhone(prev => prev || formatBrPhone(account.whatsapp!));
        if (account.photo) setPhoto(prev => prev || account.photo!);
    }, [personUid, account, user?.displayName]);

    // Passos: sem conta, todos + e-mail e senha no fim; logado, só o que falta na conta + confirmar.
    // Calculado uma vez ao escolher a festa (não muda enquanto a pessoa preenche).
    const [steps, setSteps] = useState<StepId[] | null>(null);
    const [step, setStep] = useState(0);
    useEffect(() => {
        if (!selected) { setSteps(null); setStep(0); return; }
        if (steps || isAccountLoading) return;
        if (!personUid) { setSteps([...DATA_STEPS, 'conta']); return; }
        const a = account;
        const fullName = (a?.name || user?.displayName || '').trim();
        const missing = DATA_STEPS.filter(id => {
            if (id === 'foto') return !a?.photo;
            if (id === 'nome') return !fullName.includes(' ');
            if (id === 'apelido') return !a?.nickname;
            if (id === 'nascimento') return !isValidBirthDate(a?.birthDate);
            return !a?.whatsapp;
        });
        setSteps([...missing, 'confirmar']);
    }, [selected, steps, isAccountLoading, personUid, account, user?.displayName]);
    const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
    const cropper = usePhotoCropper();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);

    // Próximos eventos do clube
    useEffect(() => {
        if (!firestore || !club?.id) return;
        const since = Timestamp.fromMillis(Date.now() - EVENT_QUERY_LOOKBACK_MS);
        getDocs(query(collection(firestore, 'nightclubProfiles', club.id, 'agenda'), where('date', '>=', since), orderBy('date', 'asc'), limit(30)))
            .then(snap => {
                // Só as festas que não terminaram e com aniversariantes habilitado (ausente = habilitado)
                const list = snap.docs.map(d => ({ ...(d.data() as Event), id: d.id })).filter(ev => ev.birthdaysEnabled !== false && !isEventOver(ev));
                setEvents(list);
                // Veio do botão da página do evento (?evento=<id>): já deixa o evento escolhido
                const wanted = new URLSearchParams(window.location.search).get('evento');
                const match = wanted ? list.find(ev => ev.id === wanted) : undefined;
                if (match) setSelected(match);
            })
            .catch(err => {
                console.error('Erro ao carregar eventos:', err);
                setEvents([]);
            });
    }, [firestore, club?.id]);

    const handlePhoto = async (file?: File) => {
        if (!file) return;
        setIsProcessingPhoto(true);
        try {
            const data = await cropper.pick(file, 'birthday');
            if (data) setPhoto(data);
        } catch (e: any) {
            toast({ variant: 'destructive', title: 'Não foi possível usar esta foto', description: e?.message });
        } finally {
            setIsProcessingPhoto(false);
        }
    };

    const cleanName = normalizeName(name);
    const phoneOk = !phone || isValidBrPhone(phone);
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

    // O passo atual pode seguir?
    const stepId: StepId | undefined = steps?.[step];
    const stepReady = (id?: StepId) => {
        switch (id) {
            case 'foto': return !!photo && !isProcessingPhoto;
            case 'nome': return cleanName.length >= 2 && cleanName.includes(' ');
            case 'apelido': return true;
            case 'nascimento': return isValidBirthDate(birthDate);
            case 'whatsapp': return phoneOk;
            case 'conta': return emailOk && password.length >= 6;
            default: return true;
        }
    };
    const goNext = () => {
        if (!steps || !stepReady(stepId)) return;
        if (step < steps.length - 1) setStep(step + 1);
    };
    const goBack = () => setStep(s => Math.max(0, s - 1));

    // Guarda na conta o que ela ainda não tinha (não troca o que a pessoa já cadastrou)
    const fillAccount = async (uid: string, current: Account | null) => {
        if (!firestore) return;
        const nick = nickname.trim().slice(0, 30);
        const wa = toWhatsappE164(phone);
        const data: Record<string, string> = {};
        if (!current?.name && cleanName.includes(' ')) data.name = cleanName.slice(0, 60);
        if (!current?.nickname && nick) data.nickname = nick;
        if (!current?.birthDate && isValidBirthDate(birthDate)) data.birthDate = birthDate;
        if (!current?.whatsapp && wa) data.whatsapp = wa;
        if (!current?.photo && photo) data.photo = photo;
        if (Object.keys(data).length) await updateDoc(doc(firestore, 'accounts', uid), data).catch(err => console.warn('Perfil não atualizado:', err));
    };

    const authErrorText = (code?: string) => {
        switch (code) {
            case 'auth/email-already-in-use': return 'Este e-mail já tem conta. Toque em "Já tenho conta" e coloque sua senha.';
            case 'auth/invalid-email': return 'Confira o e-mail.';
            case 'auth/weak-password': return 'A senha precisa de pelo menos 6 caracteres.';
            case 'auth/user-not-found':
            case 'auth/wrong-password':
            case 'auth/invalid-credential': return 'E-mail ou senha incorretos.';
            case 'auth/too-many-requests': return 'Muitas tentativas. Espere alguns minutos.';
            default: return 'Tente de novo em instantes.';
        }
    };

    // Último passo: cria (ou entra na) conta, completa o perfil e cria a lista
    const finish = async (withAccount: boolean) => {
        if (!firestore || !club || !selected || !photo || cleanName.length < 2 || isSubmitting) return;
        setIsSubmitting(true);
        let uid = personUid;
        try {
            if (!uid && withAccount) {
                if (isHostessAccount(email.trim())) throw Object.assign(new Error('hostess'), { code: 'auth/invalid-credential' });
                const cred = hasAccount
                    ? await signInWithEmailAndPassword(auth, email.trim(), password)
                    : await createUserWithEmailAndPassword(auth, email.trim(), password);
                uid = cred.user.uid;
                const acc = await ensureAccountRole(firestore, uid, 'client', { email: cred.user.email, name: cleanName });
                if (!hasAccount) notifyServer({ type: 'cadastro', clubId: club.id });
                await fillAccount(uid, acc);
            } else if (uid) {
                await fillAccount(uid, account);
            }
        } catch (err) {
            const code = (err as AuthError)?.code;
            toast({ variant: 'destructive', title: hasAccount ? 'Não foi possível entrar' : 'Não foi possível criar a conta', description: authErrorText(code) });
            setIsSubmitting(false);
            return;
        }
        await createList(uid);
    };

    const createList = async (personUid: string | null) => {
        if (!firestore || !club || !selected || !photo) return;
        try {
            const listsCol = collection(firestore, 'nightclubProfiles', club.id, 'agenda', selected.id, 'guestLists');
            const listRef = doc(listsCol);

            // 1) A lista de aniversário
            const listData = {
                title: bdayLabel(cleanName),
                type: 'birthday',
                isActive: true,
                isPublic: false,
                guestCount: 0,
                maxGuests: null,
                closesAt: null,
                createdAt: serverTimestamp(),
                birthday: { name: cleanName, photo },
                ...(personUid ? { ownerUid: personUid } : {}),
            };
            // Regras antigas (sem ownerUid): cria sem o vínculo, o resto segue igual
            await setDoc(listRef, listData).catch(async (err) => {
                if (!personUid || (err as { code?: string })?.code !== 'permission-denied') throw err;
                const { ownerUid: _ignored, ...rest } = listData as typeof listData & { ownerUid?: string };
                await setDoc(listRef, rest);
            });

            // 2) O próprio aniversariante como primeiro nome (com o QR dele)
            const guestRef = doc(collection(listRef, 'guests'));
            const guestData: Record<string, unknown> = {
                name: cleanName,
                createdAt: serverTimestamp(),
                checkedIn: false,
                submissionId: guestRef.id,
                isBirthdayPerson: true,
            };
            if (personUid) guestData.uid = personUid;
            const cleanPhone = phone.replace(/[^\d+]/g, '').slice(0, 20);
            if (cleanPhone) guestData.phone = cleanPhone;
            if (birthDate) guestData.birthDate = birthDate;
            const batch = writeBatch(firestore);
            batch.set(guestRef, guestData);
            // Cópia só com o nome, para a aniversariante acompanhar o check-in de todos
            batch.set(doc(listRef, 'guestNames', await publicNameId(guestRef.id)), {
                name: cleanName,
                createdAt: serverTimestamp(),
            });
            batch.update(listRef, { guestCount: increment(1) });
            await batch.commit();
            // Dono e gerente: um aviso por lista de aniversário nova
            notifyServer({ type: 'aniversario', clubId: club.id, eventId: selected.id, listId: listRef.id });

            // Minhas listas: o ingresso do aniversariante na conta (se falhar, a lista já está criada)
            if (personUid) {
                await setDoc(doc(firestore, 'accounts', personUid, 'tickets', guestRef.id), {
                    clubId: club.id,
                    clubSlug: club.slug,
                    clubName: club.name,
                    eventId: selected.id,
                    eventTitle: selected.title || '',
                    eventDate: selected.date ?? null,
                    listId: listRef.id,
                    listTitle: bdayLabel(cleanName),
                    guestId: guestRef.id,
                    name: cleanName,
                    isBirthdayPerson: true,
                    createdAt: serverTimestamp(),
                }).catch(err => console.warn('Ingresso não salvo na conta:', err));
            }

            try {
                localStorage.setItem(listStorageKey(selected.id, listRef.id), JSON.stringify([{ id: guestRef.id, name: cleanName }]));
                localStorage.setItem(`birthday-owner:${listRef.id}`, '1');
            } catch {}

            toast({ title: 'Sua lista de aniversário está pronta! 🎂', description: 'Agora é só compartilhar o link com os amigos.' });
            router.push(getGuestListPath(club.slug, selected.id, listRef.id, hostname));
        } catch (err) {
            console.error('Erro ao criar lista de aniversário:', err);
            toast({ variant: 'destructive', title: 'Não foi possível criar a lista', description: 'Tente novamente em instantes.' });
            setIsSubmitting(false);
        }
    };

    if (isClubLoading) {
        return <div className="flex min-h-screen bg-black items-center justify-center"><Loader2 className="w-10 h-10 animate-spin text-primary" /></div>;
    }

    if (!club) {
        return (
            <div className="flex flex-col min-h-screen bg-black items-center justify-center p-6 text-center space-y-4 text-white">
                <AlertCircle className="w-14 h-14 text-red-500" />
                <h1 className="text-2xl font-black uppercase tracking-tighter">Clube não encontrado</h1>
            </div>
        );
    }

    return (
        <div className="flex flex-col min-h-screen bg-black text-white font-sans">
            <Header
                title={club.name.toUpperCase()} titleImage={club.headerLogoUrl}
                backUrl={getClubUrl({ slug: club.slug, customDomain: club.customDomain }, hostname)}
                clubSlug={club.slug}
                clubCustomDomain={club.customDomain}
            />

            <main className="flex-1 flex justify-center px-4 pb-10">
                <div className="w-full max-w-md space-y-6">
                    <BackToClubCard club={club} hostname={hostname} />

                    <div className="space-y-2 pt-2 text-center">
                        <p className="text-xs uppercase tracking-[0.06em] text-zinc-500">É aniversariante?</p>
                        <h1 className="text-2xl font-semibold uppercase tracking-[0.06em]">Comemore seu aniversário</h1>
                        <p className="text-sm text-zinc-400">
                            Escolha a festa, mande sua foto e ganhe um link para os amigos colocarem o nome na sua lista.
                        </p>
                    </div>

                    <DashedDivider />

                    {!selected ? (
                        // Passo 1: escolher a festa
                        <section className="space-y-3">
                            <SectionTitle>1 · Escolha a festa</SectionTitle>
                            {events === null ? (
                                <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-zinc-500" /></div>
                            ) : events.length === 0 ? (
                                <p className="py-10 text-center text-sm text-zinc-500">Nenhuma festa com aniversário disponível no momento.</p>
                            ) : (
                                events.map(ev => (
                                    <button
                                        key={ev.id}
                                        type="button"
                                        onClick={() => setSelected(ev)}
                                        className="group flex w-full items-center gap-4 rounded-2xl bg-card p-2.5 pr-5 text-left transition hover:bg-zinc-800 active:scale-[0.98]"
                                    >
                                        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-zinc-800">
                                            {ev.flyerUrl
                                                ? <ManagedImage src={ev.flyerUrl} alt={ev.title} fill className="object-cover object-top" />
                                                : <Calendar className="m-5 h-6 w-6 text-zinc-600" />}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <EventDateLine date={ev.date} className="text-lg leading-tight" />
                                            <p className="mt-1 truncate text-[13px] font-medium uppercase tracking-[0.06em] text-zinc-400">{ev.title}</p>
                                        </div>
                                        <ChevronRight className="h-5 w-5 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} />
                                    </button>
                                ))
                            )}
                        </section>
                    ) : (
                        // Passo 2: os dados, um campo por vez
                        <form onSubmit={(e) => { e.preventDefault(); if (stepId === 'conta') finish(true); else if (stepId === 'confirmar') finish(false); else goNext(); }} className="space-y-6">
                            <section className="space-y-3">
                                <SectionTitle>Festa escolhida</SectionTitle>
                                <div className="flex items-center gap-4 rounded-2xl bg-card p-2.5 pr-3">
                                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-zinc-800">
                                        {selected.flyerUrl && <ManagedImage src={selected.flyerUrl} alt={selected.title} fill className="object-cover object-top" />}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <EventDateLine date={selected.date} className="text-lg leading-tight" />
                                        <p className="mt-1 truncate text-[13px] font-medium uppercase tracking-[0.06em] text-zinc-400">{selected.title}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setSelected(null)}
                                        className="shrink-0 rounded-full px-3 py-2 text-[11px] uppercase tracking-[0.06em] text-zinc-300 transition hover:bg-white/10"
                                    >
                                        Trocar
                                    </button>
                                </div>
                                {selected.birthdayRules && (
                                    <p className="flex items-start justify-center gap-2 px-2 pt-1 text-center text-sm uppercase leading-relaxed tracking-[0.08em] text-zinc-200">
                                        <Gift className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.75} />
                                        <span className="whitespace-pre-wrap">{selected.birthdayRules}</span>
                                    </p>
                                )}
                            </section>

                            <DashedDivider />

                            {!steps || !stepId ? (
                                <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-zinc-500" /></div>
                            ) : (
                            <section className="space-y-5">
                                {/* Título do passo (o progresso fica pequeno, embaixo) */}
                                <div>
                                    <div className="relative flex items-center justify-center">
                                        {step > 0 && (
                                            <button type="button" onClick={goBack} aria-label="Voltar" className="absolute left-0 flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white">
                                                <ArrowLeft className="h-4 w-4" />
                                            </button>
                                        )}
                                        <h2 className="text-lg font-semibold uppercase tracking-[0.06em]">{STEP_TITLES[stepId]}</h2>
                                    </div>
                                </div>

                                {/* Um campo por vez */}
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
                                                {isProcessingPhoto ? (
                                                    <Loader2 className="h-6 w-6 animate-spin" />
                                                ) : photo ? (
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
                                                {photo ? 'Toque na foto para trocar' : 'A portaria usa para te reconhecer'}
                                            </p>
                                        </div>
                                    )}

                                    {stepId === 'nome' && (
                                        <>
                                            <Input
                                                autoFocus
                                                value={name}
                                                onChange={(e) => setName(e.target.value)}
                                                maxLength={80}
                                                autoComplete="name"
                                                placeholder="Nome e sobrenome"
                                                className="h-14 rounded-full px-6 text-base"
                                            />
                                            <p className="text-center text-[11px] text-zinc-500">É o nome que aparece na lista e na portaria.</p>
                                        </>
                                    )}

                                    {stepId === 'apelido' && (
                                        <>
                                            <Input
                                                autoFocus
                                                value={nickname}
                                                onChange={(e) => setNickname(e.target.value)}
                                                maxLength={30}
                                                autoComplete="nickname"
                                                placeholder={cleanName ? `Ex.: ${cleanName.split(' ')[0].charAt(0) + cleanName.split(' ')[0].slice(1).toLowerCase()}` : 'Apelido'}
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
                                                onChange={(e) => setBirthDate(e.target.value)}
                                                min="1920-01-01"
                                                max={todayIso()}
                                                autoComplete="bday"
                                                className={cn(
                                                    'h-14 rounded-full px-6 text-base [color-scheme:dark]',
                                                    '[&::-webkit-calendar-picker-indicator]:opacity-50',
                                                    !birthDate && 'text-muted-foreground',
                                                )}
                                            />
                                            <p className="text-center text-[11px] text-zinc-500">Só a casa vê.</p>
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
                                                onChange={(e) => setPhone(formatBrPhone(e.target.value))}
                                                maxLength={20}
                                                placeholder="(11) 91234-5678"
                                                className={cn('h-14 rounded-full px-6 text-base', !phoneOk && 'border-red-500')}
                                            />
                                            <p className={cn('text-center text-[11px]', phoneOk ? 'text-zinc-500' : 'text-red-400')}>
                                                {phoneOk ? 'Opcional. Só a casa vê.' : `Coloque o DDD e o número (${phoneLocalDigits(phone).length} de 11).`}
                                            </p>
                                        </>
                                    )}

                                    {stepId === 'conta' && (
                                        <>
                                            {hasAccount ? (
                                                <p className="text-center text-sm text-zinc-400">Entre para guardar a lista na sua conta.</p>
                                            ) : (
                                                <div className="space-y-2 text-center">
                                                    <p className="text-sm text-zinc-300">Último passo! Com a sua conta você:</p>
                                                    <ul className="mx-auto inline-block space-y-1.5 text-left text-[13px] text-zinc-400">
                                                        <li className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-green-400" strokeWidth={3} /> Vê seus convidados chegando em tempo real</li>
                                                        <li className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-green-400" strokeWidth={3} /> Acompanha sua lista de qualquer celular</li>
                                                        <li className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-green-400" strokeWidth={3} /> Coloca seu nome nas próximas listas com um toque</li>
                                                    </ul>
                                                </div>
                                            )}
                                            <Input
                                                autoFocus
                                                type="email"
                                                inputMode="email"
                                                autoComplete="email"
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                placeholder="Seu e-mail"
                                                className="h-14 rounded-full px-6 text-base"
                                            />
                                            <div className="relative">
                                                <Input
                                                    type={showPassword ? 'text' : 'password'}
                                                    autoComplete={hasAccount ? 'current-password' : 'new-password'}
                                                    value={password}
                                                    onChange={(e) => setPassword(e.target.value)}
                                                    placeholder={hasAccount ? 'Sua senha' : 'Crie uma senha (6 ou mais)'}
                                                    className="h-14 rounded-full px-6 pr-14 text-base"
                                                />
                                                <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Esconder senha' : 'Mostrar senha'} className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10">
                                                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                                </button>
                                            </div>
                                            <button type="button" onClick={() => setHasAccount(v => !v)} className="block w-full py-1 text-center text-[11px] uppercase tracking-[0.06em] text-zinc-400 hover:text-white">
                                                {hasAccount ? 'Não tenho conta · criar agora' : 'Já tenho conta · entrar'}
                                            </button>
                                        </>
                                    )}

                                    {stepId === 'confirmar' && (
                                        <div className="flex items-center gap-4 rounded-2xl bg-card p-4">
                                            {photo && (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img src={photo} alt="" className="h-16 w-16 shrink-0 rounded-full object-cover" />
                                            )}
                                            <div className="min-w-0 space-y-0.5">
                                                <p className="truncate text-sm font-bold uppercase tracking-[0.06em]">{cleanName}</p>
                                                {nickname.trim() && <p className="truncate text-xs text-zinc-400">{nickname.trim()}</p>}
                                                {isValidBirthDate(birthDate) && <p className="text-xs text-zinc-400">Nasc. {birthDate.split('-').reverse().join('/')}</p>}
                                                {phone && <p className="text-xs text-zinc-400">{phone}</p>}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <input
                                    ref={fileRef}
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => { handlePhoto(e.target.files?.[0]); e.target.value = ''; }}
                                />
                                {cropper.dialog}

                                {stepId === 'conta' || stepId === 'confirmar' ? (
                                    <MenuButton
                                        type="submit"
                                        variant="solid"
                                        icon={isSubmitting ? Loader2 : Cake}
                                        disabled={isSubmitting || !stepReady(stepId)}
                                        label={stepId === 'conta' ? (hasAccount ? 'Entrar e criar minha lista' : 'Cadastrar e criar minha lista') : 'Criar minha lista'}
                                        className={isSubmitting ? '[&_svg]:animate-spin' : undefined}
                                    />
                                ) : (
                                    <MenuButton
                                        type="submit"
                                        variant={stepReady(stepId) ? 'solid' : 'outline'}
                                        icon={stepReady(stepId) && (stepId === 'apelido' || stepId === 'whatsapp') && !(stepId === 'apelido' ? nickname.trim() : phone) ? ChevronRight : Check}
                                        disabled={!stepReady(stepId)}
                                        label={(stepId === 'apelido' && !nickname.trim()) || (stepId === 'whatsapp' && !phone) ? 'Pular' : 'Continuar'}
                                    />
                                )}

                                {/* Progresso discreto: bolinhas, a do passo atual esticada */}
                                {steps.length > 1 && (
                                    <div className="flex items-center justify-center gap-1.5" aria-label={`Passo ${step + 1} de ${steps.length}`}>
                                        {steps.map((id, i) => (
                                            <span key={id} className={cn('h-1.5 rounded-full transition-all duration-300', i === step ? 'w-4 bg-white' : i < step ? 'w-1.5 bg-zinc-400' : 'w-1.5 bg-zinc-700')} />
                                        ))}
                                    </div>
                                )}

                                {stepId === 'conta' && (
                                    <button type="button" onClick={() => finish(false)} disabled={isSubmitting} className="block w-full py-1 text-center text-[11px] uppercase tracking-[0.06em] text-zinc-500 hover:text-zinc-300">
                                        Criar sem conta
                                    </button>
                                )}
                            </section>
                            )}
                        </form>
                    )}

                    <DashedDivider />
                    <SectionTitle className="pt-3">Conhece alguém que vai comemorar aniversário?</SectionTitle>
                    <SharePageButton label="Mostrar para um amigo" title={`Comemore seu aniversário no ${club.name}`} text="Crie sua lista de aniversário e chame os amigos." />
                </div>
            </main>
            <ClubFooter club={club} />
        </div>
    );
}
