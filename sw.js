/* idiomaster 서비스워커 — 오프라인에서도 앱과 학습 데이터가 열려요 */
const V="im-v1",SHELL=["/","/index.html","/manifest.webmanifest","/icons/icon-192.png","/icons/icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=="GET"||u.origin!==location.origin)return;
  const nav=r.mode==="navigate"||u.pathname==="/"||u.pathname.endsWith("/index.html");
  if(nav){ /* 앱 본문은 네트워크 우선 → 항상 최신, 오프라인이면 저장본 */
    e.respondWith(fetch(r).then(x=>{const c=x.clone();caches.open(V).then(h=>h.put("/index.html",c));return x}).catch(()=>caches.match("/index.html")));
    return;
  }
  /* 데이터·이미지: 저장본을 먼저 보여 주고 뒤에서 새로 받아 갱신 */
  e.respondWith(caches.open(V).then(c=>c.match(r).then(hit=>{
    const net=fetch(r).then(x=>{if(x.ok)c.put(r,x.clone());return x}).catch(()=>hit);
    return hit||net;
  })));
});
