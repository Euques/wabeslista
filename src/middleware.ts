
import { NextResponse, type NextRequest } from 'next/server';

// Domínios oficiais da plataforma
const MAIN_DOMAINS = new Set([
  'localhost',
  'club.wabes.com.br',
  'hotel-18335577-9b035.web.app',
  'hotel-18335577-9b035.firebaseapp.com',
  'vercel.app', 
]);

// Rotas que NUNCA devem ser reescritas (são rotas globais do sistema)
const PROTECTED_PATHS = [
    '/login', 
    '/signup', 
    '/admin',
    '/super-admin',
    '/clubes',
];

export function middleware(request: NextRequest) {
  const url = request.nextUrl;
  const pathname = url.pathname;

  // 1. Pular arquivos estáticos e API
  if (pathname.startsWith('/_next') || pathname.startsWith('/api/') || /\.(.*)$/.test(pathname)) {
    return NextResponse.next();
  }

  // 2. Identificar o hostname
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!host) return NextResponse.next();
  
  const hostname = host.split(':')[0];
  const isMainDomain = Array.from(MAIN_DOMAINS).some(domain => hostname.endsWith(domain));

  // 3. Lógica para Domínios Personalizados
  if (!isMainDomain) {
    // Se o usuário tentar acessar /clubes/[slug] no domínio personalizado, redireciona para a raiz
    if (pathname.startsWith('/clubes/')) {
        const pathAfterClubes = pathname.replace(/^\/clubes\/[^/]+/, '');
        return NextResponse.redirect(new URL(pathAfterClubes || '/', request.url));
    }

    // Ignorar rotas de sistema (login, admin, etc.)
    if (PROTECTED_PATHS.some(path => pathname.startsWith(path))) {
        return NextResponse.next();
    }

    // Reescreve internamente para a página do clube correspondente ao hostname.
    // Ex: festa.com.br/eventos/123 -> /clubes/festa.com.br/eventos/123
    const newPath = `/clubes/${hostname}${pathname === '/' ? '' : pathname}`;
    return NextResponse.rewrite(new URL(newPath, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: '/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'
};
