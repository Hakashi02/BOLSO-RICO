const CACHE='bolso-rico-v2';
const SHELL=['./','index.html','manifest.json','config.js','assets/icone.svg','privacidade.html'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled(SHELL.map(u=>c.add(u)))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=='GET')return;
  // Nunca cachear API/auth do Supabase (dados pessoais)
  if(url.hostname.endsWith('.supabase.co'))return;
  if(e.request.mode==='navigate'){
    e.respondWith(fetch(e.request).then(r=>{
      const copy=r.clone();
      caches.open(CACHE).then(c=>c.put('index.html',copy));
      return r;
    }).catch(()=>caches.match('index.html')));
    return;
  }
  const cdn=url.hostname==='cdn.jsdelivr.net'||url.hostname==='cdn.simpleicons.org';
  if(url.origin===self.location.origin||cdn){
    e.respondWith(caches.match(e.request).then(hit=>{
      const net=fetch(e.request).then(r=>{
        if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}
        return r;
      }).catch(()=>hit);
      return hit||net;
    }));
  }
});
