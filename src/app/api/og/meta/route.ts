import { NextResponse } from 'next/server';
import type { Metadata } from 'next';
import { birthdayCreateMetadata, clubProfileMetadata, eventMetadata, guestListMetadata } from '@/lib/og';

/**
 * Prévia (título, texto e imagem) que um link da casa mostra no WhatsApp: a mesma que as
 * páginas geram. Usada no painel para o dono ver como o link chega antes de mandar.
 */
export async function GET(req: Request) {
    const q = new URL(req.url).searchParams;
    const slug = q.get('slug') || '';
    const e = q.get('e') || '';
    const l = q.get('l') || '';
    const p = (q.get('p') || '').toLowerCase();
    if (!slug) return NextResponse.json({ error: 'slug' }, { status: 400 });

    let meta: Metadata;
    switch (q.get('kind')) {
        case 'event': meta = await eventMetadata(slug, e); break;
        case 'list': meta = await guestListMetadata(slug, e, l); break;
        case 'birthday': meta = await birthdayCreateMetadata(slug); break;
        default: meta = await clubProfileMetadata(slug, p || undefined);
    }
    const og = meta.openGraph;
    const images = og?.images;
    const first = Array.isArray(images) ? images[0] : images;
    const image = typeof first === 'string' ? first : first instanceof URL ? first.href : (first as { url?: string | URL } | undefined)?.url?.toString();
    return NextResponse.json(
        { title: String(og?.title ?? meta.title ?? ''), description: String(og?.description ?? meta.description ?? ''), image: image || null },
        { headers: { 'Cache-Control': 'private, max-age=60' } },
    );
}
