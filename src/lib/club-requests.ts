import type { Timestamp } from 'firebase/firestore';

/** Pedido de casa feito em /para-casas: a equipe (super admin) monta a casa e escolhe o dono. */
export interface ClubRequest {
    id: string;
    clubName: string;
    city: string;
    contactName: string;
    whatsapp: string;
    email?: string;
    instagram?: string;
    message?: string;
    /** Conta de quem pediu (se estava logado): vira o dono quando a casa for montada */
    uid?: string;
    status: 'new' | 'done';
    createdAt: Timestamp;
}

/** Limites do formulário (os mesmos das regras do banco). */
export const CLUB_REQUEST_LIMITS = { clubName: 80, city: 80, contactName: 80, whatsapp: 30, email: 120, instagram: 60, message: 1000 } as const;
