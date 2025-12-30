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
    
    // Se o host for localhost ou se já estiver em um caminho de clube, não faz nada.
    // Isso previne loops de reescrita.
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
                // Ex: "meuclube.com/fotos" vira "meuclube.com/clubes/meu-clube/fotos"
                // A URL no navegador permanece a mesma.
                const newPath = `/clubes/${slug}${pathname === '/' ? '' : pathname}`;
                return NextResponse.rewrite(new URL(newPath, req.url));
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
    // A rota /clubes/ é excluída aqui para evitar que o middleware
    // tente reescrever uma URL que já foi reescrita.
    matcher: [
      '/((?!_next/static|_next/image|favicon.ico|api/|clubes/).*)',
    ],
};
