// Rete prima (dati freschi), ma se la rete è lenta si mostra subito la copia salvata e la si aggiorna dietro.
const CACHE = "undici-v51";
const OCR = "undici-ocr-v1"; // file pesanti della lettura screenshot: cache a parte, non si riscaricano a ogni versione
const WAIT = 1800; // ms di attesa massima della rete quando c'è già una copia salvata
self.addEventListener("install", e => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE && n !== OCR).map(n => caches.delete(n)))).then(() => self.clients.claim())));
// codice del sito (non i dati): se la pagina aperta ne usa una copia vecchia, le si dice di ricaricarsi da sola
const isCode = u => /(\/|\.html|\.js|\.css)$/.test(u.pathname) && !u.pathname.includes("/data/") && !u.pathname.includes("/vendor/");
const servedOld = new Set();
async function saved(key, res, force) {
  const c = await caches.open(CACHE), u = new URL(key);
  const code = isCode(u) && (force || servedOld.has(key));
  const old = code ? await c.match(key) : null;
  // si confronta il testo, non gli header: ETag e date possono cambiare da un server all'altro anche a file uguale
  const changed = old ? (await old.text()) !== (await res.clone().text()) : false;
  await c.put(key, res);
  if (changed) {
    servedOld.delete(key);
    for (const cl of await self.clients.matchAll({ type: "window" })) cl.postMessage({ type: "undici-new" });
  }
}
// la pagina, tornando in primo piano, chiede se nel frattempo è uscita una versione nuova del sito
self.addEventListener("message", e => {
  if (!e.data || e.data.type !== "undici-check") return;
  const base = self.registration.scope;
  e.waitUntil(Promise.all(["", "index.html", "app.js", "style.css"].map(async p => {
    const key = new URL(p, base).href.replace(/\?.*$/, "");
    if (!(await caches.match(key))) return;
    try { const res = await fetch(key, { cache: "no-cache" }); if (res.ok) await saved(key, res, true); } catch (err) { }
  })));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || req.cache === "no-store") return;
  const key = url.origin + url.pathname; // una sola copia per file, senza i ?v=
  if (url.pathname.includes("/vendor/ocr/")) {
    e.respondWith(caches.open(OCR).then(async c => (await c.match(key)) || fetch(req).then(res => { if (res.ok) c.put(key, res.clone()); return res; })));
    return;
  }
  const net = fetch(req, { cache: "no-cache" }).then(res => {
    if (res.ok) { const p = saved(key, res.clone()).catch(() => {}); try { e.waitUntil(p); } catch (err) { } }
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const cached = await caches.match(key);
    if (!cached) return net;
    const stale = async () => { if (isCode(url)) servedOld.add(key); const b = await cached.blob(); const h = new Headers(cached.headers); h.set("x-undici-cache", "1"); return new Response(b, { status: cached.status, headers: h }); };
    let t;
    const late = new Promise(r => { t = setTimeout(r, WAIT); }).then(stale);
    return Promise.race([net.then(res => { clearTimeout(t); return res; }, () => { clearTimeout(t); return stale(); }), late]);
  })());
});
