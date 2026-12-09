'use client';

import { deleteObject, ref, type FirebaseStorage } from 'firebase/storage';

/**
 * Apaga do Storage uma foto que deixou de ser usada (foto trocada, item ou festa removidos),
 * para não ficar ocupando espaço. Só mexe em arquivos da pasta do próprio clube
 * ("clubes/<id>/..."); falha (arquivo já apagado, endereço externo) é ignorada.
 */
export async function deleteStoredImage(storage: FirebaseStorage | null | undefined, urlOrPath: string | null | undefined, clubId: string): Promise<void> {
    if (!storage || !urlOrPath || urlOrPath.startsWith('data:')) return;
    try {
        const fileRef = ref(storage, urlOrPath);
        if (!fileRef.fullPath.startsWith(`clubes/${clubId}/`)) return;
        await deleteObject(fileRef);
    } catch {
        /* já não existe, ou não é um arquivo do nosso Storage */
    }
}
