import { ClubAppSetup } from '@/components/club/club-app';

/** Páginas do clube: app instalável do próprio clube (service worker; o convite de instalação é capturado no layout geral). */
export default function ClubLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <ClubAppSetup />
            {children}
        </>
    );
}
