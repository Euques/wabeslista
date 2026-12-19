'use client';

import type { FirebaseApp } from 'firebase/app';
import { doc, getDoc, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import type { NotificationKind } from '@/lib/notification-kinds';
import { isPlatformDomain } from '@/lib/domains';

/**
 * Avisos do clube (notificações): cada pessoa ativa os avisos de um clube no perfil dele.
 * O aparelho fica guardado em nightclubProfiles/{clubId}/pushTokens/{hash}, e o dono manda
 * os avisos pelo painel. O service worker do clube é quem mostra a notificação.
 */

/** Chave pública de Web Push do projeto (Firebase → Cloud Messaging). Não é secreta. */
export const VAPID_PUBLIC_KEY = 'BF2UsLxGcXQTMlECM03spjM022S9yc2lckpC-L_-zBn-Ldi9w_yihAMjq5tgO5zNzSiHCjqMLE2DemnpC2uRnVM';

export type PushState =
    | 'unsupported'    // navegador sem notificações (ou dentro do Instagram/Facebook)
    | 'needs-install'  // iPhone/iPad: só depois de instalar o app na tela de início
    | 'denied'         // a pessoa bloqueou as notificações deste site
    | 'off'
    | 'on';

/** Início do app do clube no endereço atual: "/obar" na plataforma, "" no domínio próprio. */
function currentBase(): string {
    if (!isPlatformDomain(window.location.hostname)) return '';
    const first = window.location.pathname.split('/').filter(Boolean)[0];
    return first ? `/${first}` : '';
}

const storageKey = (clubId: string) => `club-push:${clubId}`;

export function getPushState(clubId: string): PushState {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const standalone = window.matchMedia('(display-mode: standalone)').matches
        || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const supported = window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    if (!supported) return ios && !standalone ? 'needs-install' : 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    if (Notification.permission === 'granted' && localStorage.getItem(storageKey(clubId))) return 'on';
    return 'off';
}

async function sha256(text: string): Promise<string> {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}

async function clubRegistration(): Promise<ServiceWorkerRegistration> {
    const base = currentBase();
    const existing = await navigator.serviceWorker.getRegistration(base || '/');
    const reg = existing || await navigator.serviceWorker.register(`${base}/app/sw`, { scope: base || '/' });
    // Espera o service worker ficar ativo (o Firebase precisa dele para pegar o endereço)
    if (!reg.active) {
        await new Promise<void>(resolve => {
            const sw = reg.installing || reg.waiting;
            if (!sw) return resolve();
            sw.addEventListener('statechange', () => sw.state === 'activated' && resolve());
        });
    }
    return reg;
}

/**
 * O Firebase guarda no aparelho só UM endereço de notificação por site. Na plataforma, cada clube tem o
 * próprio service worker (/hotel, /anexo...): ao ativar um segundo clube, o Firebase achava que o endereço
 * guardado "venceu" e APAGAVA o do primeiro clube, que parava de receber. Esquecer o guardado antes de pedir
 * um novo faz cada clube ter o seu endereço, sem derrubar os outros. (Banco e nomes do próprio Firebase.)
 */
function forgetCachedToken(appId: string | undefined): Promise<void> {
    return new Promise(resolve => {
        if (!appId || !('indexedDB' in window)) return resolve();
        let req: IDBOpenDBRequest;
        try { req = indexedDB.open('firebase-messaging-database'); } catch { return resolve(); }
        // Banco ainda não existe: não cria (o Firebase cria do jeito dele depois)
        req.onupgradeneeded = () => req.transaction?.abort();
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
        req.onsuccess = () => {
            const db = req.result;
            try {
                if (!db.objectStoreNames.contains('firebase-messaging-store')) { db.close(); return resolve(); }
                const tx = db.transaction('firebase-messaging-store', 'readwrite');
                tx.objectStore('firebase-messaging-store').delete(appId);
                tx.oncomplete = tx.onerror = tx.onabort = () => { db.close(); resolve(); };
            } catch { db.close(); resolve(); }
        };
    });
}

/** Pede o endereço deste clube ao Firebase e guarda na lista de notificações dele. */
async function registerDevice(app: FirebaseApp, firestore: Firestore, clubId: string): Promise<void> {
    const { getMessaging, getToken } = await import('firebase/messaging');
    const reg = await clubRegistration();
    await forgetCachedToken(app.options.appId);
    const token = await getToken(getMessaging(app), {
        vapidKey: VAPID_PUBLIC_KEY,
        serviceWorkerRegistration: reg,
    });
    if (!token) throw new Error('Sem endereço de notificação');

    const id = await sha256(token);
    const ua = navigator.userAgent;
    const platform = /Android/i.test(ua) ? 'android' : /iPhone|iPad|iPod/.test(ua) || navigator.maxTouchPoints > 1 && /Macintosh/.test(ua) ? 'ios' : 'desktop';
    // Com conta: o aparelho recebe também os avisos pessoais (aniversário, equipe da casa)
    const uid = getAuth(app).currentUser?.uid;
    const topics = readTopics(clubId);
    await setDoc(doc(firestore, 'nightclubProfiles', clubId, 'pushTokens', id), {
        token,
        platform,
        createdAt: serverTimestamp(),
        ...(uid ? { uid } : {}),
        ...(Object.keys(topics).length ? { topics } : {}),
    });
    if (uid) localStorage.setItem(uidKey(clubId), uid);
    localStorage.setItem(storageKey(clubId), id);
    localStorage.setItem(checkKey(clubId), String(Date.now()));
}

/** Pede a permissão e guarda o aparelho na lista de notificações do clube. */
export async function enablePush(app: FirebaseApp, firestore: Firestore, clubId: string): Promise<PushState> {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off';
    await registerDevice(app, firestore, clubId);
    return 'on';
}

const checkKey = (clubId: string) => `club-push-check:${clubId}`;
const CHECK_EVERY = 24 * 60 * 60 * 1000;

/**
 * Notificações ligadas, mas o endereço deste aparelho sumiu da lista do clube (apagado pelo erro acima, ou
 * porque deixou de valer e o painel limpou): refaz sozinho, sem perguntar nada. Confere no máximo 1x por dia.
 */
export async function repairPush(app: FirebaseApp, firestore: Firestore, clubId: string): Promise<void> {
    const id = localStorage.getItem(storageKey(clubId));
    if (!id || Notification.permission !== 'granted') return;
    if (Date.now() - Number(localStorage.getItem(checkKey(clubId)) || 0) < CHECK_EVERY) return;
    localStorage.setItem(checkKey(clubId), String(Date.now()));
    const snap = await getDoc(doc(firestore, 'nightclubProfiles', clubId, 'pushTokens', id));
    if (!snap.exists()) await registerDevice(app, firestore, clubId);
}

/** Para de receber as notificações deste clube neste aparelho. */
export async function disablePush(clubId: string): Promise<PushState> {
    localStorage.removeItem(storageKey(clubId));
    try {
        // Cancela a inscrição do service worker deste clube: o endereço deixa de valer
        // e o painel apaga o registro no próximo envio
        const reg = await navigator.serviceWorker.getRegistration(currentBase() || '/');
        await (await reg?.pushManager.getSubscription())?.unsubscribe();
    } catch { /* já não estava inscrito */ }
    return 'off';
}

const uidKey = (clubId: string) => `club-push-uid:${clubId}`;
const topicsKey = (clubId: string) => `club-push-topics:${clubId}`;

/** Tipos desligados neste aparelho (guardados também no aparelho, para a tela abrir na hora). */
export function readTopics(clubId: string): Partial<Record<NotificationKind, boolean>> {
    try { return JSON.parse(localStorage.getItem(topicsKey(clubId)) || '{}') || {}; } catch { return {}; }
}

/** Liga ou desliga um tipo de notificação neste aparelho. */
export async function setTopic(firestore: Firestore, clubId: string, kind: NotificationKind, on: boolean): Promise<void> {
    const topics = { ...readTopics(clubId), [kind]: on };
    localStorage.setItem(topicsKey(clubId), JSON.stringify(topics));
    const id = localStorage.getItem(storageKey(clubId));
    if (id) await setDoc(doc(firestore, 'nightclubProfiles', clubId, 'pushTokens', id), { topics }, { merge: true });
}

/** Entrou numa conta com as notificações já ligadas: liga a conta a este aparelho (uma vez por conta). */
export async function linkPushAccount(firestore: Firestore, clubId: string, uid: string | undefined): Promise<void> {
    const id = localStorage.getItem(storageKey(clubId));
    if (!id || !uid || localStorage.getItem(uidKey(clubId)) === uid) return;
    await setDoc(doc(firestore, 'nightclubProfiles', clubId, 'pushTokens', id), { uid }, { merge: true });
    localStorage.setItem(uidKey(clubId), uid);
}

/**
 * Manda uma notificação de teste para este aparelho. Se o aparelho saiu da lista do clube ou o endereço
 * deixou de valer, cadastra de novo e tenta outra vez. Volta um texto com o resultado (e o motivo, se falhar).
 */
export async function testPush(app: FirebaseApp, firestore: Firestore, clubId: string): Promise<{ ok: boolean; text: string }> {
    const send = async () => {
        const deviceId = localStorage.getItem(storageKey(clubId));
        if (!deviceId) return { missing: true } as Record<string, any>;
        const res = await fetch('/api/push/teste', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ clubId, deviceId }),
        });
        return (await res.json().catch(() => ({ error: 'send' }))) as Record<string, any>;
    };
    let r = await send();
    const gone = (x: Record<string, any>) => x.missing || Object.keys(x.errors || {}).some(c => /not-registered|invalid-registration/.test(c));
    if (gone(r)) {
        await registerDevice(app, firestore, clubId);
        r = await send();
    }
    if (Number(r.sent)) return { ok: true, text: 'Enviada! Deve aparecer em alguns segundos.' };
    const code = r.code || Object.keys(r.errors || {})[0] || r.error || (r.missing ? 'aparelho fora da lista' : 'desconhecido');
    return { ok: false, text: `Não foi entregue (${code}).` };
}
