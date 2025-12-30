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
    
    // Avoid running middleware on static assets, API calls, etc.
    // This check is now secondary, as the matcher is more effective.
    if (pathname.startsWith('/_next') || pathname.startsWith('/api') || pathname.includes('.')) {
        return NextResponse.next();
    }
    
    // If the host is localhost OR if the path already starts with /clubes/, do nothing.
    // This prevents rewrite loops.
    if (!host || host.startsWith('localhost') || pathname.startsWith('/clubes/')) {
        return NextResponse.next();
    }

    try {
        const firestore = getFirestoreInstance();
        
        // Find the club profile that has the matching custom domain.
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
                // Rewrite the URL to the club's page, preserving the domain.
                // Ex: "myclub.com" internally becomes "myclub.com/clubes/my-club"
                // Ex: "myclub.com/photos" becomes "myclub.com/clubes/my-club/photos"
                // The URL in the browser remains the same.
                const newPath = `/clubes/${slug}${pathname === '/' ? '' : pathname}`;
                return NextResponse.rewrite(new URL(newPath, req.url));
            }
        }
    } catch (error) {
        console.error("Middleware Error:", error);
        // In case of an error during the lookup, proceed to the requested route.
        return NextResponse.next();
    }
    
    // If no matching club is found, continue the normal flow.
    return NextResponse.next();
}

export const config = {
    // This matcher is crucial. It runs the middleware on the root path ('/') and all other paths
    // except for the ones explicitly excluded (like static assets, API routes, etc.).
    matcher: [
      /*
       * Match all request paths except for the ones starting with:
       * - api (API routes)
       * - _next/static (static files)
       * - _next/image (image optimization files)
       * - favicon.ico (favicon file)
       * - clubes (to prevent rewrite loops)
       */
      '/((?!api|_next/static|_next/image|favicon.ico|clubes).*)',
    ],
};
