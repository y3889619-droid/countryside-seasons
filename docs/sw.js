'use strict'
importScripts('./offline.js?v=212')
// Bump the shell name when changing any file in this list. The village has its own version.
const prefix = 'countryside-seasons-shell-'
const name = prefix + '213-1'
const scope = self.registration.scope
const asset = path => new URL(path, scope).href
const index = asset('index.html')
const files = [index, ...['cover.png?v=21','icon.png?v=213','icon-180.png?v=213','manifest.webmanifest?v=213'].map(asset)]

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const records = await Promise.all(files.map(async url => {
      const res = await fetch(url, {cache:'reload'})
      if (!res.ok) throw Error('Missing startup file')
      return [url, {type:res.headers.get('content-type'), data:await res.arrayBuffer()}]
    }))
    // Use one atomic write. A failed update leaves the previous installed shell intact.
    const saved = await villageDisk.write(records.map(([url,item])=>[name+url,item])).then(()=>true,()=>false)
    if (!saved) {
      const cache = await caches.open(name)
      for (const [url,item] of records) await cache.put(url,restore(item))
    }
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

function restore(item){
  return new Response(item.data,{headers:{'Content-Type':item.type}})
}

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  const path = request.url.split('?')[0]
  const url = (path === scope || path === index || path === asset('iphone.html') || path === asset('play.html')) ? index : request.url
  if (!files.includes(url)) return
  event.respondWith((async () => {
    try {
      const record = await villageDisk.get(name+url).catch(()=>null)
      if (record) return restore(record)
      const cache = await caches.open(name)
      const hit = await cache.match(url)
      if (hit) return hit
    } catch { /* Storage may be disabled or full. */ }
    return fetch(request)
  })())
})
