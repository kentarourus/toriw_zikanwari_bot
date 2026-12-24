const cacheName='school-daybook-31-v2';
const files=['./','./index.html','./manifest.webmanifest','./app.js','./style.css','./view.js','./weather.js',
 '../../assets/js/navigation.js','../../assets/js/usage.js','../../assets/js/daybook.js','../../assets/js/schedule-ui.js','../../assets/js/timetable-dates.js?v=3',
 '../../assets/js/colors.js','../../assets/js/notices.js','../../assets/js/workbook.js?v=15',
 '../../assets/js/analytics.js','../../assets/js/pwa.js?v=21','../../assets/styles/install.css',
 '../../assets/styles/daybook.css','../../data/3-1.json','../../data/history-3-1.json'];
const urls=files.map(p=>new URL(p,self.registration.scope).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys()){
  if(name.startsWith('school-daybook-31-')&&name!==cacheName)await caches.delete(name);
 }
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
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
