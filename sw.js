'use strict';
// Keep the offline copy confined to this app on shared GitHub Pages origins.
const prefix = 'wattspan-shell-';
const cacheName = prefix + 'v1';
const urls = [
  './',
  './index.html',
  './style.css',
  './engine.js',
  './display.js',
  './app.js',
  './mark.svg',
  './manifest.webmanifest',
].map((p) => new URL(p, self.registration.scope).href);
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll(urls.map((url) => new Request(url, { cache: 'reload' })));
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k.startsWith(prefix) && k !== cacheName).map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  url.search = '';
  url.hash = '';
  if (event.request.method !== 'GET' || !urls.includes(url.href)) return;
  event.respondWith(
    caches.open(cacheName).then(async (cache) => (await cache.match(url.href)) || fetch(event.request)),
  );
});
