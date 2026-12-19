'use client';

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Bell, BellRing, Download, ExternalLink, X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { MenuButton } from '@/components/club/menu-button';
import { isPlatformDomain } from '@/lib/domains';
import { cn } from '@/lib/utils';
import { capturePromoterFromUrl } from '@/lib/promoter';
import { disablePush, enablePush, getPushState, linkPushAccount, repairPush, type PushState } from '@/lib/push';
import { useFirebaseApp, useFirestore, useUser } from '@/firebase';
import { useToast } from '@/hooks/use-toast';

/**
 * App do clube (PWA) no navegador: registra o service worker do clube, guarda o convite de
 * instalação do Chrome/Edge e diz como instalar em cada aparelho. Dentro do Instagram,
 * Facebook ou TikTok não dá para instalar: aí a opção é abrir no navegador.
 */

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>; clubPath?: string };
declare global {
    interface Window { __clubInstallPrompt?: InstallPromptEvent | null }
}

/** Início do app do clube no endereço atual: "/obar" na plataforma, "" no domínio próprio. */
function currentBase(): string {
    if (!isPlatformDomain(window.location.hostname)) return '';
    const first = window.location.pathname.split('/').filter(Boolean)[0];
    return first ? `/${first}` : '';
}

/** Registra o service worker do clube (escopo só das páginas dele) e guarda o link do promoter. */
export function ClubAppSetup() {
    useEffect(() => {
        capturePromoterFromUrl();
        if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
        const base = currentBase();
        navigator.serviceWorker.register(`${base}/app/sw`, { scope: base || '/' }).catch(() => {});
    }, []);
    return null;
}

/** Convite de instalação do navegador, só se for desta casa (na plataforma cada casa é um app). */
function currentInstallPrompt(): InstallPromptEvent | null {
    const ev = window.__clubInstallPrompt;
    if (!ev) return null;
    const base = currentBase();
    return !base || base === `/${ev.clubPath}` ? ev : null;
}

export type InstallMode =
    | 'installed'   // já está aberto como app
    | 'prompt'      // Chrome/Edge/Samsung: janela de instalação do navegador
    | 'ios'         // iPhone/iPad: Compartilhar → Adicionar à Tela de Início
    | 'mac-safari'  // Safari no Mac: Arquivo → Adicionar ao Dock
    | 'in-app'      // navegador do Instagram/Facebook/TikTok: abrir no navegador
    | 'none';       // navegador sem instalação (ex.: Firefox no computador)

const subscribe = (cb: () => void) => {
    window.addEventListener('club-app-change', cb);
    const mq = window.matchMedia('(display-mode: standalone)');
    mq.addEventListener?.('change', cb);
    return () => {
        window.removeEventListener('club-app-change', cb);
        mq.removeEventListener?.('change', cb);
    };
};

function detectMode(): InstallMode {
    const ua = navigator.userAgent;
    const standalone = window.matchMedia('(display-mode: standalone)').matches
        || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) return 'installed';
    if (/Instagram|FBAN|FBAV|FB_IAB|FBIOS|Messenger|musical_ly|Bytedance|TikTok/i.test(ua)) return 'in-app';
    if (currentInstallPrompt()) return 'prompt';
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    if (ios) return 'ios';
    if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua)) return 'mac-safari';
    return 'none';
}

/** Como (e se) dá para instalar o app do clube neste aparelho. */
export function useInstallMode(): InstallMode {
    return useSyncExternalStore(subscribe, detectMode, () => 'none');
}

const isAndroid = () => /Android/i.test(navigator.userAgent);

/** Abre o endereço atual fora do Instagram/Facebook (Android: direto no Chrome). */
function androidBrowserUrl(): string {
    const { host, pathname, search, href } = window.location;
    return `intent://${host}${pathname}${search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(href)};end`;
}

/** Ação de instalar/abrir no navegador + o passo a passo quando o navegador não instala sozinho. */
function useInstallAction(mode: InstallMode) {
    const [help, setHelp] = useState<'ios' | 'mac-safari' | 'in-app-ios' | null>(null);
    const run = async () => {
        const ev = mode === 'prompt' ? currentInstallPrompt() : null;
        if (ev) {
            await ev.prompt();
            const { outcome } = await ev.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
            if (outcome === 'accepted') window.__clubInstallPrompt = null;
            window.dispatchEvent(new Event('club-app-change'));
        } else if (mode === 'in-app') {
            if (isAndroid()) window.location.href = androidBrowserUrl();
            else setHelp('in-app-ios');
        } else if (mode === 'ios' || mode === 'mac-safari') {
            setHelp(mode);
        }
    };
    return { run, help, closeHelp: () => setHelp(null) };
}

const HELP: Record<'ios' | 'mac-safari' | 'in-app-ios', { title: string; steps: ReactNode[] }> = {
    ios: {
        title: 'Instalar no iPhone',
        steps: [
            <>Toque em <b>Compartilhar</b> (o quadrado com a seta para cima).</>,
            <>Role e toque em <b>Adicionar à Tela de Início</b>.</>,
            <>Toque em <b>Adicionar</b>. Pronto: o app aparece na sua tela.</>,
        ],
    },
    'mac-safari': {
        title: 'Instalar no Mac',
        steps: [
            <>No menu, clique em <b>Arquivo</b>.</>,
            <>Escolha <b>Adicionar ao Dock</b>.</>,
            <>Clique em <b>Adicionar</b>.</>,
        ],
    },
    'in-app-ios': {
        title: 'Abrir no Safari',
        steps: [
            <>Toque nos <b>três pontinhos (⋯)</b> no canto da tela.</>,
            <>Escolha <b>Abrir no navegador externo</b> (ou <b>Abrir no Safari</b>).</>,
            <>No Safari, toque em <b>Compartilhar</b> e em <b>Adicionar à Tela de Início</b>.</>,
        ],
    },
};

function InstallHelp({ help, onClose, clubName }: { help: keyof typeof HELP | null; onClose: () => void; clubName: string }) {
    const content = help ? HELP[help] : null;
    return (
        <Dialog open={!!content} onOpenChange={open => !open && onClose()}>
            <DialogContent className="max-w-sm rounded-3xl border-white/10 bg-zinc-950 text-white">
                {content && (
                    <>
                        <DialogTitle className="text-lg font-black uppercase tracking-tight">{content.title}</DialogTitle>
                        <p className="-mt-2 text-sm text-zinc-400">O app do {clubName} fica na sua tela, como os outros apps.</p>
                        <ol className="space-y-3">
                            {content.steps.map((step, i) => (
                                <li key={i} className="flex gap-3 text-sm leading-snug">
                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-black text-black">{i + 1}</span>
                                    <span className="pt-0.5">{step}</span>
                                </li>
                            ))}
                        </ol>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}

/** Botão do menu ☰: "Instalar app" ou, no Instagram/Facebook, "Abrir no navegador". */
export function InstallAppMenuButton({ clubName }: { clubName: string }) {
    const mode = useInstallMode();
    const { run, help, closeHelp } = useInstallAction(mode);
    if (mode === 'installed' || mode === 'none') return null;
    return (
        <>
            {mode === 'in-app'
                ? <MenuButton label="Abrir no navegador" icon={ExternalLink} onClick={run} hint="Para instalar o app e receber novidades" />
                : <MenuButton label="Instalar app" icon={Download} onClick={run} hint={`O ${clubName} na sua tela inicial`} />}
            <InstallHelp help={help} onClose={closeHelp} clubName={clubName} />
        </>
    );
}

/** Cartão no perfil convidando a instalar o app (some ao fechar, por 14 dias). */
/** Liga e desliga as notificações do clube neste aparelho. */
export function usePushToggle(clubId: string | undefined, clubName: string) {
    const app = useFirebaseApp();
    const firestore = useFirestore();
    const { user } = useUser();
    const { toast } = useToast();
    const [state, setState] = useState<PushState | null>(null);
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        if (!clubId) return;
        const current = getPushState(clubId);
        setState(current);
        // Ligadas: confere (1x por dia) se este aparelho ainda está na lista do clube e refaz se sumiu
        if (current === 'on') repairPush(app, firestore, clubId).catch(e => console.warn('Conferência das notificações:', e));
    }, [clubId, app, firestore]);
    // Notificações ligadas e entrou numa conta: o aparelho passa a receber os avisos pessoais dela
    useEffect(() => {
        if (clubId && state === 'on' && user?.uid) linkPushAccount(firestore, clubId, user.uid).catch(() => {});
    }, [clubId, state, user?.uid, firestore]);

    const toggle = async () => {
        if (!clubId || !state || busy) return;
        if (state === 'needs-install') {
            toast({ title: 'Instale o app primeiro', description: `No iPhone e no iPad, as notificações do ${clubName} chegam pelo app na tela de início.` });
            return;
        }
        if (state === 'denied') {
            toast({ title: 'Notificações bloqueadas', description: 'Libere as notificações deste site nas configurações do navegador e tente de novo.' });
            return;
        }
        setBusy(true);
        try {
            const next = state === 'on' ? await disablePush(clubId) : await enablePush(app, firestore, clubId);
            setState(next);
            if (next === 'on') toast({ title: 'Notificações ativadas', description: `Você vai receber as novidades do ${clubName}.` });
            else if (state === 'on') toast({ title: 'Notificações desativadas' });
        } catch (e: any) {
            // Código do erro no aviso (ajuda a descobrir o motivo: regras, Firebase, navegador)
            console.error('Falha ao ativar as notificações:', e);
            const code = String(e?.code || e?.name || 'erro');
            toast({ variant: 'destructive', title: 'Não deu para ativar as notificações', description: `Tente de novo em instantes. (${code})` });
        } finally {
            setBusy(false);
        }
    };
    return { state, busy, toggle };
}

/** Item do menu: abre a página Notificações do clube (recebidas, ligar e escolher o que receber). */
export function PushMenuButton({ clubId, clubName, href }: { clubId: string; clubName: string; href: string }) {
    const { state } = usePushToggle(clubId, clubName);
    const on = state === 'on';
    return (
        <MenuButton
            label="Notificações"
            icon={on ? BellRing : Bell}
            href={href}
            hint={on ? 'Recebidas e o que você quer receber' : 'Ative para receber as novidades no celular'}
        />
    );
}

/** No app instalado, com as notificações desligadas: convite para ativar. */
function PushBanner({ clubId, clubName, logo, className }: { clubId: string; clubName: string; logo?: string; className?: string }) {
    const { state, busy, toggle } = usePushToggle(clubId, clubName);
    const [dismissed, setDismissed] = useState(true);
    const key = `club-push-banner:${clubId}`;
    useEffect(() => setDismissed(Date.now() < Number(localStorage.getItem(key) || 0)), [key]);
    if (dismissed || state !== 'off') return null;
    const dismiss = () => {
        localStorage.setItem(key, String(Date.now() + 14 * 24 * 60 * 60 * 1000));
        setDismissed(true);
    };
    return (
        <div className={cn('flex items-center gap-3 rounded-3xl bg-card p-3 pr-2 animate-in fade-in duration-300', className)}>
            {logo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logo} alt="" className="h-12 w-12 shrink-0 rounded-2xl object-cover" />
            )}
            <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold uppercase tracking-[0.04em]">Ativar notificações</p>
                <p className="text-xs leading-snug text-zinc-400">Festas, listas e promoções do {clubName} no celular.</p>
            </div>
            <button
                type="button"
                onClick={toggle}
                disabled={busy}
                className="h-10 shrink-0 rounded-full bg-white px-4 text-[11px] font-bold uppercase tracking-[0.06em] text-black active:scale-95 disabled:opacity-60"
            >
                Ativar
            </button>
            <button type="button" onClick={dismiss} aria-label="Fechar" className="flex h-10 w-8 shrink-0 items-center justify-center text-zinc-500 hover:text-white">
                <X className="h-4 w-4" />
            </button>
        </div>
    );
}

export function ClubAppBanner({ clubId, clubName, logo, className }: { clubId?: string; clubName: string; logo?: string; className?: string }) {
    const mode = useInstallMode();
    const { run, help, closeHelp } = useInstallAction(mode);
    const [dismissed, setDismissed] = useState(true);
    const key = 'club-app-banner';
    useEffect(() => {
        const until = Number(localStorage.getItem(`${key}:${currentBase()}`) || 0);
        setDismissed(Date.now() < until);
    }, []);
    const dismiss = () => {
        localStorage.setItem(`${key}:${currentBase()}`, String(Date.now() + 14 * 24 * 60 * 60 * 1000));
        setDismissed(true);
    };
    // Já instalado: o convite passa a ser para ativar as notificações
    if (mode === 'installed') return clubId ? <PushBanner clubId={clubId} clubName={clubName} logo={logo} className={className} /> : null;
    if (dismissed || mode === 'none') return null;

    const inApp = mode === 'in-app';
    return (
        <>
            <div className={cn('flex items-center gap-3 rounded-3xl bg-card p-3 pr-2 animate-in fade-in duration-300', className)}>
                {logo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logo} alt="" className="h-12 w-12 shrink-0 rounded-2xl object-cover" />
                )}
                <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold uppercase tracking-[0.04em]">
                        {inApp ? 'Abra no navegador' : `App do ${clubName}`}
                    </p>
                    <p className="text-xs leading-snug text-zinc-400">
                        {inApp ? 'Para instalar o app e receber as novidades.' : 'Agenda, listas e promoções na sua tela inicial.'}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={run}
                    className="h-10 shrink-0 rounded-full bg-white px-4 text-[11px] font-bold uppercase tracking-[0.06em] text-black active:scale-95"
                >
                    {inApp ? 'Abrir' : 'Instalar'}
                </button>
                <button type="button" onClick={dismiss} aria-label="Fechar" className="flex h-10 w-8 shrink-0 items-center justify-center text-zinc-500 hover:text-white">
                    <X className="h-4 w-4" />
                </button>
            </div>
            <InstallHelp help={help} onClose={closeHelp} clubName={clubName} />
        </>
    );
}

/** Lado mínimo do logo para o ícone do app ficar nítido (o Android usa 512 px). */
const APP_LOGO_MIN = 512;

/** Painel: avisa quando o logo é pequeno demais para o ícone do app ficar nítido. */
export function AppLogoWarning({ url, className }: { url?: string; className?: string }) {
    const [side, setSide] = useState<number | null>(null);
    useEffect(() => {
        setSide(null);
        if (!url) return;
        const img = new Image();
        img.onload = () => setSide(Math.min(img.naturalWidth, img.naturalHeight));
        img.src = url;
    }, [url]);
    if (side === null || side >= APP_LOGO_MIN) return null;
    return (
        <p className={cn('mx-auto max-w-sm text-center text-xs leading-snug text-amber-400', className)}>
            Seu logo tem {side}×{side} px. Para o ícone do app ficar nítido no celular, envie um de pelo menos {APP_LOGO_MIN}×{APP_LOGO_MIN} px.
        </p>
    );
}
