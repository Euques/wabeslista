'use client';

import { Header } from '@/components/header';
import { FeaturedDjs } from '@/components/featured-djs';
import { EventList } from '@/components/event-list';
import { Separator } from '@/components/ui/separator';

export default function DjAgendaHomePage() {
  return (
    <div className="flex flex-col min-h-screen bg-background bg-grid-zinc-700/[0.2]">
      <Header />
      <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-12">
        <section className="text-center py-8">
          <h1 className="text-4xl lg:text-6xl font-bold text-white tracking-wider font-headline">
            Agenda dos DJs
          </h1>
          <p className="text-lg text-muted-foreground mt-2">
            Encontre os melhores eventos e DJs do momento.
          </p>
        </section>
        
        <section>
          <FeaturedDjs />
        </section>

        <Separator className="my-8 bg-white/10" />

        <section>
          <EventList />
        </section>
      </main>
    </div>
  );
}
