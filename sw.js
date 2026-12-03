// Service worker de Mis finanzas: funciona sin internet y recibe comprobantes compartidos desde Yape.
const CACHE = 'elfinanciero-v2';
const SHELL = ['./', './index.html', './app.js', './importar.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('misfinanzas', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('inbox', { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function recibir(req) {
  const form = await req.formData();
  const files = form.getAll('comprobante').filter((f) => f && f.size);
  const text = [form.get('title'), form.get('text')].filter(Boolean).join(' ');
  const db = await idb();
  await new Promise((res, rej) => {
    const tx = db.transaction('inbox', 'readwrite');
    const st = tx.objectStore('inbox');
    const now = Date.now();
    if (!files.length && text) st.put({ id: now.toString(36) + 't', at: now, text });
    files.forEach((f, i) => st.put({ id: now.toString(36) + i, at: now, blob: f, type: f.type, text }));
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
  return Response.redirect('./?compartido=1', 303);
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.pathname.endsWith('/compartir')) {
    e.respondWith(recibir(e.request));
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Red primero (para recibir actualizaciones), caché si no hay internet.
  e.respondWith(
    fetch(e.request)
      .then((r) => { const c = r.clone(); caches.open(CACHE).then((k) => k.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});
