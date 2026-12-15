const RELEASE = new URL(self.location.href).searchParams.get('v') || 'dev';
const VERSION = `multislice-${RELEASE}`;
const SHELL = `${VERSION}-shell`;
const ASSETS = `${VERSION}-assets`;
const API = `${VERSION}-api`;
const ASSET_LIMIT = 200;
const API_LIMIT = 80;

const SHELL_FILES = [
  './',
  'index.html',
  'mods.html',
  'servers.html',
  'docs.html',
  '404.html',
  'offline.html',
  'manifest.webmanifest',
  'favicon.ico',
  'css/style.css',
  'js/config.js',
  'js/atlas.js',
  'js/alphabet.js',
  'js/audio.js',
  'js/site.js',
  'js/vibenotice.js',
  'js/main.js',
  'js/mods.js',
  'js/modsguide.js',
  'js/gamebanana.js',
  'js/util.js',
  'js/install.js',
  'js/galaxy.js',
  'js/update.js',
  'js/screens.js',
  'js/backbutton.js',
  'js/servers.js',
  'js/clickfx.js',
  'js/features.js',
  'js/discord.js',
  'js/quickpanel.js',
  'js/community.js',
  'js/github.js',
  'js/loading.js',
  'js/animate.js',
  'js/notefall.js',
  'js/downloads.js',
  'js/orientation.js',
  'js/settings.js',
  'js/i18n.js',
  'js/options.js',
  'js/markdown.js',
  'js/changelog.js',
  'js/docs.js',
  'js/story.js',
  'media/freeplay-showcase.jpg',
  'media/stage-editor-preview.jpg',
  'media/bluetooth-controller-preview.jpg',
  'media/debug-display-system.jpg',
  'media/debug-display-system-2.jpg',
  'media/mod-menu-preview.jpg',
  'media/chart-editor-preview.jpg',
  'media/skins-preview.jpg',
  'css/giscus.css',
  'data/mods.json',
  'data/credits.json',
  'data/changelog.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/favicon-32.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((cache) => cache.addAll(SHELL_FILES.map((file) => new Request(file, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

async function trim(cacheName, limit) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - limit))) await cache.delete(key);
}

async function networkFirst(request, cacheName, fallback) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    return (await cache.match(request, { ignoreSearch: request.mode === 'navigate' })) ?? (fallback ? caches.match(fallback) : Response.error());
  }
}

async function staleWhileRevalidate(request, cacheName, limit) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response.ok || response.type === 'opaque') {
        cache.put(request, response.clone()).then(() => trim(cacheName, limit));
      }
      return response;
    })
    .catch(() => cached ?? Response.error());
  return cached ?? network;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin && url.pathname.endsWith('/version.json')) return;
  if (url.origin === self.location.origin && (request.headers.has('range') || url.pathname.endsWith('.mp4') || url.pathname.endsWith('.webm'))) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, SHELL, 'offline.html'));
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(networkFirst(request, SHELL));
    return;
  }

  if (url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'images.gamebanana.com') {
    if (request.headers.has('range')) return;
    event.respondWith(staleWhileRevalidate(request, ASSETS, ASSET_LIMIT));
    return;
  }

  if (url.hostname === 'raw.githubusercontent.com' && url.pathname.endsWith('/servers.json')) {
    event.respondWith(networkFirst(request, API));
    return;
  }

  if (url.hostname === 'api.github.com' && /^\/(orgs|repos)\/MultiSliceCrew\//.test(url.pathname)) {
    event.respondWith(networkFirst(request, API).then(async (response) => {
      trim(API, API_LIMIT);
      return response;
    }));
    return;
  }

  if (url.hostname === 'gamebanana.com' && url.pathname.startsWith('/apiv11/')) {
    event.respondWith(networkFirst(request, API).then(async (response) => {
      trim(API, API_LIMIT);
      return response;
    }));
  }
});
