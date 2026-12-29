/* Lettrix sans réseau : garde le jeu, ses mots et ses polices sur l'appareil.
   La page vient toujours d'internet si possible, sinon de la copie gardée ; le reste vient d'abord de la copie. */
const C="lettrix-1",HOME=new URL("./",self.location).href,WAIT=4000;
const CDN=/^https:\/\/(unpkg\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
const OWN=["manifest.webmanifest","accents.txt","accents-es.txt","icone-180.png?2","icone-192.png?2","icone-32.png?2","icone.svg?2","cigogne.svg"];
const clean=u=>u.split("#")[0],isPage=u=>/^(index\.html)?$/.test(clean(u).split("?")[0].slice(HOME.length)),ours=u=>u.startsWith(HOME);
const find=(c,u)=>c.match(u,{ignoreVary:true});
async function load(c,u){const r=await fetch(u,ours(u)?{}:{mode:"cors",credentials:"omit"});if(r.ok)await c.put(u,r.clone());return r}
self.addEventListener("install",e=>{e.waitUntil((async()=>{
  const c=await caches.open(C);if(!(await load(c,HOME)).ok)throw 0;
  await Promise.all(OWN.map(f=>load(c,HOME+f).catch(()=>{})));await self.skipWaiting()})())});
self.addEventListener("activate",e=>{e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith("lettrix-")&&k!=C)await caches.delete(k);await self.clients.claim()})())});
async function page(e){
  const c=await caches.open(C),hit=await find(c,HOME);
  const net=fetch(e.request).then(async r=>{if(r.ok)await c.put(HOME,r.clone());return r});e.waitUntil(net.catch(()=>{}));
  if(!hit)return net;
  return Promise.race([net.then(r=>r.ok?r:hit,()=>hit),new Promise(r=>setTimeout(()=>r(hit),WAIT))]);
}
async function file(e,u){
  const c=await caches.open(C),hit=await find(c,u);
  if(!hit)return load(c,u).catch(()=>fetch(e.request));
  if(ours(u))e.waitUntil(load(c,u).catch(()=>{}));   // nos fichiers peuvent changer : on rafraîchit la copie
  return hit;
}
self.addEventListener("fetch",e=>{
  const u=clean(e.request.url);if(e.request.method!="GET")return;
  if(ours(u)&&!u.endsWith("/sw.js"))e.respondWith(isPage(u)?page(e):file(e,u));
  else if(CDN.test(u))e.respondWith(file(e,u));
});
/* la page dit ce qu'elle a utilisé (mots, polices…) : on complète la copie, puis on confirme */
self.addEventListener("message",e=>{
  const l=e.data&&e.data.keep;if(!Array.isArray(l))return;
  e.waitUntil((async()=>{
    const c=await caches.open(C);let ok=!!(await find(c,HOME));
    await Promise.all([...new Set(l.map(clean))].filter(u=>CDN.test(u)||(ours(u)&&!isPage(u)&&!u.endsWith("/sw.js"))).map(async u=>{if(!(await find(c,u)))try{if(!(await load(c,u)).ok)ok=false}catch(x){ok=false}}));
    if(e.source)e.source.postMessage({kept:ok})})());
});
