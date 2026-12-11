'use client';

import { useEffect, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
    BellRing, Cake, CalendarDays, CheckCircle2, Globe, Loader2, Megaphone, QrCode, Send, Smartphone, Tv, Users, Wine,
} from 'lucide-react';
import { useFirestore, useUser } from '@/firebase';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { CLUB_REQUEST_LIMITS as L } from '@/lib/club-requests';

const ADVANTAGES = [
    { icon: CalendarDays, title: 'Agenda com flyer', text: 'Suas festas num site com a cara da casa, e cada link chega no WhatsApp com a prévia da festa.' },
    { icon: QrCode, title: 'Lista VIP com QR code', text: 'O cliente coloca o nome em segundos e recebe o QR. Na porta, a hostess faz o check-in pelo celular.' },
    { icon: Cake, title: 'Aniversários', text: 'O aniversariante cria a lista dele com foto e chama os amigos por um link próprio.' },
    { icon: Megaphone, title: 'Promoters', text: 'Cada promoter tem o link dele e acompanha quantos nomes trouxe e quantos entraram.' },
    { icon: Users, title: 'Equipe', text: 'Gerentes e hostess com a conta deles, cada um vendo só o que precisa.' },
    { icon: Tv, title: 'TV da casa', text: 'A agenda e as promoções na TV do bar, atualizadas sozinhas.' },
    { icon: Smartphone, title: 'App da casa', text: 'O cliente instala o app da sua casa no celular, com o seu logo.' },
    { icon: BellRing, title: 'Notificações', text: 'Avise quem instalou o app sobre a festa de hoje e as promoções.' },
    { icon: Wine, title: 'Cardápio', text: 'Bebidas, porções e preços no site e na TV.' },
    { icon: Globe, title: 'Domínio próprio', text: 'O site no endereço da sua casa, com a sua marca do começo ao fim.' },
];

type Form = { clubName: string; city: string; contactName: string; whatsapp: string; email: string; instagram: string; message: string };
const EMPTY: Form = { clubName: '', city: '', contactName: '', whatsapp: '', email: '', instagram: '', message: '' };

/**
 * Página para donos de casa: as vantagens da plataforma e o pedido para montar a casa.
 * O pedido só fica registrado (não cria casa): a equipe (super admin) monta e escolhe o dono.
 */
export default function ForClubsPage() {
    const firestore = useFirestore();
    const { user } = useUser();
    const [form, setForm] = useState<Form>(EMPTY);
    const [busy, setBusy] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (user) setForm(f => ({ ...f, email: f.email || user.email || '', contactName: f.contactName || user.displayName || '' }));
    }, [user]);

    const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [k]: e.target.value.slice(0, L[k]) }));

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        const clean = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) as Form;
        if (clean.clubName.length < 2 || clean.city.length < 2 || clean.contactName.length < 2) { setError('Preencha o nome da casa, a cidade e o seu nome.'); return; }
        if (clean.whatsapp.replace(/\D/g, '').length < 10) { setError('Coloque um WhatsApp com DDD.'); return; }
        if (!firestore) return;
        setBusy(true);
        try {
            await addDoc(collection(firestore, 'clubRequests'), {
                clubName: clean.clubName,
                city: clean.city,
                contactName: clean.contactName,
                whatsapp: clean.whatsapp,
                ...(clean.email ? { email: clean.email } : {}),
                ...(clean.instagram ? { instagram: clean.instagram.replace(/^@/, '') } : {}),
                ...(clean.message ? { message: clean.message } : {}),
                ...(user ? { uid: user.uid } : {}),
                status: 'new',
                createdAt: serverTimestamp(),
            });
            setSent(true);
        } catch {
            setError('Não deu para enviar agora. Tente de novo em instantes.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="flex min-h-screen flex-col bg-black text-white">
            <Header />
            <main className="mx-auto w-full max-w-5xl flex-1 space-y-14 px-4 py-12 lg:px-6">
                <section className="space-y-4 text-center">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-400">Para casas noturnas, bares e eventos</p>
                    <h1 className="text-3xl font-black uppercase tracking-tighter md:text-5xl">Sua casa cheia, com tudo num lugar só</h1>
                    <p className="mx-auto max-w-2xl text-base text-zinc-400 md:text-lg">
                        Agenda, lista VIP, aniversários, promoters e portaria com QR code. A gente monta a sua casa na plataforma e você só cuida da festa.
                    </p>
                    <a href="#pedido" className="inline-flex h-12 items-center justify-center rounded-full bg-white px-8 text-sm font-bold uppercase tracking-[0.04em] text-black hover:bg-zinc-200">
                        Quero minha casa na plataforma
                    </a>
                </section>

                <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {ADVANTAGES.map(({ icon: Icon, title, text }) => (
                        <div key={title} className="space-y-2 rounded-2xl bg-card p-5">
                            <Icon className="h-6 w-6 text-red-500" strokeWidth={1.75} />
                            <h2 className="text-base font-black uppercase tracking-tight">{title}</h2>
                            <p className="text-sm text-zinc-400">{text}</p>
                        </div>
                    ))}
                </section>

                <section id="pedido" className="mx-auto max-w-xl scroll-mt-24 space-y-5 rounded-3xl bg-card p-6 md:p-8">
                    {sent ? (
                        <div className="space-y-3 py-6 text-center">
                            <CheckCircle2 className="mx-auto h-12 w-12 text-green-500" />
                            <h2 className="text-xl font-black uppercase">Pedido enviado!</h2>
                            <p className="text-sm text-zinc-400">A nossa equipe vai falar com você pelo WhatsApp para montar a sua casa.</p>
                        </div>
                    ) : (
                        <>
                            <div className="space-y-1 text-center">
                                <h2 className="text-xl font-black uppercase">Peça para montar a sua casa</h2>
                                <p className="text-sm text-zinc-400">Mande os dados e a equipe fala com você. Sem custo para conversar.</p>
                            </div>
                            <form onSubmit={submit} className="space-y-3">
                                <Input placeholder="Nome da casa *" value={form.clubName} onChange={set('clubName')} />
                                <Input placeholder="Cidade *" value={form.city} onChange={set('city')} />
                                <Input placeholder="Seu nome *" value={form.contactName} onChange={set('contactName')} />
                                <Input placeholder="WhatsApp com DDD *" inputMode="tel" value={form.whatsapp} onChange={set('whatsapp')} />
                                <Input placeholder="E-mail" type="email" value={form.email} onChange={set('email')} />
                                <Input placeholder="Instagram da casa" value={form.instagram} onChange={set('instagram')} />
                                <Textarea placeholder="Conte um pouco da casa (opcional)" rows={3} value={form.message} onChange={set('message')} />
                                {error && <p className="text-sm text-red-400">{error}</p>}
                                <button type="submit" disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-bold uppercase tracking-[0.04em] text-black hover:bg-zinc-200 disabled:opacity-60">
                                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Enviar pedido
                                </button>
                                <p className="text-center text-xs text-zinc-500">O pedido não cria a casa sozinho: a equipe confere e monta com você.</p>
                            </form>
                        </>
                    )}
                </section>
            </main>
            <Footer />
        </div>
    );
}
