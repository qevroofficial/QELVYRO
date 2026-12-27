/* QELVYRO service worker: caches the static app shell so pages open offline.
   It never caches Supabase/API traffic (cross-origin) and never serves stale HTML when online. */
const V = 'qv-shell-v70';
const SHELL = ['assets/js/v6-admin.js','assets/css/v6-account.css','assets/js/v6-account.js','assets/js/v6-public.js','assets/js/qv-content.js','assets/js/v6-demo.js','assets/css/v6-app.css','assets/css/v6-admin.css','assets/css/v6-pages.css','assets/css/v6.css','assets/js/v6.js','assets/css/qv.css','assets/css/site.css','assets/vendor/supabase.js','assets/js/qv-core.js','assets/js/qv-sync.js','assets/js/qv-gate.js','assets/img/logo-mark.svg','assets/img/logo-mark-dark.svg','assets/img/favicon-light.svg','assets/img/favicon-dark.svg','manifest.webmanifest','index.html','features.html','pricing.html','about.html','security.html','privacy.html','terms.html','404.html','app/app.css','app/engine.js','app/index.html','assets/js/config.js','workspaces.html'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new URL(u, self.registration.scope).href)).catch(() => { })).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (r.mode === 'navigate') { e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(u.origin + u.pathname, cp)); } return res; }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match(new URL('workspaces.html', self.registration.scope).href)))); return; }
  e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; }).catch(() => caches.match(r)));
});
