'use server';

import { NextRequest, NextResponse } from 'next/server';
import { initializeApp, getApps, FirebaseOptions } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs, limit } from 'firebase/firestore';

// Cole sua configuração do Firebase aqui. É seguro, pois o middleware roda no servidor.
const firebaseConfig: FirebaseOptions = {
  "projectId": "hotel-18335577-9b035",
  "appId": "1:208142028786:web:9b9729d7836e38c603a56b",
  "apiKey": "AIzaSyD33ait9bjbrE7dUIS21jCzgOQ2kaGlS_4",
  "authDomain": "hotel-18335577-9b035.firebaseapp.com",
  "storageBucket": "hotel-18335577-9b035.firebasestorage.app",
  "measurementId": "",
  "messagingSenderId": "208142028786"
};

// Helper para inicializar o Firebase de forma segura no ambiente do Edge (middleware)
function getFirestoreInstance() {
    if (!getApps().length) {
        initializeApp(firebaseConfig);
    }
    return getFirestore();
};

export async function middleware(req: NextRequest) {
    const url = req.nextUrl;
    const pathname = url.pathname;

    // Detecta o hostname. 'x-forwarded-host' é crucial para o Firebase App Hosting.
    const forwardedHost = req.headers.get('x-forwarded-host');
    const host = req.headers.get('host');
    const hostname = forwardedHost || host;

    console.log(`[Middleware] Acessando: ${hostname}${pathname}`);

    // Exclui rotas de sistema, assets, API e a própria rota de destino para evitar loops
    if (pathname.startsWith('/_next') || pathname.startsWith('/api') || pathname.startsWith('/clubes/') || pathname.includes('.')) {
        console.log(`[Middleware] Ignorando rota de sistema/asset: ${pathname}`);
        return NextResponse.next();
    }
    
    // Ignora o ambiente de desenvolvimento local para evitar erros
    if (!hostname || hostname.includes('localhost') || hostname.includes('vercel.app')) {
        console.log(`[Middleware] Ignorando ambiente local/preview: ${hostname}`);
        return NextResponse.next();
    }
    
    try {
        const firestore = getFirestoreInstance();
        
        // Busca o perfil do clube que corresponde ao domínio customizado
        const clubsCollection = collection(firestore, 'nightclubProfiles');
        const q = query(
            clubsCollection,
            where('customDomain', '==', hostname),
            limit(1)
        );
        const snapshot = await getDocs(q);

        if (!snapshot.empty) {
            const club = snapshot.docs[0].data();
            const slug = club.slug;

            if (slug) {
                // Monta a nova URL interna
                const newPath = `/clubes/${slug}${pathname === '/' ? '' : pathname}`;
                const rewrittenUrl = new URL(newPath, req.url);

                console.log(`[Middleware] Domínio '${hostname}' encontrado. Reescrevendo para: ${rewrittenUrl.pathname}`);
                
                // Reescreve a URL internamente sem redirecionar o usuário
                return NextResponse.rewrite(rewrittenUrl);
            }
        }
    } catch (error) {
        // Em caso de erro na busca, apenas loga e permite que a requisição continue
        console.error("[Middleware] Erro ao buscar no Firestore:", error);
        return NextResponse.next();
    }
    
    // Se nenhum clube correspondente for encontrado, continua para a home padrão
    console.log(`[Middleware] Nenhum domínio customizado encontrado para '${hostname}'. Exibindo rota padrão.`);
    return NextResponse.next();
}

export const config = {
    // Este matcher garante que o middleware rode em TODAS as requisições, exceto as de arquivos estáticos e imagens da API do Next.js
    // A lógica interna do middleware irá então excluir as rotas de API, etc.
    matcher: [
      '/((?!_next/static|_next/image|favicon.ico).*)',
    ],
};
