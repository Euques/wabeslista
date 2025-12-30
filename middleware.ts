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
    const host = req.headers.get('host');
    
    // Evita rodar o middleware em assets, chamadas de API, etc.
    if (url.pathname.startsWith('/_next') || url.pathname.startsWith('/api')) {
        return NextResponse.next();
    }

    // Domínio principal da aplicação. Altere se necessário.
    const mainDomain = 'agenda.hotelcambridge.com.br';
    const localhostDomain = `localhost:${url.port}`;

    // Se estiver no domínio principal ou em localhost, não faz nada.
    if (host === mainDomain || host?.startsWith(localhostDomain)) {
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
                return NextResponse.rewrite(new URL(`/clubes/${slug}`, req.url));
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
    // Roda o middleware em todas as rotas, exceto as especificadas acima.
    matcher: [
      '/((?!_next/static|_next/image|favicon.ico|api/).*)',
    ],
};
