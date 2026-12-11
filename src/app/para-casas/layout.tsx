import type { Metadata } from 'next';

export const metadata: Metadata = {
    title: 'Sua casa na plataforma Club',
    description: 'Agenda, lista VIP com QR code, aniversários, promoters e portaria num lugar só. Peça para montar a sua casa.',
};

export default function ForClubsLayout({ children }: { children: React.ReactNode }) {
    return children;
}
