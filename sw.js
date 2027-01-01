// Network first, so updates arrive at once; the cache is only for offline opening. API calls are never cached.
const C='app-v18', F=["./", "index.html", "app.css", "app.js", "engine.js", "tasks.js", "icons.js", "games.js", "store.js", "fx.js", "ext-home.js", "ext-profile.js", "art.js", "illus.js", "pages.js", "pages-about.js", "pages.css", "links.js", "img/coin-next.svg", "features.css", "challenges.js", "ext-challenges.js", "ext-account.js", "ext-social.js", "ext-create.js", "ext-campaigns.js", "arcade.js", "referral.js", "theme.css", "app-shell.css", "app-shell.js", "bg.css","net.js","i18n.js","hub.js","hub.css","shell-nav.css","lwc.js","economy.js","market.js","market.css", "bg-core.js", "bg-ui.js", "bg-physics.js", "img/city.jpg", "img/circuit.jpg", "img/network.jpg", "img/about.jpg", "img/ai.jpg", "img/cubes.jpg", "manifest.webmanifest", "img/emblem.png", "img/robot.webp", "img/bg.jpg", "img/gram.png", "img/not.png", "img/dogs.png"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(F))); self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/') || u.pathname.includes('/media/') || u.pathname.includes('/clips/') || u.pathname.includes('/nft/') || e.request.headers.has('range')) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(C).then((c) => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
