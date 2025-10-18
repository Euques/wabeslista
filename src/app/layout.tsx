'use client';
import type { Metadata } from 'next';
import { Space_Grotesk } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { FirebaseClientProvider } from '@/firebase';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
});

// Metadata can be defined here, but since we are using 'use client', 
// it's better to manage it within the component if it needs to be dynamic.
// For static metadata, it's often better to keep the layout as a Server Component.
// However, to solve the hydration issue with getFullYear, we make adjustments.

// export const metadata: Metadata = {
//   title: 'Agenda de DJs',
//   description: 'A plataforma para encontrar os próximos eventos dos seus DJs favoritos.',
//   icons: {
//     icon: '/favicon.png',
//   },
// };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="dark" suppressHydrationWarning>
      <head>
        <title>Agenda de DJs</title>
        <meta name="description" content="A plataforma para encontrar os próximos eventos dos seus DJs favoritos." />
        <link rel="icon" href="/favicon.png" />
      </head>
      <body className={`${spaceGrotesk.variable} font-sans antialiased`}>
        <FirebaseClientProvider>
          {children}
        </FirebaseClientProvider>
        <Toaster />
      </body>
    </html>
  );
}
