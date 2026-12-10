'use client';

import { doc } from 'firebase/firestore';
import { useDoc, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import type { NightclubProfile } from '@/types';
import { isHostessAccount } from '@/lib/staff';
import { ClubFooter, WabesSignature } from '@/components/club/club-footer';
import { useManagedClub } from '@/hooks/use-managed-club';

/**
 * Rodapé padrão. Logado como dono de clube: rodapé do perfil da casa.
 * Sem login: rodapé da plataforma.
 */
export function Footer() {
  const { user } = useUser();
  const firestore = useFirestore();
  // Casa ativa que a conta administra
  const { club: managedClub } = useManagedClub();
  const ownClub = !user || isHostessAccount(user.email) ? null : managedClub;

  if (ownClub?.name) return <ClubFooter club={ownClub} />;

  return (
    <footer className="py-8 text-center flex flex-col items-center justify-center gap-4">
      <div className="text-2xl font-bold tracking-wider text-white">CLUB</div>
      <WabesSignature />
    </footer>
  );
}
