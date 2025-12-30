'use server';

import { NextResponse, type NextRequest } from 'next/server';

// --- CONFIGURAÇÃO ---
// Adicione aqui os domínios que NÃO devem ser tratados como perfis de clubes.
const MAIN_DOMAINS = new Set([
  'localhost',
  'hotel-18335577-9b035.web.app', // Domínio padrão do Firebase
  'hotel-18335577-9b035.firebaseapp.com', // Outro domínio padrão
  // Adicione aqui o domínio do seu app Vercel se estiver usando para previews
  'vercel.app', 
]);

/**
 * Este middleware é o coração do sistema de domínios personalizados.
 */
export function middleware(request: NextRequest) {
  const url = request.nextUrl;

  // 1. Evita que o middleware atue em rotas de sistema, assets e API.
  if (url.pathname.startsWith('/_next') || url.pathname.startsWith('/api/') || /\.(.*)$/.test(url.pathname)) {
    return NextResponse.next();
  }

  // 2. Identifica o hostname. `x-forwarded-host` é crucial para o Firebase App Hosting.
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');

  // Se não houver host (improvável), continua.
  if (!host) {
    return NextResponse.next();
  }
  
  // 3. Remove a porta do host se estiver em ambiente de desenvolvimento (ex: 'localhost:9002' -> 'localhost')
  const hostname = host.split(':')[0];

  // 4. Verifica se o hostname está na lista de domínios principais.
  // Usamos endsWith para cobrir subdomínios (ex: 'meu-preview.vercel.app' será ignorado).
  const isMainDomain = Array.from(MAIN_DOMAINS).some(domain => hostname.endsWith(domain));

  // Se for um domínio principal, não faz nada. A navegação ocorre normalmente.
  if (isMainDomain) {
    return NextResponse.next();
  }
  
  // 5. Se NÃO for um domínio principal, é um domínio de clube!
  // A mágica acontece aqui: reescrevemos a URL internamente.
  // O usuário vê `dominio-clube.com/`
  // O Next.js entende `/clubes/dominio-clube.com/`
  const newPath = `/clubes/${hostname}${url.pathname}`;
  const rewrittenUrl = new URL(newPath, request.url);

  console.log(`[Middleware] Dominio personalizado detectado: '${host}'. Reescrevendo para '${rewrittenUrl.pathname}'`);
  
  return NextResponse.rewrite(rewrittenUrl);
}

export const config = {
  // O matcher executa o middleware em TODAS as rotas, exceto as que contêm um ponto (geralmente assets).
  // A lógica interna do middleware então refina quais rotas devem ser ignoradas.
  matcher: '/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'
};
