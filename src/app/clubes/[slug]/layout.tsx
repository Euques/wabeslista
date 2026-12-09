import { ClubAppSetup } from '@/components/club/club-app';
import { INSTALL_PROMPT_SNIPPET } from '@/lib/club-app';

/** Páginas do clube: app instalável do próprio clube (service worker e convite de instalação). */
export default function ClubLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <script dangerouslySetInnerHTML={{ __html: INSTALL_PROMPT_SNIPPET }} />
            <ClubAppSetup />
            {children}
        </>
    );
}
