const CACHE_NAME = 'tevzavi-assets-v2';

function isValidModelResponse(pathname, resp) {
  if (!resp || !resp.ok) return false;
  const ct = (resp.headers.get('content-type') || '').toLowerCase();
  if (/\.(jpg|jpeg|png|webp)$/i.test(pathname)) {
    return ct.startsWith('image/');
  }
  if (/\.(fbx|glb|gltf)$/i.test(pathname)) {
    return !ct.includes('text/html');
  }
  return true;
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Heavy 3D models & environment PBR textures: cache-first with content-type validation & background refresh
  if (url.pathname.startsWith('/models/') || url.pathname.startsWith('/textures/')) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req);
        const validCached = isValidModelResponse(url.pathname, cached) ? cached : null;
        if (cached && !validCached) {
          cache.delete(req);
        }
        const fetchPromise = fetch(req)
          .then((resp) => {
            if (isValidModelResponse(url.pathname, resp)) {
              cache.put(req, resp.clone());
            }
            return resp;
          })
          .catch(() => validCached);
        return validCached || fetchPromise;
      })
    );
    return;
  }

  // HTML / JS / CSS / API: network-first so Render deploys update immediately
  event.respondWith(
    fetch(req)
      .then((resp) => {
        if (
          resp &&
          resp.ok &&
          (url.pathname === '/' ||
            url.pathname.startsWith('/assets/') ||
            url.pathname.startsWith('/scanner/'))
        ) {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return resp;
      })
      .catch(() => caches.match(req))
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('/');
      }
      return undefined;
    })
  );
});
