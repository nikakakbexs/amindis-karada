// დაცვა ბოროტად გამოყენებისგან: ძვირი მოთხოვნები (AI, ფოტოების ძებნა) იზღუდება
//  1) თითო მომხმარებელზე, 2) თითო IP მისამართზე (ბევრი ანგარიშის შექმნით რომ ვერ გვერდი აუარონ),
//  3) მთელ საიტზე დღეში (ბიუჯეტის ბოლო მცველი: რაც არ უნდა მოხდეს, დღეში ამაზე მეტი არ დაიხარჯება).
// მრიცხველები ბაზაშია (rate_events), რადგან Cloudflare-ზე ყოველი მოთხოვნა შეიძლება სხვა სერვერზე მოხვდეს.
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
  const ip = h['cf-connecting-ip'] || h['x-real-ip'] || String(h['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || '';
  return String(ip).slice(0, 64) || 'unknown';
}

export class RateLimitError extends Error {
  constructor(retryAfter, code = 'rate_limited') { super(code); this.code = code; this.retryAfter = retryAfter; }
}

// როდის გათავისუფლდება ადგილი ფანჯარაში (მხოლოდ მაშინ ვითვლით, როცა ლიმიტი უკვე გადაჭარბებულია)
async function waitFor(bucket, key, secs, limit) {
  const r = await one(`SELECT EXTRACT(EPOCH FROM (at + interval '${secs} seconds' - now())) AS wait FROM rate_events
    WHERE bucket = $1 AND key = $2 AND at > now() - interval '${secs} seconds' ORDER BY at DESC OFFSET $3 LIMIT 1`, [bucket, key, limit]);
  return Math.max(1, Math.ceil(+(r?.wait ?? secs)));
}

// ერთი ბრძანებით ბაზაში: ვწერთ ახალ ჩანაწერებს და იმავდროულად ვითვლით ყველა ფანჯარას
// (ადრე 4-6 ცალკე მოთხოვნა იყო თითო ქმედებაზე). ახალი ჩანაწერი იმავე ბრძანებაში ჯერ არ ჩანს, ამიტომ +1.
export async function limit(bucket, { req, userId = null, key = null }) {
  if (process.env.RATE_LIMIT === '0') return;
  const L = LIMITS[bucket];
  const keys = [];
  if (L.user && userId != null) keys.push([`u:${userId}`, L.user]);
  if (L.user && L.ipMul) keys.push([`ip:${clientIp(req)}`, L.user.map(([s, n]) => [s, n * L.ipMul])]);
  if (L.ip) keys.push([key ? `k:${key}` : `ip:${clientIp(req)}`, L.ip]);
  if (Math.random() < 0.02) q(`DELETE FROM rate_events WHERE at < now() - interval '2 days'`).catch(() => {});
  const cap = L.global?.();
  const cols = keys.flatMap(([, w], j) => w.map(([s], i) =>
    `(SELECT count(*) FROM rate_events WHERE bucket = $1 AND key = $${j + 3} AND at > now() - interval '${s} seconds') AS c${j}_${i}`));
  if (cap != null) cols.push(`(SELECT count(*) FROM rate_events WHERE bucket = $1 AND key LIKE 'u:%' AND at > now() - interval '1 day') AS g`);
  const row = await one(`WITH ins AS (INSERT INTO rate_events (bucket, key) SELECT $1, unnest($2::text[]) RETURNING id)
    SELECT (SELECT array_agg(id) FROM ins) AS ids, ${cols.join(', ')}`, [bucket, keys.map(([k]) => k), ...keys.map(([k]) => k)]);
  try {
    for (const [j, [k, w]] of keys.entries()) {
      for (const [i, [secs, n]] of w.entries()) {
        if (+row[`c${j}_${i}`] + 1 > n) throw new RateLimitError(await waitFor(bucket, k, secs, n));
      }
    }
    if (cap != null && +row.g + (userId != null ? 1 : 0) > cap) throw new RateLimitError(HOUR, 'daily_cap');
  } catch (err) {
    await q('DELETE FROM rate_events WHERE id = ANY($1)', [row.ids]).catch(() => {});
    throw err;
  }
}
