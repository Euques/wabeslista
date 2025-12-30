'use server';

import { NextRequest, NextResponse } from 'next/server';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs, limit } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';

// Helper to initialize Firebase on the server safely
const getFirestoreInstance = () => {
    if (!getApps().length) {
        initializeApp(firebaseConfig);
    }
    return getFirestore();
};

export async function middleware(req: NextRequest) {
    const url = req.nextUrl;
    const pathname = url.pathname;
    const host = req.headers.get('host');
    
    // Evita rodar o middleware em assets, chamadas de API, etc.
    if (pathname.startsWith('/_next') || pathname.startsWith('/api') || pathname.includes('.')) {
        return NextResponse.next();
    }
    
    // Ignora o middleware em ambiente de desenvolvimento local (localhost)
    // E também evita o loop de reescrita se já estivermos em uma página de clube
    // ou se o host não estiver definido.
    if (!host || host.startsWith('localhost') || pathname.startsWith('/clubes/')) {
        return NextResponse.next();
    }

    try {
        const firestore = getFirestoreInstance();
        
        // Busca o perfil do clube que tem o domínio personalizado correspondente.
        const q = query(
            collection(firestore, 'nightclubProfiles'),
            where('customDomain', '==', host),
            limit(1)
        );
        const snapshot = await getDocs(q);

        if (!snapshot.empty) {
            const club = snapshot.docs[0].data();
            const slug = club.slug;

            if (slug) {
                // Reescreve a URL para a página do clube, mantendo o domínio.
                // Ex: "meuclube.com" internamente vira "meuclube.com/clubes/meu-clube"
                // A URL no navegador permanece a mesma.
                return NextResponse.rewrite(new URL(`/clubes/${slug}${pathname === '/' ? '' : pathname}`, req.url));
            }
        }
    } catch (error) {
        console.error("Erro no middleware:", error);
        // Em caso de erro na busca, continua para a rota solicitada.
        return NextResponse.next();
    }
    
    // Se nenhum clube correspondente for encontrado, continua o fluxo normal.
    return NextResponse.next();
}

export const config = {
    // Roda o middleware em todas as rotas, exceto as especificadas.
    matcher: [
      '/((?!_next/static|_next/image|favicon.ico|api/|clubes/).*)',
    ],
};
