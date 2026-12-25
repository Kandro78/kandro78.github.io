const cacheName='k78-2cfa1871e85a6c',files=["index.html", "help.html", "hub.html", "library.html", "scan.js", "signatures.json", "style.css", "extra.css", "catalog.js", "directory.js", "site.js", "themes.js", "extend.js", "extend.css", "page.js", "motion.js", "stats.js", "assets/emblem.png", "assets/k78-crest.png", "assets/icon192.png", "assets/icon512.png", "assets/Anton-Regular.ttf", "assets/Manrope-Medium.ttf", "assets/Manrope-ExtraBold.ttf", "assets/cthulhu.webp", "app.webmanifest"]
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('k78-')&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url)
 if(req.method!=='GET'||u.origin!==location.origin||u.search||!(/\.(html|js|json|css|webmanifest|ttf|webp|png)$/.test(u.pathname)||u.pathname==='/'))return
 e.respondWith((async()=>{
  const cache=await caches.open(cacheName)
  try{
   const response=await fetch(req)
   if(response.ok&&!response.redirected)await cache.put(req,response.clone()).catch(()=>{})
   return response
  }catch{
   return await cache.match(req)||(req.mode==='navigate'?await cache.match('help.html'):Response.error())
  }
 })())
})
