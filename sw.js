importScripts("./catalog.js")
const prefix="fr-pocket:"+self.registration.scope+":"
const version=prefix+"3"
const files=["./","./index.html","./catalog.js","./app.mjs","./deck.mjs","./icon.svg","./app.webmanifest",
  ...self.catalog.map(([,file])=>"./vocabulary/"+file)]
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>
  Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==version).map(k=>caches.delete(k))))))
self.addEventListener("install",e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files))))
self.addEventListener("fetch",e=>{
  if(files.some(f=>new URL(f,self.location).href===e.request.url))
    e.respondWith(caches.open(version).then(async c=>await c.match(e.request)||fetch(e.request)))
})
