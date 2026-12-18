// Rete prima (dati freschi), ma se la rete è lenta si mostra subito la copia salvata e la si aggiorna dietro.
const CACHE = "undici-v36";
const WAIT = 1800; // ms di attesa massima della rete quando c'è già una copia salvata
self.addEventListener("install", e => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin || req.cache === "no-store") return;
  const net = fetch(req, { cache: "no-cache" }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true });
    if (!cached) return net;
    const stale = async () => { const b = await cached.blob(); const h = new Headers(cached.headers); h.set("x-undici-cache", "1"); return new Response(b, { status: cached.status, headers: h }); };
    return Promise.race([net.catch(stale), new Promise(r => setTimeout(r, WAIT)).then(stale)]);
  })());
});
