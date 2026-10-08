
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

  if (pathname.startsWith('/_next') || pathname.startsWith('/api/') || /\.(.*)$/.test(pathname)) {
    return NextResponse.next();
  }

  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!host) return NextResponse.next();
  
  const hostname = host.split(':')[0];
  const isMainDomain = Array.from(MAIN_DOMAINS).some(domain => hostname.endsWith(domain));

  if (!isMainDomain) {
    if (PROTECTED_PATHS.some(path => pathname.startsWith(path))) {
        return NextResponse.next();
    }

    // Reescreve para /[slug]/... onde o slug é o próprio hostname
    const newPath = `/${hostname}${pathname === '/' ? '' : pathname}`;
    return NextResponse.rewrite(new URL(newPath, request.url));
  }

  // Lógica para o domínio principal: se tentar acessar /clubes/[slug], redireciona para /[slug]
  if (isMainDomain && pathname.startsWith('/clubes/') && pathname.length > 8) {
      const newPath = pathname.replace('/clubes/', '/');
      return NextResponse.redirect(new URL(newPath, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: '/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'
};
