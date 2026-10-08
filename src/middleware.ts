
import { NextResponse, type NextRequest } from 'next/server';

const MAIN_DOMAINS = [
  'localhost',
  'club.wabes.com.br',
  'hotel-18335577-9b035.web.app',
  'hotel-18335577-9b035.firebaseapp.com',
  'vercel.app', 
  'workstations.google.com',
];

const PROTECTED_PATHS = [
    '/login', 
    '/signup', 
    '/admin',
    '/super-admin',
    '/api',
    '/clubes',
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
  const isMainDomain = MAIN_DOMAINS.some(domain => hostname.endsWith(domain));

  // Lógica para Domínios Personalizados (MÁSCARA)
  if (!isMainDomain) {
    // Se estiver acessando caminhos protegidos (login, admin), deixa passar normalmente
    if (PROTECTED_PATHS.some(path => pathname.startsWith(path))) {
        return NextResponse.next();
    }

    // Se o usuário acessar /clubes/xyz/... em um domínio personalizado, 
    // nós "limpamos" a URL removendo o prefixo /clubes/xyz para manter a máscara profissional
    if (pathname.startsWith('/clubes/')) {
        const parts = pathname.split('/').filter(Boolean);
        if (parts.length >= 2) {
            const cleanPath = '/' + parts.slice(2).join('/');
            return NextResponse.redirect(new URL(cleanPath, request.url));
        }
    }

    // Máscara: Mapeia tudo do domínio personalizado para dentro da pasta do clube correspondente no Firestore
    // Ex: "meuclube.com.br/eventos/id" -> reescreve internamente para "/clubes/meuclube.com.br/eventos/id"
    const newPath = `/clubes/${hostname}${pathname === '/' ? '' : pathname}`;
    return NextResponse.rewrite(new URL(newPath, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: '/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'
};
