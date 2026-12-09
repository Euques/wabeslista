import { isPlatformDomain } from '@/lib/domains';

/**
 * Service worker do app do clube ("/obar/app/sw" ou "/app/sw" no domínio próprio).
 * Vale para as páginas do clube (cabeçalho Service-Worker-Allowed) e, sem internet,
 * mostra um aviso em vez da tela de erro do navegador. As notificações entram aqui depois.
 */
const SCRIPT = `
const OFFLINE = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sem conexão</title></head>'
  + '<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#000;color:#fff;font-family:system-ui,sans-serif;text-align:center">'
  + '<div style="padding:24px"><p style="font-size:20px;font-weight:900;text-transform:uppercase;margin:0 0 8px">Sem conexão</p>'
  + '<p style="color:#a1a1aa;margin:0 0 24px">Confira a internet e tente de novo.</p>'
  + '<button onclick="location.reload()" style="border:0;border-radius:999px;background:#fff;color:#000;font-weight:800;text-transform:uppercase;padding:14px 28px">Tentar de novo</button></div></body></html>';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith((async () => {
    try {
      return (await event.preloadResponse) || (await fetch(event.request));
    } catch {
      return new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
  })());
});
`;

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const host = (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '').split(',')[0].trim().split(':')[0];
    const scope = isPlatformDomain(host) ? `/${slug}` : '/';
    return new Response(SCRIPT, {
        headers: {
            'Content-Type': 'application/javascript; charset=utf-8',
            'Service-Worker-Allowed': scope,
            'Cache-Control': 'no-cache',
        },
    });
}
