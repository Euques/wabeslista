'use client';
import type { Metadata } from 'next';
import { Space_Grotesk } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { FirebaseClientProvider } from '@/firebase/client-provider';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
});

// Metadata cannot be defined in a client component layout.
// We handle title and meta tags directly in the <head> element.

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
        <div className="container max-w-7xl mx-auto">
          <FirebaseClientProvider>
            {children}
          </FirebaseClientProvider>
          <Toaster />
        </div>
      </body>
    </html>
  );
}
