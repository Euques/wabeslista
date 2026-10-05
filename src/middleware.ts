'use server';

import { NextResponse, type NextRequest } from 'next/server';

// --- CONFIGURAÇÃO ---

// Domínios principais que sempre servirão a aplicação principal (home, etc.).
const MAIN_DOMAINS = new Set([
  'localhost',
  'club.wabes.com.br',
  'hotel-18335577-9b035.web.app',
  'hotel-18335577-9b035.firebaseapp.com',
  'vercel.app', 
]);

// Rotas que NUNCA devem ser reescritas como perfil de clube,
// pois são rotas da aplicação (ex: login, painel de admin).
const PROTECTED_PATHS = [
    '/login', 
    '/signup', 
    '/admin',
    '/super-admin'
];


/**
 * Este middleware é o coração do sistema de domínios personalizados.
 */
export function middleware(request: NextRequest) {
  const url = request.nextUrl;
  const pathname = url.pathname;

  // 1. Evita que o middleware atue em rotas de sistema, assets e API.
  if (pathname.startsWith('/_next') || pathname.startsWith('/api/') || /\.(.*)$/.test(pathname)) {
    return NextResponse.next();
  }

  // 2. Verifica se o caminho é uma rota protegida (login, admin, etc.).
  // Se for, a requisição continua normalmente, sem reescrita, em qualquer domínio.
  if (PROTECTED_PATHS.some(path => pathname.startsWith(path))) {
      return NextResponse.next();
  }

  // 3. Identifica o hostname. `x-forwarded-host` é crucial para o Firebase App Hosting.
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');

  if (!host) {
    return NextResponse.next();
  }
  
  const hostname = host.split(':')[0];

  // 4. Verifica se o hostname é um dos domínios principais.
  const isMainDomain = Array.from(MAIN_DOMAINS).some(domain => hostname.endsWith(domain));

  if (isMainDomain) {
    return NextResponse.next();
  }
  
  // 5. Se NÃO for um domínio principal e NÃO for uma rota protegida, é um perfil de clube!
  // Reescreve a URL, passando o hostname como slug.
  // Ex: `anexo.com.br/fotos` -> `/clubes/anexo.com.br/fotos`
  const newPath = `/clubes/${hostname}${pathname}`;
  const rewrittenUrl = new URL(newPath, request.url);

  console.log(`[Middleware] Dominio personalizado: '${host}'. Reescrevendo '${pathname}' para '${newPath}'`);
  
  return NextResponse.rewrite(rewrittenUrl);
}

export const config = {
  // O matcher executa o middleware em TODAS as rotas, exceto as que contêm um ponto (geralmente assets).
  matcher: '/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'
};
