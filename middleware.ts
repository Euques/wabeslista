import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Este arquivo na raiz é mantido apenas como um redirecionador para o middleware oficial em src/
// para evitar conflitos de build, sem importar bibliotecas pesadas ou incompatíveis com Edge.
export function middleware(request: NextRequest) {
  // A lógica real reside em src/middleware.ts
  return NextResponse.next();
}

export const config = {
  matcher: '/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'
};
