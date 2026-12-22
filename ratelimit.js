// დაცვა ბოროტად გამოყენებისგან: ძვირი მოთხოვნები (AI, ფოტოების ძებნა) იზღუდება
//  1) თითო მომხმარებელზე, 2) თითო IP მისამართზე (ბევრი ანგარიშის შექმნით რომ ვერ გვერდი აუარონ),
//  3) მთელ საიტზე დღეში (ბიუჯეტის ბოლო მცველი: რაც არ უნდა მოხდეს, დღეში ამაზე მეტი არ დაიხარჯება).
// მრიცხველები ბაზაშია (rate_events), რადგან Cloudflare-ზე ყოველი მოთხოვნა შეიძლება სხვა სერვერზე მოხვდეს.
import { one, batch } from './db.js';

const MIN = 60, HOUR = 3600, DAY = 86400;
const env = (name, def) => { const v = parseInt(process.env[name], 10); return Number.isFinite(v) && v >= 0 ? v : def; };

// [წამები, რამდენი]: თითო მომხმარებელზე. IP-ზე ლიმიტი ორჯერ მეტია (ერთ Wi-Fi-ზე რამდენიმე ადამიანი შეიძლება იყოს).
export const LIMITS = {
  // ტანსაცმლის ამოცნობა და ძებნა (AI + Serper): ყველაზე ძვირი
  search: { user: [[MIN, 5], [HOUR, 40], [DAY, 120]], ipMul: 2, global: () => env('DAILY_SEARCH_CAP', 1500) },
  // ჩაცმულობის შერჩევა, 2D ნახატი
  ai: { user: [[MIN, 8], [HOUR, 80], [DAY, 300]], ipMul: 2, global: () => env('DAILY_AI_CAP', 4000) },
  // პიქსელური ხატულა (თითო ნივთზე ერთხელ, გარდერობის გახსნისას რამდენიმე ერთად)
  icon: { user: [[MIN, 20], [HOUR, 150], [DAY, 400]], ipMul: 2, global: () => env('DAILY_ICON_CAP', 4000) },
  // ამინდი (MET Norway უფასოა, მაგრამ ბევრი მოთხოვნა არ უყვართ; ქეშიც გვაქვს)
  weather: { user: [[MIN, 20], [HOUR, 200]], ipMul: 2 },
  // რეგისტრაცია და შესვლა: მხოლოდ IP-ზე (პაროლის გამოცნობისა და ანგარიშების მასობრივი შექმნის წინააღმდეგ)
  register: { ip: [[HOUR, 5], [DAY, 15]] },
  login: { ip: [[MIN, 10], [HOUR, 40]] },
  login_email: { ip: [[15 * MIN, 8], [DAY, 40]] },
};

export function clientIp(req) {
  const h = req.headers;
  const ip = h['cf-connecting-ip'] || h['x-real-ip'] || String(h['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || '';
  return String(ip).slice(0, 64) || 'unknown';
}

export class RateLimitError extends Error {
  constructor(retryAfter, code = 'rate_limited') { super(code); this.code = code; this.retryAfter = retryAfter; }
}

// როდის გათავისუფლდება ადგილი ფანჯარაში (მხოლოდ მაშინ ვითვლით, როცა ლიმიტი უკვე გადაჭარბებულია)
async function waitFor(bucket, key, secs, limit) {
  const r = await one(`SELECT at FROM rate_events WHERE bucket = $1 AND key = $2 AND at > $3 ORDER BY at DESC LIMIT 1 OFFSET $4`,
    [bucket, key, Date.now() - secs * 1000, limit]);
  return Math.max(1, Math.ceil(r ? (r.at - Date.now()) / 1000 + secs : secs));
}

// ერთი გზავნილით ბაზაში: ვწერთ ახალ ჩანაწერებს და იქვე ვითვლით ყველა ფანჯარას (ახალი ჩანაწერიც ითვლება)
export async function limit(bucket, { req, userId = null, key = null }) {
  if (process.env.RATE_LIMIT === '0') return;
  const L = LIMITS[bucket];
  const keys = [];
  if (L.user && userId != null) keys.push([`u:${userId}`, L.user]);
  if (L.user && L.ipMul) keys.push([`ip:${clientIp(req)}`, L.user.map(([s, n]) => [s, n * L.ipMul])]);
  if (L.ip) keys.push([key ? `k:${key}` : `ip:${clientIp(req)}`, L.ip]);
  const now = Date.now(), hour = Math.floor(now / 3600e3);
  if (Math.random() < 0.02) {
    batch([['DELETE FROM rate_events WHERE at < $1', [now - 2 * 864e5]], ['DELETE FROM rate_totals WHERE hour < $1', [hour - 48]]]).catch(() => {});
  }
  const cap = L.global?.(), counted = cap != null && userId != null;
  const list = [[`INSERT INTO rate_events (bucket, key, at) VALUES ${keys.map((_, i) => `($1, $${i + 3}, $2)`).join(', ')} RETURNING id`,
    [bucket, now, ...keys.map(([k]) => k)]]];
  // თითო გასაღებზე ერთი წაკითხვა: ყველაზე გრძელი ფანჯარა, მოკლეები იქვე ითვლება
  for (const [k, w] of keys) {
    list.push([`SELECT ${w.map((_, i) => `COALESCE(SUM(at > $${i + 4}), 0) AS c${i}`).join(', ')} FROM rate_events WHERE bucket = $1 AND key = $2 AND at > $3`,
      [bucket, k, now - Math.max(...w.map(([s]) => s)) * 1000, ...w.map(([s]) => now - s * 1000)]]);
  }
  if (counted) list.push(['INSERT INTO rate_totals (bucket, hour, n) VALUES ($1, $2, 1) ON CONFLICT (bucket, hour) DO UPDATE SET n = n + 1', [bucket, hour]]);
  if (cap != null) list.push(['SELECT COALESCE(SUM(n), 0) AS g FROM rate_totals WHERE bucket = $1 AND hour > $2', [bucket, hour - 24]]);
  const out = await batch(list);
  try {
    for (const [j, [k, w]] of keys.entries()) {
      for (const [i, [secs, n]] of w.entries()) {
        if (out[j + 1][0][`c${i}`] > n) throw new RateLimitError(await waitFor(bucket, k, secs, n));
      }
    }
    if (cap != null && out.at(-1)[0].g > cap) throw new RateLimitError(HOUR, 'daily_cap');
  } catch (err) {
    // უარი არ ითვლება
    const undo = [[`DELETE FROM rate_events WHERE id IN (${out[0].map((_, i) => `$${i + 1}`).join(', ')})`, out[0].map(r => r.id)]];
    if (counted) undo.push(['UPDATE rate_totals SET n = n - 1 WHERE bucket = $1 AND hour = $2', [bucket, hour]]);
    await batch(undo).catch(() => {});
    throw err;
  }
}
