const CACHE='logic-lab-0.9.8.2';const ASSETS=['./','./index.html','./style.css?v=0.9.8.2','./engine.js','./app.js?v=0.9.8.2','./manifest.webmanifest','./icon.svg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('logic-lab-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const url=new URL(e.request.url);if(e.request.method!=='GET'||url.origin!==self.location.origin)return;
if(url.searchParams.has('update-check')){e.respondWith(fetch(e.request,{cache:'no-store'}));return}
if(e.request.mode==='navigate'&&url.searchParams.has('update')){e.respondWith(fetch(e.request,{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error('Update unavailable');try{await (await caches.open(CACHE)).put('./index.html',r.clone())}catch(e){}return r}).catch(async()=>await caches.match('./index.html')||Response.error()));return}
e.respondWith(fetch(e.request).then(r=>{if(r.ok){let clone=r.clone();caches.open(CACHE).then(c=>c.put(e.request,clone)).catch(()=>{})}return r}).catch(async()=>await caches.match(e.request)||(e.request.mode==='navigate'?await caches.match('./index.html'):Response.error())))});
