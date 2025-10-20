'use client';
import { Header } from "@/components/header";
import { FeaturedDjs } from "@/components/featured-djs";
import Image from 'next/image';
import { Button } from "@/components/ui/button";
import Link from 'next/link';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { AuthForm } from "@/components/auth-form";
import { ArrowDown } from "lucide-react";


function AuthSheetTrigger({ children }: { children: React.ReactNode }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        {children}
      </SheetTrigger>
      <SheetContent className="bg-background/90 backdrop-blur-sm w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Acesso Restrito</SheetTitle>
          <SheetDescription>
            Faça login ou crie sua conta para gerenciar seu perfil de DJ.
          </SheetDescription>
        </SheetHeader>
        <AuthForm />
      </SheetContent>
    </Sheet>
  );
}


export default function Home() {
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
            <div className="mt-10 flex items-center justify-center gap-x-6">
                <AuthSheetTrigger>
                  <Button size="lg">Área do DJ</Button>
                </AuthSheetTrigger>
                <Link href="#featured-djs">
                  <Button variant="outline" size="lg">
                    Encontrar DJs
                    <ArrowDown className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
            </div>
          </div>
        </section>

        <section id="featured-djs">
          <FeaturedDjs />
        </section>
      </main>
      <footer className="py-8 text-center flex flex-col items-center justify-center gap-4">
        <Image src="/logo.png" alt="Logo GoDJ" width={100} height={33} className="brightness-0 invert" />
        <a 
          href="https://wabes.com.br" 
          target="_blank" 
          rel="noopener noreferrer"
          className="text-[10px] text-muted-foreground/60 hover:text-muted-foreground transition-colors"
        >
          © {new Date().getFullYear()} - GODJ BY WABES - TODOS OS DIREITOS RESERVADOS
        </a>
      </footer>
    </div>
  );
}
