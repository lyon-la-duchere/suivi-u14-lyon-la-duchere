const CACHE = 'wellness-u14-v22';
const SHELL = ['./', 'index.html', 'calculs.js', 'excel.js', 'secure-app.js', 'manifest.webmanifest', 'logo.svg', 'Logo_Lyon_La_Duchère_-_2021 (1).svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];
// Bibliothèque Supabase (CDN) : gardée en cache pour pouvoir ouvrir l'appli sans réseau (pointage des présences).
const SUPABASE_LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(SHELL).then(() => cache.add(SUPABASE_LIB).catch(() => undefined)))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Réseau d'abord pour toujours servir la dernière version ; cache en secours hors-ligne.
// Seules les requêtes GET de même origine et la bibliothèque Supabase sont gérées (les données Supabase passent directement).
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (request.url === SUPABASE_LIB) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok || response.type === 'opaque') {
            const copy = response.clone();
            caches.open(CACHE).then(cache => cache.put(SUPABASE_LIB, copy));
          }
          return response;
        })
        .catch(() => caches.match(SUPABASE_LIB))
    );
    return;
  }
  if (new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(request, { cache: 'no-cache' })
      .then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then(hit => hit || caches.match('index.html')))
  );
});

// Notifications (nouvelle séance, convocation, message, rappel) envoyées par la fonction Supabase « push ».
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data ? event.data.text() : '' }; }
  const title = data.title || 'Suivi U14 · La Duchère';
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || '',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: data.tag || undefined,
    renotify: !!data.tag,
    data: { url: data.url || './' },
  }));
});

// Un appui sur la notification ouvre (ou ramène au premier plan) l'appli.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || './', self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      const open = list.find(client => client.url.startsWith(self.registration.scope));
      if (open) { open.focus(); return open.navigate ? open.navigate(target).catch(() => open) : open; }
      return self.clients.openWindow(target);
    })
  );
});
