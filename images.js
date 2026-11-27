// პროდუქტის ფოტოს ძებნა ინტერნეტში (Google Images, Serper.dev-ის მეშვეობით) და ჩამოტვირთვა.
// გასაღები: SERPER_API_KEY (serper.dev, უფასოდ 2500 ძიება, ბარათი არ სჭირდება).
import { lookup } from 'node:dns/promises';
import net from 'node:net';

export const imageSearchEnabled = () => !!process.env.SERPER_API_KEY;

// აბრუნებს 0-8 კანდიდატ ფოტოს: { image, thumb, title, source, link }
export async function searchProductImages(query) {
  if (!imageSearchEnabled() || !query) return [];
  const res = await fetch('https://google.serper.dev/images', {
    method: 'POST',
    headers: { 'X-API-KEY': process.env.SERPER_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: query, num: 20 }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`image search ${res.status}`);
  const data = await res.json();
  const seen = new Set();
  return (data.images || [])
    .filter(x => /^https?:\/\//.test(x.imageUrl || ''))
    .filter(x => !(x.imageWidth && x.imageWidth < 250) && !/\.svg(\?|$)/i.test(x.imageUrl))
    .filter(x => (seen.has(x.imageUrl) ? false : seen.add(x.imageUrl)))
    .slice(0, 8)
    .map(x => ({ image: x.imageUrl, thumb: x.thumbnailUrl || x.imageUrl, title: x.title || '', source: x.source || x.domain || '', link: x.link || null }));
}

function isPrivateIp(ip) {
  if (net.isIPv6(ip)) {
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
  const addrs = await lookup(url.hostname, { all: true });
  if (!addrs.length || addrs.some(a => isPrivateIp(a.address))) throw new Error('bad_url');
  return url;
}

// ჩამოტვირთავს არჩეულ ფოტოს (მაქს. 3MB). აბრუნებს { mediaType, base64 }.
export async function downloadImage(rawUrl) {
  let url = await assertPublicUrl(rawUrl);
  let res;
  for (let hop = 0; hop < 4; hop++) { // გადამისამართებებს ხელით ვამოწმებთ
    res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AmindisKarada/1.0)', Accept: 'image/*' } });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      url = await assertPublicUrl(new URL(res.headers.get('location'), url).href);
      continue;
    }
    break;
  }
  if (!res.ok) throw new Error(`download ${res.status}`);
  const type = (res.headers.get('content-type') || '').split(';')[0].trim();
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(type)) throw new Error('not_image');
  const len = +res.headers.get('content-length') || 0;
  if (len > 3e6) throw new Error('too_large');
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > 3e6 || buf.length < 1000) throw new Error('bad_size');
  return { mediaType: type, base64: buf.toString('base64') };
}
