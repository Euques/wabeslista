import { isPlatformDomain } from '@/lib/domains';
import type { NightclubProfile } from '@/types';

/**
 * App instalável (PWA) de cada clube. Cada perfil é um app separado:
 * no domínio da plataforma ele vale para "/<slug>/..."; no domínio próprio, para o site todo.
 * Os arquivos do app ficam em "<base>/app/..." (sem ponto no nome, para passar pelo middleware).
 */

/** Início do app do clube: "/obar" no domínio da plataforma, "" no domínio próprio. */
export function clubAppBase(slug: string, hostname: string): string {
    return isPlatformDomain(hostname) ? `/${slug}` : '';
}

/** Endereço de um arquivo do app: "/obar/app/manifest", "/app/icone/512"... */
export function clubAppFile(base: string, file: string): string {
    return `${base}/app/${file}`;
}

/** Tamanhos das telas de abertura do iPhone/iPad (pontos CSS × escala), do mais comum ao menos. */
export const IOS_SPLASH_SIZES: { w: number; h: number; scale: number }[] = [
    { w: 430, h: 932, scale: 3 }, // 14/15/16 Pro Max, 15/16 Plus
    { w: 393, h: 852, scale: 3 }, // 14/15/16 Pro, 15/16
    { w: 402, h: 874, scale: 3 }, // 16 Pro
    { w: 440, h: 956, scale: 3 }, // 16 Pro Max
    { w: 428, h: 926, scale: 3 }, // 12/13/14 Pro Max, 14 Plus
    { w: 390, h: 844, scale: 3 }, // 12/13/14, 12/13 Pro
    { w: 375, h: 812, scale: 3 }, // X, XS, 11 Pro, 12/13 mini
    { w: 414, h: 896, scale: 3 }, // XS Max, 11 Pro Max
    { w: 414, h: 896, scale: 2 }, // XR, 11
    { w: 414, h: 736, scale: 3 }, // 6/7/8 Plus
    { w: 375, h: 667, scale: 2 }, // 6/7/8, SE 2/3
    { w: 820, h: 1180, scale: 2 }, // iPad Air
    { w: 834, h: 1194, scale: 2 }, // iPad Pro 11
    { w: 1024, h: 1366, scale: 2 }, // iPad Pro 12.9
    { w: 768, h: 1024, scale: 2 }, // iPad
];

/** Nome curto para baixo do ícone (até 12 letras). */
export function clubShortName(name: string): string {
    const clean = name.trim();
    if (clean.length <= 12) return clean;
    // Palavras inteiras do começo enquanto couberem ("Hotel Cambridge Bar" → "Hotel")
    let short = '';
    for (const word of clean.split(/\s+/)) {
        const next = short ? `${short} ${word}` : word;
        if (next.length > 12) break;
        short = next;
    }
    return short || clean.slice(0, 12);
}

/** Mesma versão do logo enquanto ele não muda (quebra o cache dos ícones quando muda). */
export function logoVersion(club: Pick<NightclubProfile, 'profilePictureUrl'>): string {
    // O número no fim muda quando o desenho dos ícones muda (os apps instalados buscam de novo)
    return textVersion(`${club.profilePictureUrl || ''}|icones-2`);
}

/** Código curto que muda quando o texto muda (endereços de imagem: quebra o cache). */
export function textVersion(s: string): string {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
}

/** Captura o convite de instalação antes do React carregar (vai no HTML do layout geral),
 *  com o endereço em que chegou: o convite de uma casa não serve para outra. */
export const INSTALL_PROMPT_SNIPPET =
    "window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();e.clubPath=location.pathname.split('/')[1]||'';window.__clubInstallPrompt=e;window.dispatchEvent(new Event('club-app-change'))});" +
    "window.addEventListener('appinstalled',function(){window.__clubInstallPrompt=null;window.dispatchEvent(new Event('club-app-change'))});";
