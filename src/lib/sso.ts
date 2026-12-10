import { isPlatformDomain, PLATFORM_HOST } from '@/lib/domains';

/** No domínio próprio de uma casa (fora da plataforma e do computador de testes). */
export function isCustomDomainHost(hostname: string) {
    return !!hostname && !isPlatformDomain(hostname);
}

/**
 * Link para entrar com a conta da plataforma e voltar logado a este endereço.
 * Se a página tem ?volta=<caminho>, volta direto para lá.
 */
export function platformLoginUrl() {
    const { origin, pathname, search } = window.location;
    const back = new URLSearchParams(search).get('volta');
    const target = back && back.startsWith('/') && !back.startsWith('//') ? origin + back : origin + pathname + search;
    return `https://${PLATFORM_HOST}/sso?volta=${encodeURIComponent(target)}`;
}
