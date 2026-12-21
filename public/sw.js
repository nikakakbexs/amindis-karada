// მარტივი service worker: საშუალებას აძლევს ტელეფონს საიტი აპლიკაციასავით დააყენოს.
// საიტის ფაილები: ჯერ ინტერნეტიდან, ქსელის გარეშე ქეშიდან. API-ს არასოდეს ვინახავთ ქეშში.
const CACHE = 'karada-v61';
const SHELL = ['/', '/index.html', '/app.js', '/style.css', '/i18n/ka.json', '/icon.svg', '/icon-192.png', '/garments.js', '/tour.js', '/tour-sample.js', '/tour-tshirt.jpg', '/pxman.js', '/man3d.js', '/landscape.js', '/shoes.js', '/man/body.png', '/man/head.png', '/man/blink.png', '/man/body-back.png', '/man/head-back.png', '/man/parts.png', '/clothes/hoodie.png', '/clothes/sweater.png', '/clothes/turtleneck.png', '/clothes/zipneck.png', '/clothes/pants.png', '/clothes/tshirt.png', '/clothes/jacket.png', '/clothes/parka.png', '/clothes/sherpa.png', '/clothes/bomber.png', '/clothes/zipup.png', '/clothes/leather.png', '/clothes/coat.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('/index.html'))));
});
