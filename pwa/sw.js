/* Tipsbladet PWA service worker – pushnotiser och försiktig offline-cache. */
'use strict';
const CACHE_NAME = 'tipsbladet-pwa-shell-v2';
const APP_ROOT = '/Tipsbladet/pwa/';
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try { const cache = await caches.open(CACHE_NAME); await cache.add(APP_ROOT); } catch (_) {}
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('tipsbladet-shell-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.mode !== 'navigate' || !url.pathname.startsWith(APP_ROOT)) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response && response.ok) { const cache = await caches.open(CACHE_NAME); cache.put(APP_ROOT, response.clone()); }
      return response;
    } catch (_) {
      return (await caches.match(APP_ROOT)) || Response.error();
    }
  })());
});
self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; }
  catch (_) { payload = { body: event.data ? event.data.text() : '' }; }
  const title = typeof payload.title === 'string' && payload.title.trim() ? payload.title.trim() : 'Tipsbladet';
  const options = {
    body: typeof payload.body === 'string' ? payload.body : 'Du har en ny avisering från Tipsbladet.',
    tag: typeof payload.tag === 'string' ? payload.tag : 'tipsbladet-notification',
    data: { url: typeof payload.url === 'string' && payload.url.startsWith(APP_ROOT) ? payload.url : APP_ROOT }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || APP_ROOT, self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin + APP_ROOT)) {
        await client.focus();
        if ('navigate' in client && client.url !== targetUrl) await client.navigate(targetUrl);
        return;
      }
    }
    await self.clients.openWindow(targetUrl);
  })());
});
