'use client';

import { getAuth } from 'firebase/auth';
import { getApp } from 'firebase/app';

/**
 * Avisa o servidor de um acontecimento que gera notificação (nomes na lista, conta nova).
 * O servidor confere tudo no banco antes de avisar; aqui é só "olha, aconteceu". Nunca segura a tela.
 */
export type NotifyEvent =
    | { type: 'convidados'; clubId: string; eventId: string; listId: string; guestIds: string[] }
    | { type: 'aniversario'; clubId: string; eventId: string; listId: string }
    | { type: 'cadastro'; clubId: string };

export function notifyServer(event: NotifyEvent): void {
    (async () => {
        let auth = '';
        try {
            const current = getAuth(getApp()).currentUser;
            if (current) auth = `Bearer ${await current.getIdToken()}`;
        } catch { /* sem conta: segue sem */ }
        await fetch('/api/notificar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: auth } : {}) },
            body: JSON.stringify(event),
            keepalive: true,
        });
    })().catch(e => console.warn('Aviso de notificação não enviado:', e));
}
