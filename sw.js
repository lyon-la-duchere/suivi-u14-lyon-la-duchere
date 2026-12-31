const CACHE = 'wellness-u14-v74';
// Corps en 3D : le plus gros fichier, jamais installé d'avance. Téléchargé la première fois qu'on ouvre la silhouette, puis
// gardé d'une version à l'autre. Changer ce numéro seulement si corps3d-modele.js change.
const BODY = 'suivi-corps-1';
// Fichiers de l'appli, tous servis depuis le site (y compris la bibliothèque Supabase, version figée).
const SHELL = ['./', 'index.html', 'confidentialite.html', 'guide.html', 'demarrage.js', 'base.js', 'maj.js', 'calculs.js', 'excel.js', 'secure-app.js', 'bureau.css', 'telephone.css', 'bureau.js', 'vendor/supabase-2.120.1.min.js', 'manifest.webmanifest', 'logo.svg', 'icon-192.png', 'apple-touch-icon.png'];
const DEV = ['localhost', '127.0.0.1'].includes(self.location.hostname) && !self.location.search.includes('cache');

// Installation : on télécharge toute la nouvelle version (sans le cache HTTP du navigateur).
// Première installation : activée tout de suite. Mise à jour : elle attend que l'utilisateur touche le bandeau
// « Nouvelle version disponible » (ou que l'appli soit complètement fermée).
// Fichiers du staff : repris d'avance seulement sur un appareil qui s'en sert déjà
// (jamais les écrans du staff chez les joueurs).
const EXTRAS = { 'planif.js': ['staff.js', 'planif.js', 'bilans.js', 'corps.js'] };
const extras = async () => {
  const files = new Set();
  for (const key of await caches.keys()) {
    if (key === CACHE || key === BODY) continue;
    const cache = await caches.open(key);
    for (const [name, list] of Object.entries(EXTRAS)) if (await cache.match(name, { ignoreSearch: true })) list.forEach(file => files.add(file));
  }
  return [...files];
};

self.addEventListener('install', event => {
  // Chaque fichier est demandé avec ?v=<version> pour passer outre les caches intermédiaires (CDN de GitHub Pages).
  event.waitUntil(Promise.all([caches.open(CACHE), extras().catch(() => [])])
    .then(([cache, more]) => Promise.all([...SHELL, ...more].map(url => fetch(`${url}?v=${CACHE}`, { cache: 'reload' }).then(response => {
      if (!response.ok) throw new Error(`${url} : ${response.status}`);
      return cache.put(url, response);
    }))))
    .then(() => (self.registration.active ? undefined : self.skipWaiting())));
});

self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE && key !== BODY).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Cache d'abord : l'appli s'affiche immédiatement avec la version installée sur le téléphone, même en 4G faible ou
// hors réseau. Les nouvelles versions arrivent par un nouveau service worker (changement de CACHE), jamais fichier
// par fichier : on n'a donc jamais un mélange d'ancienne et de nouvelle version.
// Seules les requêtes GET du site sont gérées (les données Supabase passent directement par le réseau).
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  // En local (tests), pas de cache : on voit toujours les fichiers modifiés.
  if (request.method !== 'GET' || url.origin !== self.location.origin || DEV) return;
  // Ouverture de l'appli (avec ou sans ?token=… des liens de questionnaire) : la page installée.
  const page = request.mode === 'navigate' && /\/(index\.html)?$/.test(url.pathname);
  event.respondWith(
    caches.open(url.pathname.endsWith('/corps3d-modele.js') ? BODY : CACHE).then(cache => (page ? cache.match('index.html') : cache.match(request, { ignoreSearch: true }))
      .then(hit => hit || fetch(request).then(response => {
        if (response.ok && !page && request.mode !== 'navigate') cache.put(request, response.clone());
        return response;
      }).catch(() => (page ? cache.match('./') : Response.error())))
  ));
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
