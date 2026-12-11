'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { deleteField, doc, updateDoc } from 'firebase/firestore';
import { Camera, Loader2, Trash2, UserRound } from 'lucide-react';
import { useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { usePhotoCropper } from '@/components/photo-crop';
import { useToast } from '@/hooks/use-toast';
import { ensureAccountRole, ROLE_LABELS, useAccount } from '@/lib/roles';
import { isPlatformSuperAdmin } from '@/lib/super-admin';
import { formatBrPhone, isValidBrPhone, phoneLocalDigits, toWhatsappE164 } from '@/lib/phone';
import { isValidBirthDate, todayIso } from '@/lib/birth-date';
import type { NightclubProfile } from '@/types';

const inputClass = 'h-12 w-full rounded-xl border border-white/10 bg-zinc-900 px-4 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-white/40';

/**
 * Perfil da conta (aparece no topo do menu): foto e apelido. Vale para dono, promoter e cliente.
 * A foto fica guardada no próprio documento da conta (pequena, recortada em círculo).
 */
export default function EditProfilePage() {
    const { user, account, role, isLoading } = useAccount();
    const firestore = useFirestore();
    const router = useRouter();
    const { toast } = useToast();
    const cropper = usePhotoCropper();
    const fileRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!isLoading && !user) router.push('/login');
    }, [isLoading, user, router]);

    // Dono: sem foto própria, mostra a foto da casa (como no menu)
    const clubRef = useMemoFirebase(() => (firestore && user ? doc(firestore, 'nightclubProfiles', user.uid) : null), [firestore, user]);
    const { data: club } = useDoc<NightclubProfile>(clubRef);

    const [nickname, setNickname] = useState('');
    const [photo, setPhoto] = useState<string | null>(null);
    const [phone, setPhone] = useState('');
    const [birthDate, setBirthDate] = useState('');
    const [loaded, setLoaded] = useState(false);
    useEffect(() => {
        if (loaded || isLoading || !user) return;
        setNickname(account?.nickname || '');
        setPhoto(account?.photo || null);
        setPhone(account?.whatsapp ? formatBrPhone(account.whatsapp) : '');
        setBirthDate(account?.birthDate || '');
        setLoaded(true);
    }, [account, isLoading, user, loaded]);

    const [saving, setSaving] = useState(false);

    // Super admin: aparece assim no tipo de conta (no lugar de "Dono de casa")
    const [isSuper, setIsSuper] = useState(false);
    useEffect(() => {
        if (firestore && user) isPlatformSuperAdmin(firestore, user).then(setIsSuper);
    }, [firestore, user]);

    const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        try {
            const dataUrl = await cropper.pick(file, 'avatar');
            if (dataUrl) setPhoto(dataUrl);
        } catch (err) {
            toast({ variant: 'destructive', title: 'Não foi possível usar esta imagem', description: (err as Error).message });
        }
    };

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!firestore || !user) return;
        if (birthDate && !isValidBirthDate(birthDate)) {
            toast({ variant: 'destructive', title: 'Data de nascimento inválida', description: 'Confira o dia, o mês e o ano.' });
            return;
        }
        if (phone && !isValidBrPhone(phone)) {
            toast({ variant: 'destructive', title: 'WhatsApp incompleto', description: 'Coloque o DDD e o número do celular.' });
            return;
        }
        setSaving(true);
        try {
            // Conta sem documento: cria antes de salvar (dono só quem já tem a casa antiga; o resto, cliente)
            if (!account) await ensureAccountRole(firestore, user.uid, club ? 'owner' : 'client', { email: user.email });
            const clean = nickname.trim().slice(0, 30);
            await updateDoc(doc(firestore, 'accounts', user.uid), {
                ...(user.email ? { email: user.email } : {}),
                nickname: clean ? clean : deleteField(),
                photo: photo ? photo : deleteField(),
                whatsapp: phone ? toWhatsappE164(phone) : deleteField(),
                birthDate: isValidBirthDate(birthDate) ? birthDate : deleteField(),
            });
            toast({ title: 'Perfil salvo!' });
            router.push('/perfil');
        } catch (err) {
            const code = (err as { code?: string })?.code;
            toast({
                variant: 'destructive',
                title: 'Não foi possível salvar',
                description: code === 'permission-denied' ? 'Confira se as regras do banco foram publicadas.' : 'Tente de novo.',
            });
        } finally {
            setSaving(false);
        }
    };

    const shell = (children: React.ReactNode) => (
        <div className="flex min-h-screen flex-col bg-black text-white">
            <Header />
            <main className="container mx-auto w-full max-w-md flex-1 p-4 pt-6">{children}</main>
            <Footer />
        </div>
    );

    if (isLoading || !user || !loaded) {
        return shell(<div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-zinc-500" /></div>);
    }
    if (role === 'staff') {
        return shell(<p className="py-10 text-center text-sm text-zinc-400">A conta da hostess é criada pelo clube e não tem perfil para editar.</p>);
    }

    // Igual ao topo do menu: sem foto/apelido próprios, usa os da casa (dono) ou os da conta
    const shownPhoto = photo || (role === 'owner' ? club?.profilePictureUrl : undefined) || user.photoURL || undefined;
    const fallbackName = nickname || account?.name || (role === 'owner' ? club?.name : '') || user.displayName || (user.email || '').split('@')[0];

    return shell(
        <form onSubmit={save} className="space-y-6">
            {cropper.dialog}
            <div className="flex items-center gap-3">
                <UserRound className="h-6 w-6" strokeWidth={1.75} />
                <h1 className="text-2xl font-black uppercase tracking-tight">Editar meus dados</h1>
            </div>

            <section className="flex flex-col items-center gap-4 rounded-2xl bg-card p-6">
                <Avatar className="h-28 w-28">
                    <AvatarImage src={shownPhoto} alt={fallbackName} className="object-cover" />
                    <AvatarFallback className="bg-zinc-700 text-2xl font-black">{(fallbackName || 'CL').substring(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
                <input ref={fileRef} type="file" accept="image/*" onChange={pickPhoto} className="hidden" />
                <div className="flex gap-2">
                    <button type="button" onClick={() => fileRef.current?.click()} className="flex h-10 items-center gap-2 rounded-full bg-zinc-700 px-4 text-[11px] font-bold uppercase tracking-[0.06em] hover:bg-zinc-600">
                        <Camera className="h-4 w-4" /> {photo ? 'Trocar foto' : 'Enviar foto'}
                    </button>
                    {photo && (
                        <button type="button" onClick={() => setPhoto(null)} aria-label="Tirar foto" className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-800 text-zinc-300 hover:bg-zinc-700">
                            <Trash2 className="h-4 w-4" />
                        </button>
                    )}
                </div>
                {!photo && shownPhoto && (
                    <p className="text-center text-xs text-zinc-500">
                        {role === 'owner' && club?.profilePictureUrl ? 'Sem foto própria, aparece a foto da sua casa.' : 'Esta é a foto da sua conta. Envie outra para trocar.'}
                    </p>
                )}
            </section>

            <section className="space-y-4 rounded-2xl bg-card p-4">
                <label className="block space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Apelido</span>
                    <input className={inputClass} value={nickname} onChange={e => setNickname(e.target.value)} maxLength={30} placeholder={fallbackName || 'Como quer ser chamado'} />
                </label>
                <label className="block space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">WhatsApp com DDD</span>
                    <input className={`${inputClass} ${phone && !isValidBrPhone(phone) ? 'border-red-500' : ''}`} value={phone} onChange={e => setPhone(formatBrPhone(e.target.value))} inputMode="numeric" autoComplete="tel-national" placeholder="(11) 91234-5678" />
                    <span className="block text-xs text-zinc-500">
                        {phone && !isValidBrPhone(phone) ? `Faltam números: ${phoneLocalDigits(phone).length} de 11.` : 'Só números: DDD + celular. O +55 a gente coloca.'}
                    </span>
                </label>
                <label className="block space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Data de nascimento</span>
                    <input type="date" className={`${inputClass} [color-scheme:dark]`} value={birthDate} onChange={e => setBirthDate(e.target.value)} min="1920-01-01" max={todayIso()} autoComplete="bday" />
                    <span className="block text-xs text-zinc-500">A casa usa para lembrar do seu aniversário.</span>
                </label>
                <div className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">E-mail</span>
                    <p className="flex h-12 items-center rounded-xl bg-zinc-900/60 px-4 text-sm text-zinc-400">{user.email}</p>
                </div>
                {/* Cliente não vê o tipo da conta (é o padrão de todo mundo) */}
                {(isSuper || (role && role !== 'client')) && <p className="text-xs text-zinc-500">Tipo de conta: {isSuper ? 'Super admin' : role ? ROLE_LABELS[role] : ''}</p>}
            </section>

            <button type="submit" disabled={saving} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-bold uppercase tracking-[0.06em] text-black active:scale-[0.98] disabled:opacity-50">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Salvar perfil
            </button>
        </form>,
    );
}
