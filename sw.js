// 讓 app 沒有網路也能開。只存 app 本身，不碰你的帳。
const V='lyqb-3',OCR='lyqb-ocr',DIR='/ocr1/'; // 認字模型分開存，更新 app 時不用重新下載
const FILES=['./','manifest.webmanifest','manifest-l.webmanifest','manifest-d.webmanifest','icon-192.png','icon-512.png','icon-mask.png','apple-touch-icon.png','reader-1.mjs','parse-1.mjs'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('lyqb-')&&x!==V&&x!==OCR).map(x=>caches.delete(x)))).then(()=>caches.open(OCR)).then(async c=>{for(const x of await c.keys())if(!x.url.includes(DIR))await c.delete(x)}).then(()=>self.clients.claim())));
// 先開手機裡的版本，再悄悄看有沒有新的；有就下次打開生效
let changed=Promise.resolve(false);
const refresh=async(c,old)=>{
  const r=await fetch('./',{cache:'no-cache'});
  if(!r.ok)return{r,n:false};
  const a=old&&await old.clone().text(),b=await r.clone().text();
  if(!b.includes('lyqb-app'))return{r:old||r,n:false}; // 拿到的不是這個 app（例如錯誤頁），不要存
  await c.put('./',r.clone());
  return{r,n:!!old&&a!==b};
};
self.addEventListener('message',e=>{if(e.data==='check')e.waitUntil(changed.then(n=>n&&e.source.postMessage('new')))});
self.addEventListener('fetch',e=>{
  const q=e.request;
  if(q.method!=='GET'||new URL(q.url).origin!==location.origin)return;
  if(q.mode==='navigate'){
    e.respondWith((async()=>{const c=await caches.open(V),hit=await c.match('./');
      if(hit){changed=refresh(c,hit.clone()).then(x=>x.n,()=>false);e.waitUntil(changed);return hit}
      return(await refresh(c)).r})());
    return;
  }
  const big=/\/ocr\d+\//.test(q.url);
  if(big||/\.mjs$/.test(q.url)){ // 用過一次就留在手機，之後沒有網路也能拍收據
    e.respondWith((async()=>{const c=await caches.open(big?OCR:V),h=await c.match(q.url);if(h)return h;
      const r=await fetch(q);if(r.ok)e.waitUntil(c.put(q.url,r.clone()));return r})());
    return;
  }
  e.respondWith(caches.open(V).then(c=>c.match(q,{ignoreSearch:true})).then(h=>h||fetch(q)));
});
