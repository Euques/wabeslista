/**
 * Domínios da plataforma e endereços reservados. Sem dependências (Firebase, date-fns...)
 * para poder ser usado pelo middleware, que roda no Edge.
 */
/**
 * Primeiros segmentos de rota que são da plataforma (não podem ser slug de clube):
 * no domínio da plataforma, qualquer outro "/<slug>" é o perfil do clube.
 */
export const RESERVED_SLUGS = [
  'admin', 'super-admin', 'login', 'signup', 'portaria', 'api', 'clubes', 'eventos',
  'listas', 'aniversario', 'aniversariantes', 'cardapio', 'promoter', 'redefinir-senha', 'perfil', 'gerente', 'produtor', 'hostess', 'sso', 'para-casas', '_next',
];

/** Endereço principal da plataforma (cadastro de casas, painel). */
export const PLATFORM_HOST = 'club.wabes.com.br';

export const MAIN_DOMAINS = [
  'localhost',
  'club.wabes.com.br',
  'hotel-18335577-9b035.web.app',
  'hotel-18335577-9b035.firebaseapp.com',
  'vercel.app',
  'hosted.app', // endereço padrão do Firebase App Hosting
  'workstations.google.com',
  'cloudworkstations.dev',
];

export const isPlatformDomain = (hostname: string) => {
    if (!hostname) return true;
    const h = hostname.toLowerCase();
    return MAIN_DOMAINS.some(domain => h === domain || h.endsWith('.' + domain) || h.includes(domain));
};
