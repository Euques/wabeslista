import { NextResponse, type NextRequest } from 'next/server';
import { MAIN_DOMAINS } from '@/lib/utils';

const PROTECTED_PATHS = [
    '/login', 
    '/signup', 
    '/admin',
    '/super-admin',
    '/portaria',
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
  
  const hostname = host.split(':')[0].toLowerCase();
  const isMainDomain = MAIN_DOMAINS.some(domain => hostname === domain || hostname.endsWith('.' + domain) || hostname.includes(domain));

  // Lógica para Domínios Personalizados (MÁSCARA WHITE-LABEL)
  if (!isMainDomain) {
    // Se estiver acessando caminhos de sistema, deixa passar normalmente
    if (PROTECTED_PATHS.some(path => pathname.startsWith(path))) {
        return NextResponse.next();
    }

    // Se o usuário acessar um link com o formato do portal (/clubes/...) estando em um domínio personalizado,
    // nós redirecionamos para a URL limpa (máscara) para manter a marca do cliente.
    if (pathname.startsWith('/clubes/')) {
        const parts = pathname.split('/').filter(Boolean);
        if (parts.length >= 2) {
            // Se o primeiro segmento é 'clubes', removemos ele e o slug seguinte
            const cleanPath = '/' + parts.slice(2).join('/');
            return NextResponse.redirect(new URL(cleanPath, request.url));
        }
    }

    // Máscara: Mapeia tudo do domínio personalizado para dentro da pasta do clube correspondente
    // Ex: "meuclube.com.br/eventos/id" -> reescreve internamente para "/clubes/meuclube.com.br/eventos/id"
    // O sistema de busca de clubes tratará 'meuclube.com.br' como o identificador (customDomain)
    const newPath = `/clubes/${hostname}${pathname === '/' ? '' : pathname}`;
    return NextResponse.rewrite(new URL(newPath, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: '/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'
};