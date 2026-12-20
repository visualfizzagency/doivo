// Doivo PWA service worker — cache the shell, never cache chat/API responses.
const CACHE='doivo-shell-v1';
const SHELL=['./','index.html','models.html','desktop.html','skills.html','pricing.html','docs.html','download.html','login.html','assets/site.css','assets/site.js','assets/doivo-logo.svg','assets/doivo-icon.svg','manifest.webmanifest'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.pathname.includes('/v1/')||u.pathname.includes('chat'))return;
  e.respondWith(fetch(e.request).then(r=>{const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));return r;})
    .catch(()=>caches.match(e.request)));});
