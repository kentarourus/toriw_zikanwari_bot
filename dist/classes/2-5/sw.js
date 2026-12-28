const cacheName='school-daybook-25-v5';
const files=['./','./index.html','./manifest.webmanifest','../../assets/classroom/app.js','../../assets/classroom/style.css','../../assets/classroom/view.js','../../assets/classroom/weather.js',
 '../../assets/js/constellations.js','../../assets/js/moon.js','../../assets/js/navigation.js','../../assets/js/usage.js','../../assets/js/daybook.js','../../assets/js/schedule-ui.js','../../assets/js/timetable-dates.js?v=3',
 '../../assets/js/colors.js','../../assets/js/notices.js','../../assets/js/workbook.js?v=15',
 '../../assets/js/analytics.js','../../assets/js/pwa.js?v=21','../../assets/styles/install.css',
 '../../assets/styles/daybook.css','../../data/2-5.json','../../data/history-2-5.json'];
const urls=files.map(p=>new URL(p,self.registration.scope).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys()){
  if(name.startsWith('school-daybook-25-')&&name!==cacheName)await caches.delete(name);
 }
 await self.clients.claim();
})()));
// Serve installed code immediately. Always keep HTML and timetable data network-first.
const staticFiles=new Set(files.map(p=>new URL(p,self.registration.scope)).filter(u=>/\.(js|css)$/.test(u.pathname)).map(u=>u.href));
self.addEventListener('fetch',event=>{
 if(event.request.method==='GET'&&staticFiles.has(event.request.url)){
  const cache=caches.open(cacheName);
  const hit=cache.then(c=>c.match(event.request));
  const update=fetch(event.request,{cache:'no-cache'});
  event.waitUntil(Promise.all([cache,update]).then(([c,r])=>{
   if(r.ok)return c.put(event.request,r.clone());
  }).catch(()=>{}));
  event.respondWith(hit.then(r=>r||update));
  return;
 }
 const req=event.request;
 if(req.method!=='GET')return;
 const url=new URL(req.url);
 if(req.mode==='navigate')url.search='';
 if(!urls.includes(url.href))return;
 event.respondWith((async()=>{
  const cache=await caches.open(cacheName);
  try{
   const res=await fetch(req,{cache:'no-store'});
   if(res.ok)await cache.put(url.href,res.clone()).catch(()=>{});
   return res;
  }catch{
   return await cache.match(url.href)||Response.error();
  }
 })());
});
