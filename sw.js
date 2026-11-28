importScripts('comun.js');

const VERSION = 'calendario-v1';
const ARCHIVOS = ['./', 'index.html', 'comun.js', 'manifest.webmanifest', 'icono.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION && k !== 'calendario-datos') await caches.delete(k);
    await self.clients.claim();
    await refrescar();
  })());
});

// Red primero (para recibir cambios), caché si no hay conexión.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    try {
      const r = await fetch(e.request);
      const c = await caches.open(VERSION);
      c.put(e.request, r.clone());
      return r;
    } catch {
      return (await caches.match(e.request)) || caches.match('index.html');
    }
  })());
});

async function leerObjetivos() {
  const c = await caches.open('calendario-datos');
  const r = await c.match('objetivos.json');
  return r ? r.json() : [];
}

async function refrescar() {
  if (Notification.permission !== 'granted') return;
  await mostrarNotificaciones(self.registration, await leerObjetivos());
}

// Android (app instalada): Chrome despierta al worker de vez en cuando para recalcular los días.
self.addEventListener('periodicsync', e => {
  if (e.tag === 'refrescar') e.waitUntil(refrescar());
});

self.addEventListener('message', e => {
  if (e.data === 'refrescar') e.waitUntil(refrescar());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const lista = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (lista.length) return lista[0].focus();
    return self.clients.openWindow('./');
  })());
});

// Si la quitas deslizando, vuelve en el siguiente refresco (al abrir la app o en segundo plano).
self.addEventListener('notificationclose', e => {
  e.waitUntil(new Promise(r => setTimeout(r, 1500)).then(refrescar));
});
