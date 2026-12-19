import { isPlatformDomain, PLATFORM_HOST } from '@/lib/domains';
import { ogClub } from '@/lib/og';

/**
 * Service worker do app do clube ("/obar/app/sw" ou "/app/sw" no domínio próprio).
 * Vale para as páginas do clube (cabeçalho Service-Worker-Allowed) e, sem internet,
 * mostra um aviso em vez da tela de erro do navegador. Também mostra os avisos (notificações)
 * que o dono manda pelo painel e, ao tocar, abre a página do aviso.
 */
const SCRIPT = (aliases: string[]) => `
// Outros endereços desta mesma casa (domínio próprio e o da plataforma): o toque abre a página aqui no app
const ALIASES = ${JSON.stringify(aliases)};
function inApp(raw) {
  const scope = self.registration.scope;
  const target = new URL(raw || scope, scope);
  if (target.origin === self.location.origin) return target.href;
  const href = target.href;
  for (const alias of ALIASES) {
    if (href === alias || href.startsWith(alias + '/') || href.startsWith(alias + '?')) {
      let rest = href.slice(alias.length);
      if (rest.startsWith('/')) rest = rest.slice(1);
      if (!rest) return scope;
      return (scope.endsWith('/') ? scope : scope + '/') + rest;
    }
  }
  return href;
}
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

// Avisos do clube (Firebase Cloud Messaging, mensagem só de dados: quem mostra é este arquivo)
self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = {}; }
  const d = Object.assign({}, payload.notification || {}, payload.data || {});
  const title = d.title || 'Novidade';
  const options = {
    body: d.body || '',
    icon: d.icon || undefined,
    image: d.image || undefined,
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { url: d.url || self.registration.scope },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = inApp(event.notification.data && event.notification.data.url);
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of windows) {
      if (w.url === url && 'focus' in w) return w.focus();
    }
    const open = windows.find(w => 'navigate' in w && w.url.startsWith(self.registration.scope));
    if (open) { await open.navigate(url); return open.focus(); }
    return self.clients.openWindow(url);
  })());
});
`;

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const host = (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '').split(',')[0].trim().split(':')[0];
    const scope = isPlatformDomain(host) ? `/${slug}` : '/';
    // App baixado num endereço e a casa usa o outro: as notificações trazem o link do outro
    const club = await ogClub(slug).catch(() => null);
    const aliases = club?.slug ? [`https://${PLATFORM_HOST}/${club.slug}`, ...(club.customDomain ? [`https://${club.customDomain}`, `https://www.${club.customDomain.replace(/^www\./, '')}`] : [])] : [];
    return new Response(SCRIPT(aliases), {
        headers: {
            'Content-Type': 'application/javascript; charset=utf-8',
            'Service-Worker-Allowed': scope,
            'Cache-Control': 'no-cache',
        },
    });
}
