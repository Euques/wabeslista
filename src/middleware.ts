import { NextResponse, type NextRequest } from 'next/server';

const MAIN_DOMAINS = new Set([
  'localhost',
  'club.wabes.com.br',
  'hotel-18335577-9b035.web.app',
  'hotel-18335577-9b035.firebaseapp.com',
  'vercel.app', 
]);

const PROTECTED_PATHS = [
    '/login', 
    '/signup', 
    '/admin',
    '/super-admin',
    '/clubes',
    '/api',
];

export function middleware(request: NextRequest) {
  const url = request.nextUrl;
  const pathname = url.pathname;

  // Ignora arquivos estáticos e Next.js internals
  if (pathname.startsWith('/_next') || pathname.startsWith('/api/') || /\.(.*)$/.test(pathname)) {
    return NextResponse.next();
  }

  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!host) return NextResponse.next();
  
  const hostname = host.split(':')[0];
  const isMainDomain = Array.from(MAIN_DOMAINS).some(domain => hostname.endsWith(domain));

  // Lógica para Domínios Personalizados (Máscara)
  if (!isMainDomain) {
    // Permite acesso a rotas de sistema (login, admin, etc) mesmo em domínios personalizados se necessário
    if (PROTECTED_PATHS.some(path => pathname.startsWith(path))) {
        return NextResponse.next();
    }

    // Reescreve URLs de domínios personalizados:
    // "meuclube.com.br/" -> "/clubes/[hostname]/"
    // "meuclube.com.br/eventos/..." -> "/clubes/[hostname]/eventos/..."
    const newPath = `/clubes/${hostname}${pathname === '/' ? '' : pathname}`;
    return NextResponse.rewrite(new URL(newPath, request.url));
  }

  // Lógica para o domínio principal: redireciona /[slug] para /clubes/[slug] se não for rota protegida
  // Isso garante consistência com o portal.
  if (isMainDomain && pathname !== '/' && !PROTECTED_PATHS.some(path => pathname.startsWith(path))) {
      const parts = pathname.split('/').filter(Boolean);
      // Se a URL é apenas /slug e não começa com /clubes, redireciona para /clubes/slug
      if (parts.length > 0 && parts[0] !== 'clubes') {
          return NextResponse.redirect(new URL(`/clubes${pathname}`, request.url));
      }
  }

  return NextResponse.next();
}

export const config = {
  matcher: '/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'
};
