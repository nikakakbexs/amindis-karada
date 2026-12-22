// მარტივი service worker: საშუალებას აძლევს ტელეფონს საიტი აპლიკაციასავით დააყენოს.
// გვერდი (HTML): ჯერ ინტერნეტიდან, რომ ახალი ვერსია მაშინვე ჩანდეს; ნელ ქსელში (3 წამი) ან მის გარეშე ქეშიდან.
// კოდი და სურათები: პირდაპირ ქეშიდან, მათ მისამართში შიგთავსის კოდია და შეცვლილს ახალი მისამართი აქვს.
// API-ს არასოდეს ვინახავთ ქეშში. CACHE და SHELL ივსება ატვირთვისას (tools/build.mjs).
const CACHE = 'karada-dev';
const SHELL = ['/'];

self.addEventListener('install', e => {
  // თუ რომელიმე ფაილი ვერ ჩამოვიდა (ან მის მაგივრად გვერდი მოვიდა), არაფერს ვცვლით: შემდეგ გახსნაზე თავიდან ცდის
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(async url => {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok || (url !== '/' && /text\/html/.test(res.headers.get('content-type')))) throw new Error(url);
    await c.put(url, res);
  }))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function page(request) {
  const cached = caches.open(CACHE).then(c => c.match('/'));
  const net = fetch(request);
  net.catch(() => {});
  const slow = new Promise(ok => setTimeout(ok, 3000)).then(() => cached);
  try { return (await Promise.race([net, slow])) || await net; }
  catch { return (await cached) || Response.error(); }
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') { e.respondWith(page(e.request)); return; }
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request)).then(r => r || fetch(e.request)));
});
