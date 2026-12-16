const CACHE = "nib-ti-v48";
const CORE = ["./", "index.html", "manifest.webmanifest", "icon-192-v2.png", "icon-512-v2.png", "icon-maskable-512-v2.png", "apple-touch-icon-v2.png", "bee.png",
  "fonts/noto-sans-ethiopic-ethiopic-700-normal.woff2", "fonts/noto-sans-ethiopic-ethiopic-900-normal.woff2",
  "fonts/fredoka-latin-500-normal.woff2", "fonts/fredoka-latin-700-normal.woff2", "fonts/fredoka-latin-ext-700-normal.woff2",
  "paint.js", "plan.js", "paint.css", "fonts/noto-sans-ethiopic-ethiopic-400-normal.woff2", "fonts/noto-serif-ethiopic-ethiopic-400-normal.woff2", "fonts/noto-serif-ethiopic-ethiopic-700-normal.woff2", "fonts/abyssinica-sil-ethiopic-400-normal.woff2", "fonts/menbere-ethiopic-400-normal.woff2", "voices/ti/index.json", "pics/index.json"];
self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(CORE);
    // also save every Gemini voice and picture so the app works offline
    try {
      const v = await (await fetch("voices/ti/index.json", {cache: "no-cache"})).json();
      const p = await (await fetch("pics/index.json", {cache: "no-cache"})).json();
      await c.addAll(v.map(k => new Request(`voices/ti/${k}.m4a`, {cache: "reload"})).concat(p.map(k => `pics/${k}.png`)));
    } catch (err) {}
  })());
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("nib-ti-") && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  const fresh = e.request.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith(".html") || url.pathname.endsWith("index.json");
  if (fresh) {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request, {ignoreSearch: true})));
    return;
  }
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(r => r || fetch(e.request).then(res => {
    if (res.ok) { const c = res.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); }
    return res;
  })));
});
