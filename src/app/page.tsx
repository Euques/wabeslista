'use client';
import { Header } from "@/components/header";
import { FeaturedDjs } from "@/components/featured-djs";
import Image from 'next/image';
import { useState, useEffect } from 'react';

export default function Home() {
  const [year, setYear] = useState<number | null>(null);

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />
      <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-12">
        <section>
          <div className="text-center py-16 md:py-24">
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-white sm:text-6xl bg-clip-text text-transparent bg-gradient-to-b from-white to-neutral-400">
              A Batida da Cena Eletrônica
            </h1>
            <p className="mt-4 max-w-2xl mx-auto text-lg leading-8 text-muted-foreground">
              Encontre os eventos, descubra novos talentos e conecte-se com a comunidade. Sua agenda de DJs, em um só lugar.
            </p>
          </div>
        </section>

        <section id="featured-djs">
          <FeaturedDjs />
        </section>
      </main>
      <footer className="py-8 text-center text-muted-foreground text-sm flex flex-col items-center justify-center gap-4">
        <Image src="/logo.png" alt="Logo GoDJ" width={100} height={33} className="brightness-0 invert" />
        {year && <span suppressHydrationWarning>© {year} - GODJ BY WABES - TODOS OS DIREITOS RESERVADOS</span>}
      </footer>
    </div>
  );
}
