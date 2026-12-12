import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { ProfileNudge } from '@/components/profile-nudge';
import { ConfirmDialogHost } from '@/components/confirm-dialog';
import { FirebaseClientProvider } from '@/firebase/client-provider';
import { INSTALL_PROMPT_SNIPPET } from '@/lib/club-app';

// Fonte do projeto: Inter (leitura confortável em telas pequenas, igual em todos os aparelhos)
const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Club - Domine a Cena',
  // Ícone vazio por padrão; as páginas de um clube usam a foto de perfil da casa
  icons: { icon: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAU0lEQVR4nGNgoBAAAAAABJRU5ErkJggg==' },
  description: 'A plataforma para encontrar os próximos eventos dos seus clubes favoritos.',
  openGraph: {
    title: 'Club - Domine a Cena',
    description: 'Encontre os eventos, descubra novos locais e conecte-se com a comunidade. Sua agenda da noite, em um só lugar.',
    url: 'https://club.wabes.com.br',
    siteName: 'Club',
    images: [
      {
        url: 'https://club.wabes.com.br/tumb.jpg',
        width: 1200,
        height: 630,
        alt: 'Club - Domine a Cena',
      },
    ],
    locale: 'pt_BR',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Club - Domine a Cena',
    description: 'A plataforma para encontrar os próximos eventos dos seus clubes favoritos.',
    images: ['https://club.wabes.com.br/tumb.jpg'],
  },
};


export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="dark" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        {/* Aqui (e não no layout do clube): quem chega na casa clicando na home não recarrega a página,
            e um script no layout do clube não rodaria */}
        <script dangerouslySetInnerHTML={{ __html: INSTALL_PROMPT_SNIPPET }} />
        <div className="container max-w-7xl mx-auto">
          <FirebaseClientProvider>
            {children}
            {/* Depois de entrar: pede foto, apelido e WhatsApp que faltam */}
            <ProfileNudge />
          </FirebaseClientProvider>
          <Toaster />
          <ConfirmDialogHost />
        </div>
      </body>
    </html>
  );
}
