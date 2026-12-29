'use strict'
// Bump the shell name when changing any file in this list. The village has its own version.
const prefix = 'countryside-seasons-shell-'
const name = prefix + '21app'
const scope = self.registration.scope
const asset = path => new URL(path, scope).href
const index = asset('index.html')
const files = [index, ...['unlock.js?v=21app','cover.png?v=21','icon.png','icon-180.png','manifest.webmanifest'].map(asset)]

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(name)
    await cache.addAll(files.map(url => new Request(url, {cache:'reload'})))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim()
    const keys = await caches.keys()
    await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== name).map(k => caches.delete(k)))
  })())
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  const path = request.url.split('?')[0]
  const url = request.mode === 'navigate' && (path === scope || path === index) ? index : request.url
  if (!files.includes(url)) return
  event.respondWith(caches.match(url, {cacheName:name}).catch(() => null).then(hit => hit || fetch(request)))
})
