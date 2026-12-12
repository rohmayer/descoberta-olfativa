/**
 * Service worker: cache do app (rede primeiro para HTML/JS/CSS, para receber atualizações)
 * e do catálogo (stale-while-revalidate). Apenas recursos da própria origem são armazenados;
 * respostas de APIs externas nunca passam por este cache.
 */
const VERSION = 'do-v1.5.0-2026-12-12';
const SHELL = [
  './', 'index.html', 'style.css', 'script.js', 'manifest.webmanifest', 'assets/icon-192.png',
  'assets/fonts/manrope-latin-var.woff2', 'assets/fonts/newsreader-italic-latin-var.woff2',
  'js/app.js', 'js/config.js',
  'js/engine/features.js', 'js/engine/similarity.js', 'js/engine/olfactory-profile.js', 'js/engine/recommendation.js', 'js/engine/archetypes.js', 'js/engine/narrative.js',
  'js/providers/base-provider.js', 'js/providers/local-provider.js', 'js/providers/scento-provider.js', 'js/providers/tenml-provider.js', 'js/services/relevance.js', 'js/services/identity.js', 'js/providers/noteboxd-provider.js', 'js/providers/fragrantica-provider.js', 'js/providers/manual-provider.js',
  'js/services/catalog-service.js', 'js/services/search-index.js',
  'js/ui/selection-view.js', 'js/ui/preferences-view.js', 'js/ui/result-view.js', 'js/ui/charts.js', 'js/ui/share-card.js', 'js/ui/labels.js', 'js/ui/bottle.js',
  'js/utils/text.js', 'js/utils/dom.js', 'js/utils/http.js', 'js/utils/storage.js',
  'data/perfumes.json', 'data/olfactory-taxonomy.json', 'data/catalog/index.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  if (url.pathname.endsWith('/data/perfumes.json')) {
    // Manifesto do catálogo: rede primeiro (traz a versão nova logo após a publicação).
    event.respondWith(fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }

  if (url.pathname.includes('/data/')) {
    // Índice e shards têm a versão do catálogo na URL (?v=…): o que está no cache nunca fica velho.
    // Catálogo: responde do cache e atualiza em segundo plano.
    event.respondWith(caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(req);
      const network = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; })
        .catch(async () => cached || (await cache.match(req, { ignoreSearch: true })));
      return cached || network;
    }));
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('index.html'))),
  );
});
