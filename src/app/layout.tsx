import type { Metadata } from 'next';
import { Space_Grotesk } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { FirebaseClientProvider } from '@/firebase/client-provider';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
});

export const metadata: Metadata = {
  title: 'GoDJ - Domine a Cena',
  description: 'A plataforma para encontrar os próximos eventos dos seus DJs favoritos.',
  openGraph: {
    title: 'GoDJ - Domine a Cena',
    description: 'Encontre os eventos, descubra novos talentos e conecte-se com a comunidade. Sua agenda de DJs, em um só lugar.',
    url: 'https://godj.com.br', // Substitua pela URL de produção real
    siteName: 'GoDJ',
    images: [
      {
        url: '/tumb.jpg', // Caminho para a imagem na pasta public
        width: 1200,
        height: 630,
        alt: 'GoDJ - Domine a Cena',
      },
    ],
    locale: 'pt_BR',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GoDJ - Domine a Cena',
    description: 'A plataforma para encontrar os próximos eventos dos seus DJs favoritos.',
    images: ['/tumb.jpg'],
  },
};


export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="dark" suppressHydrationWarning>
      <head>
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
