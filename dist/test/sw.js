const CACHE = 'school-daybook-test-v19';
const APP_FILES = [
 '../assets/js/navigation.js','../assets/js/usage.js','../assets/js/daybook.js','../assets/js/schedule-ui.js','../assets/js/timetable-dates.js?v=3','../assets/js/colors.js','../assets/styles/daybook.css','../data/history-2-3.json',
 './','./index.html','./style.css','./view.js','./weather.js','./usage.js','./app.js','./colors.js',
 './notices.js','./timetable-dates.js?v=3','./workbook.js?v=15','../data/2-3.json'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(APP_FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => (key.startsWith('timetable-test-')||key.startsWith('school-daybook-test-')) && key !== CACHE).map(key => caches.delete(key)))));
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then(response => {
      const copy = response.clone();
      caches.open(CACHE).then(cache => cache.put(event.request, copy));
      return response;
    }).catch(() => caches.match(event.request).then(response => response || caches.match('./'))));
    return;
  }
  event.respondWith(fetch(event.request, {cache:'no-store'}).then(async response => {
    if(response.ok){const cache=await caches.open(CACHE);await cache.put(event.request,response.clone());}
    return response;
  }).catch(() => caches.match(event.request)));
});
