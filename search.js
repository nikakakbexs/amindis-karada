// საძიებო სერვისები (Google-ის შედეგები): Bright Data (თვეში 5000 უფასო მოთხოვნა) და Serper.dev (სათადარიგო და Google Lens).
// SEARCH_PROVIDER=brightdata: ჯერ Bright Data; თუ თვიური ლიმიტი ამოიწურა, გაფუჭდა ან გასაღები არ არის, იგივე კითხვა Serper-ს ეგზავნება.
import { one } from './db.js';

const bdKey = () => process.env.BRIGHTDATA_API_KEY;
const serperKey = () => process.env.SERPER_API_KEY;
const bdFirst = () => process.env.SEARCH_PROVIDER === 'brightdata' && !!bdKey();
// Lens მხოლოდ Serper-შია, დანარჩენს ორივე აკეთებს
export const lensEnabled = () => !!serperKey();
export const searchEnabled = () => !!serperKey() || bdFirst();

// Bright Data ლიმიტზე თვითონ არ ჩერდება: ბალანსი მინუსში მიდის და ანგარიში იბლოკება. ამიტომ ჩვენ ვჩერდებით 5000-მდე.
// თანხის შეტანის შემდეგ ლიმიტი იზრდება BRIGHTDATA_MONTHLY_LIMIT-ით (wrangler.toml).
const monthlyLimit = () => { const n = parseInt(process.env.BRIGHTDATA_MONTHLY_LIMIT, 10); return Number.isFinite(n) && n >= 0 ? n : 4800; };
// მათი თვის დაწყების ზუსტი საათი უცნობია: ახალ თვეს 12 საათით გვიან ვიწყებთ
const month = () => new Date(Date.now() - 12 * 3600e3).toISOString().slice(0, 7);

// ერთი ბრძანებით ვამოწმებთ და ვითვლით, რომ ერთდროულმა მოთხოვნებმა ლიმიტს ვერ გადააჭარბონ. წარუმატებელიც ითვლება.
export async function takeCredit() {
  const cap = monthlyLimit();
  if (cap < 1) return false;
  return !!await one(`INSERT INTO search_usage (provider, month, n) VALUES ('brightdata', $1, 1)
    ON CONFLICT (provider, month) DO UPDATE SET n = n + 1 WHERE n < $2 RETURNING n`, [month(), cap]);
}

export async function serper(endpoint, body) {
  const res = await fetch(`https://google.serper.dev/${endpoint}`, {
    method: 'POST',
    headers: { 'X-API-KEY': serperKey(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`serper ${endpoint} ${res.status}`);
  return res.json();
}

export async function brightData(url) {
  if (!await takeCredit()) throw new Error('brightdata monthly limit');
  const res = await fetch('https://api.brightdata.com/request', {
    method: 'POST',
    headers: { Authorization: `Bearer ${bdKey()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ zone: process.env.BRIGHTDATA_ZONE || 'gardari', url, format: 'raw' }),
    signal: AbortSignal.timeout(12000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`brightdata ${res.status} ${text.slice(0, 200)}`);
  try { return JSON.parse(text); }
  catch { throw new Error(`brightdata bad answer: ${res.headers.get('x-brd-error') || text.slice(0, 200)}`); }
}

const googleUrl = (q, images) => `https://www.google.com/search?q=${encodeURIComponent(q)}${images ? '&tbm=isch' : ''}&hl=en&gl=us&brd_json=1`;
const http = u => (/^https?:\/\//.test(u || '') ? u : null);

// ორივე სერვისის პასუხი ერთ ფორმაზე მოგვყავს
export const fromBrightData = {
  images: d => (d.images || []).map(x => ({ image: http(x.original_image) || http(x.image), thumb: http(x.image) || http(x.original_image),
    width: x.original_width, title: x.title || x.image_alt || '', source: x.source || '', link: http(x.link) })),
  pages: d => (d.organic || []).map(x => ({ link: http(x.link), title: x.title || '' })),
};
export const fromSerper = {
  images: d => (d.images || []).map(x => ({ image: http(x.imageUrl), thumb: http(x.thumbnailUrl) || http(x.imageUrl),
    width: x.imageWidth, title: x.title || '', source: x.source || '', link: http(x.link) })),
  pages: d => (d.organic || []).map(x => ({ link: http(x.link), title: x.title || '' })),
};

export const viaBrightData = async (kind, q) => fromBrightData[kind](await brightData(googleUrl(q, kind === 'images')));
export const viaSerper = async (kind, q) => fromSerper[kind](await serper(kind === 'images' ? 'images' : 'search', { q, num: kind === 'images' ? 20 : 10 }));

// kind: 'images' (Google Images) ან 'pages' (ჩვეულებრივი ძებნა)
export async function webSearch(kind, q) {
  if (bdFirst()) {
    try { return await viaBrightData(kind, q); }
    catch (err) {
      if (!serperKey()) throw err;
      console.error('Bright Data failed, using Serper:', err.message);
    }
  }
  return viaSerper(kind, q);
}
