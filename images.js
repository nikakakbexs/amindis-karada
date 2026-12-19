// პროდუქტის ფოტოს ძებნა ინტერნეტში (Google Images, Serper.dev-ის მეშვეობით) და ჩამოტვირთვა.
// გასაღები: SERPER_API_KEY (serper.dev, უფასოდ 2500 ძიება, ბარათი არ სჭირდება).
// Cloudflare Workers-ს შიდა ქსელში წვდომა საერთოდ არ აქვს, ამიტომ იქ DNS-ის შემოწმება არ გვჭირდება
const onWorkers = globalThis.navigator?.userAgent === 'Cloudflare-Workers';
const isIPv6 = ip => ip.includes(':');
const isIPv4 = ip => /^\d{1,3}(\.\d{1,3}){3}$/.test(ip);

export const imageSearchEnabled = () => !!process.env.SERPER_API_KEY;

const COLOR_EN = { black: 'black', white: 'white', gray: 'grey', beige: 'beige', brown: 'brown', navy: 'navy blue',
  blue: 'blue', lightblue: 'light blue', green: 'green', olive: 'khaki', red: 'red', burgundy: 'burgundy', pink: 'pink',
  purple: 'purple', yellow: 'yellow', orange: 'orange', multicolor: 'print' };
// ცნობილი ბრენდების საიტები: ამ საიტებიდან მოსული ფოტო პირველ რიგში ჩანს
const BRAND_SITES = {
  'lc waikiki': ['lcw.com', 'lcwaikiki.com', 'lcwaikiki.ge'], 'lcw': ['lcw.com', 'lcwaikiki.com'],
  giordano: ['giordano.com', 'giordano.com.sg', 'giordano.com.hk', 'e-giordano.com'],
  "colin's": ['colins.com.tr', 'colins.ge', 'trendyol.com'], colins: ['colins.com.tr', 'colins.ge', 'trendyol.com'],
  zara: ['zara.com'], 'h&m': ['hm.com'], mango: ['mango.com'], koton: ['koton.com'], defacto: ['defacto.com.tr', 'defacto.com'],
  'pull&bear': ['pullandbear.com'], bershka: ['bershka.com'], uniqlo: ['uniqlo.com'], 'massimo dutti': ['massimodutti.com'],
};
export const colorEn = c => COLOR_EN[c] || '';
// აშკარად არა-ტანსაცმლის შედეგები (პირველი, სწრაფი ფილტრი; მთავარს AI აკეთებს)
const BLOCK_WORDS = /\b(recipe|food|cake|pizza|burger|salad|soup|cookie|chocolate|restaurant|menu|drink|coffee|kitchen|phone case|keychain|sticker|poster|wallpaper|toy|lego|car|furniture|perfume|makeup|watch|jewel|necklace|ring|earring)s?\b/i;

async function serper(endpoint, body) {
  const res = await fetch(`https://google.serper.dev/${endpoint}`, {
    method: 'POST',
    headers: { 'X-API-KEY': process.env.SERPER_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`serper ${endpoint} ${res.status}`);
  return res.json();
}

const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const onSites = (u, sites) => sites.some(s => hostOf(u) === s || hostOf(u).endsWith('.' + s));

function sitesFor(brand, brandDomain) {
  const key = String(brand || '').toLowerCase().replace(/[’`]/g, "'").trim();
  const sites = [...(BRAND_SITES[key] || [])];
  const d = hostOf(/^https?:/.test(brandDomain || '') ? brandDomain : `https://${brandDomain || ''}`);
  if (d && d.includes('.') && !sites.includes(d)) sites.push(d);
  return sites;
}

async function imageSearch(q) {
  const data = await serper('images', { q, num: 20 });
  return (data.images || [])
    .filter(x => /^https?:\/\//.test(x.imageUrl || ''))
    .filter(x => !(x.imageWidth && x.imageWidth < 250) && !/\.svg(\?|$)/i.test(x.imageUrl))
    .map(x => ({ image: x.imageUrl, thumb: x.thumbnailUrl || x.imageUrl, title: x.title || '', source: x.source || hostOf(x.link), link: x.link || null }));
}

// Google Lens (Serper): ფოტოთი ძიება. url უნდა იყოს საჯაროდ ხელმისაწვდომი ფოტოს მისამართი.
async function lensSearch(url, q) {
  const data = await serper('lens', q ? { url, q } : { url });
  const list = [...(data.organic || []), ...(data.visualMatches || data.visual_matches || []), ...(data.images || [])];
  return list
    .map(x => ({ image: x.imageUrl || x.image || x.thumbnailUrl, thumb: x.thumbnailUrl || x.thumbnail || x.imageUrl || x.image,
      title: x.title || '', source: x.source || hostOf(x.link), link: x.link || null, lens: q ? 'q' : true }))
    .filter(x => /^https?:\/\//.test(x.image || '') && /^https?:\/\//.test(x.thumb || '') && !/\.svg(\?|$)/i.test(x.image));
}

// პროდუქტის გვერდის მთავარი ფოტო (og:image): ყველაზე ზუსტი, როცა გვერდი შტრიხკოდით ან კოდით მოიძებნა
async function pageImage(link) {
  try {
    const { res, url } = await safeFetch(link, 'text/html', 6000);
    if (!res.ok || !(res.headers.get('content-type') || '').includes('html')) return null;
    const html = (await res.text()).slice(0, 400000);
    const m = html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*>/i);
    const c = m && m[0].match(/content=["']([^"']+)["']/i);
    if (!c) return null;
    const img = new URL(c[1].replace(/&amp;/g, '&'), url).href;
    return /^https?:/.test(img) ? img : null;
  } catch { return null; }
}

async function pagesFor(q, sites) {
  const data = await serper('search', { q, num: 10 });
  const links = (data.organic || []).map(o => ({ link: o.link, title: o.title || '' }));
  // ჯერ ბრენდის საიტი, მერე სხვა მაღაზიები
  links.sort((a, b) => onSites(b.link, sites) - onSites(a.link, sites));
  const top = links.slice(0, 3);
  const imgs = await Promise.all(top.map(p => pageImage(p.link)));
  return top.map((p, i) => imgs[i] && { image: imgs[i], thumb: imgs[i], title: p.title, source: hostOf(p.link), link: p.link, exact: true })
    .filter(Boolean);
}

// იარლიყიდან ამოკითხული ინფორმაციით ეძებს ნივთის ფოტოებს რამდენიმე გზით ერთდროულად.
// info: { brand, brand_domain, barcode, article_code, subtype, color, query }
export async function findProductImages(info) {
  if (!imageSearchEnabled()) return { candidates: [], queries: [] };
  const sites = sitesFor(info.brand, info.brand_domain);
  const code = info.article_code || '';
  const digits = code.match(/\d{6,}/)?.[0];
  const color = colorEn(info.color);
  const brand = info.brand || '';
  const type = info.subtype || '';
  const tasks = [];
  const queries = [];
  const add = (kind, q) => { if (q && q.trim()) { queries.push(q.trim()); tasks.push(kind === 'page' ? pagesFor(q.trim(), sites) : imageSearch(q.trim())); } };

  if (info.lens_url) { // ფოტოთი ძიება (Google Lens); ბრენდით ერთად = ისე, როგორც Lens-ში ფოტოს + ტექსტის დამატება
    tasks.push(lensSearch(info.lens_url)); queries.push('');
    if (brand) { tasks.push(lensSearch(info.lens_url, [brand, info.article_code].filter(Boolean).join(' '))); queries.push(''); }
  }
  if (info.queries?.length) { // იარლიყი + ფოტო ერთად (AI-ს მიერ შედგენილი ფრაზები)
    add('page', info.queries[0]);
    info.queries.forEach(q => add('img', q));
  } else if (info.query) add('img', info.query); // მომხმარებლის ტექსტი
  else {
    if (info.barcode) { add('page', info.barcode); add('img', info.barcode); }
    if (code || digits) {
      add('page', [brand, digits || code, color, type].filter(Boolean).join(' '));
      add('img', [brand, digits || code, color, type].filter(Boolean).join(' '));
      if (sites[0]) add('img', `site:${sites[0]} ${digits || code}`);
    }
    if (!tasks.length) add('img', [brand, type, color].filter(Boolean).join(' '));
  }
  const results = await Promise.allSettled(tasks);
  const errors = results.filter(r => r.status === 'rejected').map(r => r.reason?.message);
  errors.forEach(e => console.error('search part failed:', e));
  const all = results.flatMap(r => (r.status === 'fulfilled' ? r.value : []));
  const seen = new Set();
  const brandLc = brand.toLowerCase();
  const score = c => (c.exact ? 4 : 0) + (c.lens ? 2 : 0)
    + (brandLc.length > 1 && `${c.title} ${c.source} ${c.link || ''}`.toLowerCase().includes(brandLc) ? 3 : 0) + (onSites(c.link || '', sites) || onSites(c.image, sites) ? 2 : 0)
    + (color && (c.title || '').toLowerCase().includes(color.split(' ').pop()) ? 1 : 0);
  const candidates = all
    .filter(c => (seen.has(c.image) ? false : seen.add(c.image)))
    .map((c, i) => ({ ...c, _s: score(c), _i: i }))
    .sort((a, b) => b._s - a._s || a._i - b._i)
    .filter(c => !BLOCK_WORDS.test(`${c.title} ${c.source}`))
    .slice(0, info.limit || 14)
    .map(({ _s, _i, ...c }) => c);
  return { candidates, queries: [...new Set(queries.filter(Boolean))], errors };
}

function isPrivateIp(ip) {
  if (isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v.startsWith('::ffff:')) return isPrivateIp(v.slice(7));
    return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
  }
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

async function assertPublicUrl(raw) {
  const url = new URL(raw);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('bad_url');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if ((isIPv4(host) || isIPv6(host)) && isPrivateIp(host)) throw new Error('bad_url');
  if (onWorkers || /^localhost$/i.test(host)) { if (/^localhost$/i.test(host)) throw new Error('bad_url'); return url; }
  const { lookup } = await import('node:dns/promises');
  const addrs = await lookup(url.hostname, { all: true });
  if (!addrs.length || addrs.some(a => isPrivateIp(a.address))) throw new Error('bad_url');
  return url;
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];

// გადამისამართებებს ხელით ვამოწმებთ, რომ შიდა მისამართებზე არ წავიდეს
async function safeFetch(rawUrl, accept, timeout = 10000) {
  let url = await assertPublicUrl(rawUrl);
  let res;
  for (let hop = 0; hop < 4; hop++) {
    res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(timeout),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AmindisKarada/1.0)', Accept: accept } });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      url = await assertPublicUrl(new URL(res.headers.get('location'), url).href);
      continue;
    }
    break;
  }
  return { res, url };
}

// ჩამოტვირთავს არჩეულ ფოტოს (მაქს. 3MB). აბრუნებს { mediaType, base64 }.
export async function downloadImage(rawUrl, maxBytes = 3e6) {
  const { res } = await safeFetch(rawUrl, 'image/*');
  if (!res.ok) throw new Error(`download ${res.status}`);
  const type = (res.headers.get('content-type') || '').split(';')[0].trim();
  if (!IMAGE_TYPES.includes(type)) throw new Error('not_image');
  const len = +res.headers.get('content-length') || 0;
  if (len > maxBytes) throw new Error('too_large');
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > maxBytes || buf.length < 1000) throw new Error('bad_size');
  return { mediaType: type, base64: buf.toString('base64') };
}

// პატარა ფოტო AI-ით შესამოწმებლად (მაქს. 4 წამი)
export async function fetchThumb(url) {
  try {
    const { res } = await safeFetch(url, 'image/*', 4000);
    const type = (res.headers.get('content-type') || '').split(';')[0].trim();
    if (!res.ok || !['image/jpeg', 'image/png', 'image/webp'].includes(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 500 || buf.length > 1.5e6) return null;
    return { mediaType: type, base64: buf.toString('base64') };
  } catch { return null; }
}
