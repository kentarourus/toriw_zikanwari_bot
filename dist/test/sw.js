const CACHE = 'school-daybook-test-v36';
const APP_FILES = [
 './experiments.js?v=36','./experiments.css?v=36','./letters.js?v=36','./letters.css?v=36','./timeline.js?v=36','./compare.css?v=36','./after-school.js?v=36','./preparation.js?v=36','./preparation.css?v=36',
 '../assets/js/constellations.js','../assets/js/moon.js','../assets/js/navigation.js','../assets/js/usage.js','../assets/js/daybook.js','./schedule-ui.js?v=36','./policy.js?v=35','../assets/js/timetable-dates.js?v=3','../assets/js/colors.js','../assets/styles/daybook.css','../data/history-2-3.json',
 './','./index.html','./style.css?v=25','./view.js?v=35','./landscape.js?v=34','./typography.js?v=34','./portal.css?v=35','./portal.js?v=35','./weather.js?v=35','./forecast.js?v=35','./periods.js?v=35','./usage.js','./app.js?v=36','./colors.js',
 './notices.js','./timetable-dates.js?v=3','./workbook.js?v=33','../data/2-3.json'
];

self.addEventListener('install', event => {
  const requests=APP_FILES.map(file=>new Request(new URL(file,self.registration.scope),{cache:'reload'}));
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(requests)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => (key.startsWith('timetable-test-')||key.startsWith('school-daybook-test-')) && key !== CACHE).map(key => caches.delete(key)))));
  self.clients.claim();
});

// Serve installed code immediately. Always keep HTML and timetable data network-first.
const staticFiles=new Set(APP_FILES.map(p=>new URL(p,self.registration.scope)).filter(u=>/\.(js|css)$/.test(u.pathname)).map(u=>u.href));
self.addEventListener('fetch',event=>{
 // Archive previews are loaded on demand, outside the live timetable cache.
 if(event.request.url.startsWith(self.registration.scope+'history/'))return;
 if(event.request.method==='GET'&&staticFiles.has(event.request.url)){
  const cache=caches.open(CACHE);
  const hit=cache.then(c=>c.match(event.request));
  const update=fetch(event.request,{cache:'no-cache'});
  event.waitUntil(Promise.all([cache,update]).then(([c,r])=>{
   if(r.ok)return c.put(event.request,r.clone());
  }).catch(()=>{}));
  event.respondWith(hit.then(r=>r||update));
  return;
 }
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;
  if (event.request.mode === 'navigate') {
    // Never replace an installed page with a temporary server error.
    const cache = caches.open(CACHE);
    const network = fetch(event.request,{cache:'no-cache'}).catch(() => null);
    event.waitUntil(network.then(response => {
      if (response?.status !== 200) return;
      const copy = response.clone();
      return cache.then(store => store.put(event.request, copy));
    }).catch(() => {}));
    event.respondWith(network.then(async response => {
      if (response && response.status < 500) return response;
      const store = await cache;
      return await store.match(event.request) || await store.match('./') || response || Response.error();
    }));
    return;
  }
  event.respondWith(fetch(event.request, {cache:'no-store'}).then(async response => {
    if(response.ok){const cache=await caches.open(CACHE);await cache.put(event.request,response.clone());}
    return response;
  }).catch(() => caches.match(event.request)));
});
