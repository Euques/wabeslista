'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { doc, updateDoc } from 'firebase/firestore';
import { Cake, Camera, Check, Loader2, MessageCircle, Sparkles, X } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { usePhotoCropper } from '@/components/photo-crop';
import { useToast } from '@/hooks/use-toast';
import { ensureAccountRole, useAccount } from '@/lib/roles';
import { formatBrPhone, isValidBrPhone, phoneLocalDigits, toWhatsappE164 } from '@/lib/phone';
import { isValidBirthDate, todayIso } from '@/lib/birth-date';

/** Depois de "Agora não", volta a pedir em 3 dias. */
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;
const snoozeKey = (uid: string) => `perfil:depois:${uid}`;
/** Telas onde não cabe a janela (TV, portaria, edição do próprio perfil). */
const SKIP = [/^\/portaria/, /\/tv(\/|$)/, /^\/perfil\/editar/, /^\/sso/, /^\/redefinir-senha/];

const inputClass = 'h-12 w-full rounded-xl border border-white/10 bg-zinc-900 px-4 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-white/40';

/**
 * Logo depois de entrar, pede o que falta no perfil: foto, apelido, WhatsApp e data de nascimento.
 * Aparece por cima de qualquer página; "Agora não" adia por alguns dias.
 */
export function ProfileNudge() {
    const { user, account, role, isLoading } = useAccount();
    const firestore = useFirestore();
    const pathname = usePathname() || '';
    const { toast } = useToast();
    const cropper = usePhotoCropper();
    const fileRef = useRef<HTMLInputElement>(null);

    const [open, setOpen] = useState(false);
    const [photo, setPhoto] = useState<string | null>(null);
    const [nickname, setNickname] = useState('');
    const [phone, setPhone] = useState('');
    const [birthDate, setBirthDate] = useState('');
    const [touched, setTouched] = useState(false);
    const [saving, setSaving] = useState(false);
    const [done, setDone] = useState(false);

    const missing = {
        photo: !account?.photo,
        nickname: !account?.nickname,
        whatsapp: !account?.whatsapp,
        birthDate: !account?.birthDate,
    };
    const missingCount = Object.values(missing).filter(Boolean).length;

    useEffect(() => {
        if (isLoading || !user || role === 'staff' || done) return;
        if (SKIP.some(r => r.test(pathname))) { setOpen(false); return; }
        if (!missingCount) { setOpen(false); return; }
        // Já aberta: não mexe nos campos. (A conta chega como um objeto novo a cada atualização;
        // preencher de novo aqui apagava o que a pessoa estava digitando.)
        if (open) return;
        const snoozed = Number(localStorage.getItem(snoozeKey(user.uid)) || 0);
        if (Date.now() - snoozed < SNOOZE_MS) return;
        // Começa com o que já tem (primeiro nome no apelido)
        setPhoto(account?.photo || null);
        setNickname(account?.nickname || (account?.name || user.displayName || '').trim().split(/\s+/)[0] || '');
        setPhone(account?.whatsapp ? formatBrPhone(account.whatsapp) : '');
        setBirthDate(account?.birthDate || '');
        setOpen(true);
    }, [isLoading, user, role, account, missingCount, pathname, done, open]);

    if (!open || !user) return null;

    const later = () => {
        localStorage.setItem(snoozeKey(user.uid), String(Date.now()));
        setOpen(false);
    };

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

    const phoneOk = !phone || isValidBrPhone(phone);
    const birthOk = !birthDate || isValidBirthDate(birthDate);
    const filled = [!!photo, !!nickname.trim(), isValidBrPhone(phone), isValidBirthDate(birthDate)].filter(Boolean).length;

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        setTouched(true);
        if (!firestore || !phoneOk || !birthOk) return;
        setSaving(true);
        try {
            if (!account) await ensureAccountRole(firestore, user.uid, 'client', { email: user.email });
            const nick = nickname.trim().slice(0, 30);
            const wa = toWhatsappE164(phone);
            await updateDoc(doc(firestore, 'accounts', user.uid), {
                ...(user.email ? { email: user.email } : {}),
                ...(photo ? { photo } : {}),
                ...(nick ? { nickname: nick } : {}),
                ...(wa ? { whatsapp: wa } : {}),
                ...(isValidBirthDate(birthDate) ? { birthDate } : {}),
            });
            setDone(true);
            setOpen(false);
            toast({ title: 'Perfil atualizado!' });
            // Ainda falta algo: pede de novo só daqui a uns dias
            if (!photo || !nick || !wa || !isValidBirthDate(birthDate)) localStorage.setItem(snoozeKey(user.uid), String(Date.now()));
        } catch (err) {
            const code = (err as { code?: string })?.code;
            toast({ variant: 'destructive', title: 'Não foi possível salvar', description: code === 'permission-denied' ? 'Confira se as regras do banco foram publicadas.' : 'Tente de novo.' });
        } finally {
            setSaving(false);
        }
    };

    const name = nickname || (user.email || '').split('@')[0];

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
            {cropper.dialog}
            <form onSubmit={save} className="relative w-full max-w-md space-y-5 rounded-t-3xl bg-zinc-950 p-6 pb-8 text-white shadow-2xl ring-1 ring-white/10 sm:rounded-3xl">
                <button type="button" onClick={later} aria-label="Fechar" className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10">
                    <X className="h-5 w-5" />
                </button>

                <div className="space-y-1 pr-8">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-red-400"><Sparkles className="h-3.5 w-3.5" /> Complete seu perfil</p>
                    <h2 className="text-xl font-black uppercase leading-tight tracking-tight">Deixa a casa te reconhecer</h2>
                    <p className="text-sm text-zinc-400">Com foto, apelido, WhatsApp e aniversário, a portaria te acha rápido e você recebe os convites das festas.</p>
                </div>

                {/* Foto */}
                <div className="flex items-center gap-4">
                    <button type="button" onClick={() => fileRef.current?.click()} className="relative shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-white" aria-label={photo ? 'Trocar foto' : 'Enviar foto'}>
                        <Avatar className="h-20 w-20">
                            <AvatarImage src={photo || undefined} alt={name} className="object-cover" />
                            <AvatarFallback className="bg-zinc-800 text-xl font-black">{(name || 'CL').substring(0, 2).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-white text-black shadow">
                            {photo ? <Check className="h-4 w-4" strokeWidth={3} /> : <Camera className="h-4 w-4" />}
                        </span>
                    </button>
                    <div className="min-w-0 text-sm">
                        <p className="font-bold">{photo ? 'Foto pronta' : 'Sua foto'}</p>
                        <p className="text-xs text-zinc-400">{photo ? 'Toque para trocar.' : 'Toque na bolinha para escolher uma foto.'}</p>
                    </div>
                    <input ref={fileRef} type="file" accept="image/*" onChange={pickPhoto} className="hidden" />
                </div>

                <label className="block space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400">Apelido</span>
                    <input className={inputClass} value={nickname} onChange={e => setNickname(e.target.value)} maxLength={30} placeholder="Como quer ser chamado" autoComplete="nickname" />
                </label>

                <label className="block space-y-1.5">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400"><MessageCircle className="h-3.5 w-3.5" /> WhatsApp com DDD</span>
                    <input
                        className={`${inputClass} ${touched && !phoneOk ? 'border-red-500' : ''}`}
                        value={phone}
                        onChange={e => setPhone(formatBrPhone(e.target.value))}
                        onBlur={() => setTouched(true)}
                        inputMode="numeric"
                        autoComplete="tel-national"
                        placeholder="(11) 91234-5678"
                    />
                    {touched && !phoneOk
                        ? <span className="block text-xs text-red-400">Coloque o DDD e o número ({phoneLocalDigits(phone).length} de 11 números).</span>
                        : <span className="block text-xs text-zinc-500">Só números: DDD + celular. O +55 a gente coloca.</span>}
                </label>

                <label className="block space-y-1.5">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-400"><Cake className="h-3.5 w-3.5" /> Data de nascimento</span>
                    <input type="date" className={`${inputClass} [color-scheme:dark] ${!birthOk ? 'border-red-500' : ''}`} value={birthDate} onChange={e => setBirthDate(e.target.value)} min="1920-01-01" max={todayIso()} autoComplete="bday" />
                    <span className="block text-xs text-zinc-500">A casa lembra do seu aniversário.</span>
                </label>

                <div className="space-y-2 pt-1">
                    <button type="submit" disabled={saving || !phoneOk || !birthOk || filled === 0} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-bold uppercase tracking-[0.06em] text-black active:scale-[0.98] disabled:opacity-50">
                        {saving && <Loader2 className="h-4 w-4 animate-spin" />} Salvar
                    </button>
                    {/* Progresso discreto (igual ao do cadastro): uma bolinha por dado, as preenchidas esticadas em branco */}
                    <div className="flex items-center justify-center gap-1.5 py-1" aria-label={`${filled} de 4 preenchidos`}>
                        {[0, 1, 2, 3].map(i => (
                            <span key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i < filled ? 'w-4 bg-white' : 'w-1.5 bg-zinc-700'}`} />
                        ))}
                    </div>
                    <button type="button" onClick={later} className="h-10 w-full text-xs font-bold uppercase tracking-[0.06em] text-zinc-400 hover:text-white">Agora não</button>
                </div>
            </form>
        </div>
    );
}
