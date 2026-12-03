// Overtone offline support.
// The page itself is fetched fresh whenever there is a connection (so updates show up right away),
// and the saved copy is used when there is no signal. Icons and fonts come from the cache first.
const CACHE='overtone-v2';
const SHELL=['./','./index.html','./manifest.json','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
function timeout(ms){return new Promise(r=>setTimeout(()=>r(null),ms));}
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const url=new URL(req.url),same=url.origin===self.location.origin,fonts=/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if(!same&&!fonts)return;
  const page=req.mode==='navigate'||(same&&/(\/|\.html)$/.test(url.pathname));
  if(page){ // network first (4 s), then the saved copy
    e.respondWith(caches.open(CACHE).then(async c=>{
      const net=fetch(req,{cache:'no-store'}).then(r=>{if(r&&r.ok)c.put('./index.html',r.clone());return r;}).catch(()=>null);
      const r=await Promise.race([net,timeout(4000)]);
      return r||(await c.match('./index.html'))||(await net)||Response.error();
    }));return;}
  e.respondWith(caches.open(CACHE).then(async c=>{ // everything else: cache first, refresh in background
    const hit=await c.match(req,{ignoreSearch:same});
    const net=fetch(req).then(r=>{if(r&&(r.ok||r.type==='opaque'))c.put(req,r.clone());return r;}).catch(()=>null);
    if(hit){e.waitUntil(net);return hit;}return (await net)||Response.error();
  }));
});
