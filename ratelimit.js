// დაცვა ბოროტად გამოყენებისგან: ძვირი მოთხოვნები (AI, ფოტოების ძებნა) იზღუდება
//  1) თითო მომხმარებელზე, 2) თითო IP მისამართზე (ბევრი ანგარიშის შექმნით რომ ვერ გვერდი აუარონ),
//  3) მთელ საიტზე დღეში (ბიუჯეტის ბოლო მცველი: რაც არ უნდა მოხდეს, დღეში ამაზე მეტი არ დაიხარჯება).
// მრიცხველები ბაზაშია (rate_events), რადგან Vercel-ზე ყოველი მოთხოვნა შეიძლება სხვა სერვერზე მოხვდეს.
import { q, one } from './db.js';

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
  const ip = h['x-real-ip'] || String(h['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || '';
  return String(ip).slice(0, 64) || 'unknown';
}

export class RateLimitError extends Error {
  constructor(retryAfter, code = 'rate_limited') { super(code); this.code = code; this.retryAfter = retryAfter; }
}

// ბოლო DAY წამში რამდენი ჩანაწერია თითო ფანჯარაში + როდის გათავისუფლდება ადგილი
async function over(bucket, key, windows) {
  const cols = windows.map(([s], i) => `count(*) FILTER (WHERE at > now() - interval '${s} seconds') AS c${i}`).join(', ');
  const max = Math.max(...windows.map(([s]) => s));
  const row = await one(`SELECT ${cols} FROM rate_events WHERE bucket = $1 AND key = $2 AND at > now() - interval '${max} seconds'`, [bucket, key]);
  for (const [i, [secs, limit]] of windows.entries()) {
    if (+row[`c${i}`] > limit) {
      // როდის „გავა“ ფანჯრიდან ის ჩანაწერი, რომლის შემდეგაც ისევ ლიმიტში ვიქნებით
      const r = await one(`SELECT EXTRACT(EPOCH FROM (at + interval '${secs} seconds' - now())) AS wait FROM rate_events
        WHERE bucket = $1 AND key = $2 AND at > now() - interval '${secs} seconds' ORDER BY at DESC OFFSET $3 LIMIT 1`, [bucket, key, limit]);
      return Math.max(1, Math.ceil(+(r?.wait ?? secs)));
    }
  }
  return 0;
}

// ჯერ ვწერთ, მერე ვითვლით (ერთდროული მოთხოვნების ნაკადი ვერ „გაძვრება“); თუ ლიმიტს გადააჭარბა, ჩანაწერს ვშლით.
export async function limit(bucket, { req, userId = null, key = null }) {
  if (process.env.RATE_LIMIT === '0') return;
  const L = LIMITS[bucket];
  const keys = [];
  if (L.user && userId != null) keys.push([`u:${userId}`, L.user]);
  if (L.user && L.ipMul) keys.push([`ip:${clientIp(req)}`, L.user.map(([s, n]) => [s, n * L.ipMul])]);
  if (L.ip) keys.push([key ? `k:${key}` : `ip:${clientIp(req)}`, L.ip]);
  if (Math.random() < 0.02) q(`DELETE FROM rate_events WHERE at < now() - interval '2 days'`).catch(() => {});
  const ids = [];
  for (const [k] of keys) ids.push((await one('INSERT INTO rate_events (bucket, key) VALUES ($1, $2) RETURNING id', [bucket, k])).id);
  try {
    for (const [k, w] of keys) {
      const wait = await over(bucket, k, w);
      if (wait) throw new RateLimitError(wait);
    }
    const cap = L.global?.();
    if (cap != null) {
      const g = await one(`SELECT count(*) AS n FROM rate_events WHERE bucket = $1 AND key LIKE 'u:%' AND at > now() - interval '1 day'`, [bucket]);
      if (+g.n > cap) throw new RateLimitError(HOUR, 'daily_cap');
    }
  } catch (err) {
    await q('DELETE FROM rate_events WHERE id = ANY($1)', [ids]).catch(() => {});
    throw err;
  }
}
