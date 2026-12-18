// Rete prima (dati freschi), ma se la rete è lenta si mostra subito la copia salvata e la si aggiorna dietro.
const CACHE = "undici-v41";
const OCR = "undici-ocr-v1"; // file pesanti della lettura screenshot: cache a parte, non si riscaricano a ogni versione
const WAIT = 1800; // ms di attesa massima della rete quando c'è già una copia salvata
self.addEventListener("install", e => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE && n !== OCR).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || req.cache === "no-store") return;
  const key = url.origin + url.pathname; // una sola copia per file, senza i ?v=
  if (url.pathname.includes("/vendor/ocr/")) {
    e.respondWith(caches.open(OCR).then(async c => (await c.match(key)) || fetch(req).then(res => { if (res.ok) c.put(key, res.clone()); return res; })));
    return;
  }
  const net = fetch(req, { cache: "no-cache" }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const cached = await caches.match(key);
    if (!cached) return net;
    const stale = async () => { const b = await cached.blob(); const h = new Headers(cached.headers); h.set("x-undici-cache", "1"); return new Response(b, { status: cached.status, headers: h }); };
    let t;
    const late = new Promise(r => { t = setTimeout(r, WAIT); }).then(stale);
    return Promise.race([net.then(res => { clearTimeout(t); return res; }, () => { clearTimeout(t); return stale(); }), late]);
  })());
});
