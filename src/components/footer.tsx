'use client';

/**
 * Rodapé padrão da plataforma, centralizado para consistência em todas as páginas.
 */
export function Footer() {
  return (
    <footer className="py-8 text-center flex flex-col items-center justify-center gap-4">
      <div className="text-2xl font-bold tracking-wider text-white">CLUB</div>
      <a 
        href="https://wabes.com.br" 
        target="_blank" 
        rel="noopener noreferrer"
        className="text-[10px] text-muted-foreground/60 hover:text-muted-foreground transition-colors"
      >
        © {new Date().getFullYear()} - CLUB BY WABES - TODOS OS DIREITOS RESERVADOS
      </a>
    </footer>
  );
}
