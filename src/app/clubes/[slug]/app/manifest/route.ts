import { ogClub, clip } from '@/lib/og';
import { clubAppBase, clubAppFile, clubShortName, logoVersion } from '@/lib/club-app';

/** Host da requisição (domínio da plataforma ou domínio próprio do clube). */
function requestHost(req: Request): string {
    return (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '').split(',')[0].trim().split(':')[0].toLowerCase();
}

/**
 * Manifesto do app do clube ("/obar/app/manifest" ou "/app/manifest" no domínio próprio):
 * nome, ícones e cores do clube. Cada perfil é um app separado (escopo próprio).
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const club = await ogClub(slug);
    if (!club?.slug) return new Response('Not found', { status: 404 });

    const host = requestHost(req);
    const base = clubAppBase(club.slug, host);
    const home = base || '/';
    const v = logoVersion(club);
    const icon = (kind: string) => `${clubAppFile(base, `icone/${kind}`)}?v=${v}`;
    const page = (sub: string) => `${base}${sub}`;

    const manifest = {
        id: home,
        name: club.name,
        short_name: clubShortName(club.name),
        description: clip(club.bio || `Agenda, listas e aniversários${club.location ? ` · ${club.location}` : ''}.`, 140),
        lang: 'pt-BR',
        start_url: home,
        scope: home,
        display: 'standalone',
        background_color: '#000000',
        theme_color: '#000000',
        categories: ['entertainment', 'lifestyle', 'food'],
        icons: [
            { src: icon('192'), sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: icon('512'), sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: icon('maskable'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Atalhos ao segurar o ícone (Android)
        shortcuts: [
            { name: 'Próximas festas', url: page('/eventos') },
            ...(club.menu?.some(i => i.available !== false) ? [{ name: 'Cardápio', url: page('/cardapio') }] : []),
            { name: 'Comemorar aniversário', url: page('/aniversario') },
        ],
    };

    return new Response(JSON.stringify(manifest), {
        headers: {
            'Content-Type': 'application/manifest+json; charset=utf-8',
            'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
        },
    });
}
