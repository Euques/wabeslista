import { NextResponse, type NextRequest } from 'next/server';
import { MAIN_DOMAINS, PLATFORM_HOST, RESERVED_SLUGS } from '@/lib/domains';

const PROTECTED_PATHS = [
    '/login', 
    '/signup', 
    '/admin',
    '/super-admin',
    '/portaria',
    '/promoter',
    '/redefinir-senha',
    '/perfil',
    '/gerente',
    '/produtor',
    '/hostess',
    '/sso',
    '/para-casas',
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
    // "Cadastre sua casa" só existe no domínio da plataforma: no domínio de um clube,
    // quem chega no cadastro é levado para lá (o site do clube é dos clientes dele)
    if (pathname.startsWith('/signup') || pathname.startsWith('/para-casas')) {
        return NextResponse.redirect(`https://${PLATFORM_HOST}${pathname.startsWith('/signup') ? '/signup' : '/para-casas'}`);
    }
    // Se estiver acessando caminhos de sistema, deixa passar normalmente
    if (PROTECTED_PATHS.some(path => pathname === path || pathname.startsWith(path + '/'))) {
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

  // Domínio da plataforma: o perfil do clube fica em "/<slug>" (ex.: club.wabes.com.br/obar)
  const parts = pathname.split('/').filter(Boolean);
  // Links antigos "/clubes/<slug>/..." levam ao endereço novo (a lista de clubes "/clubes" continua)
  if (parts[0] === 'clubes' && parts.length >= 2) {
    const target = request.nextUrl.clone();
    target.pathname = '/' + parts.slice(1).join('/');
    return NextResponse.redirect(target, 308);
  }
  // "/<slug>/..." é atendido pelas páginas do clube (por dentro, "/clubes/<slug>/...")
  if (parts.length && !RESERVED_SLUGS.includes(parts[0].toLowerCase())) {
    const target = request.nextUrl.clone();
    target.pathname = `/clubes${pathname}`;
    return NextResponse.rewrite(target);
  }

  return NextResponse.next();
}

export const config = {
  matcher: '/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'
};