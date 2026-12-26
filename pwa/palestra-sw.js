// Fa aprire l'app dal telefono anche senza internet: tiene una copia della pagina e la rinnova
// ogni volta che c'è linea. I dati dei clienti non passano da qui (stanno nell'archivio del telefono).
const NOME = "jpt-palestra-1";
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(NOME).then((c) => c.add(new Request("/", { cache: "no-cache" })))); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((L) => Promise.all(L.filter((k) => k.startsWith("jpt-palestra") && k !== NOME).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  // solo la pagina dell'app: i link dei clienti (/c/...) e il servizio (/api/...) vanno sempre in rete
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname !== "/") return;
  e.respondWith((async () => {
    const c = await caches.open(NOME);
    const copia = await c.match("/");
    const rete = fetch("/", { cache: "no-cache" }).then(async (r) => { if (r.ok) await c.put("/", r.clone()); return r; });
    if (!copia) return rete;
    e.waitUntil(rete.catch(() => {}));
    return copia;
  })());
});
