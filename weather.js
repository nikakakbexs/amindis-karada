// ამინდი MET Norway-დან (Norwegian Meteorological Institute, api.met.no): უფასო, კომერციულადაც,
// ლიცენზია CC BY 4.0 (საიტზე წყარო უნდა ეწეროს). მხოლოდ შემდეგი 24 საათი.
// მათი წესები: User-Agent-ში საიტის სახელი და მისამართი, კოორდინატები მაქს. 4 ციფრით,
// Expires-მდე ხელახლა არ ვითხოვთ, მერე If-Modified-Since-ით. ქეში ბაზაშია (weather_cache),
// რადგან Cloudflare-ზე ყოველი მოთხოვნა შეიძლება სხვა სერვერზე მოხვდეს.
import { q, one } from './db.js';

const API = 'https://api.met.no/weatherapi/locationforecast/2.0/complete';
const UA = 'gardari/1.0 https://gardari.gardari.workers.dev';
const MIN_CACHE = 60 * 60 * 1000; // მინიმუმ 1 საათი ერთ ადგილზე ერთი მოთხოვნა
const DEFAULT_TZ = 'Asia/Tbilisi';

// MET-ის ხატულის სახელი (symbol_code, მაგ. "lightrainshowers_day") -> ჩვენი მდგომარეობა
function toCondition(symbol) {
  const s = String(symbol || '').replace(/_(day|night|polartwilight)$/, '');
  if (s.includes('sleet')) return 'sleet';
  if (s.startsWith('heavysnow')) return 'heavy_snow';
  if (s.includes('snow')) return 'snow';
  if (s.includes('thunder')) return 'storm';
  if (s.startsWith('heavyrain')) return 'heavy_rain';
  if (s.startsWith('lightrain')) return 'drizzle';
  if (s.startsWith('rain')) return 'rain';
  return { clearsky: 'clear', fair: 'clear', partlycloudy: 'partly_cloudy', fog: 'fog' }[s] || 'cloudy';
}
// რაც უფრო მაღალია, მით უფრო მნიშვნელოვანია ჩაცმისთვის
const SEVERITY = ['clear', 'partly_cloudy', 'cloudy', 'fog', 'drizzle', 'rain', 'heavy_rain', 'sleet', 'snow', 'heavy_snow', 'storm'];

export function validTz(tz) {
  try { if (tz) { new Intl.DateTimeFormat('en', { timeZone: tz }); return tz; } } catch { /* არასწორი */ }
  return DEFAULT_TZ;
}

// tz: მომხმარებლის საათის სარტყელი (ბრაუზერიდან). MET დროს UTC-ში აბრუნებს, ჩვენ ადგილობრივს ვაჩვენებთ.
// allowed: მოთხოვნების ლიმიტის შემოწმება (promise); MET-თან მხოლოდ მის მერე მივდივართ, ქეშს კი პარალელურად ვკითხულობთ
export async function getForecast(lat, lon, tz, allowed) {
  lat = +lat.toFixed(2); lon = +lon.toFixed(2); // ~1 კმ: ახლოს მყოფები ერთ ქეშს იყენებენ
  return normalize(await fetchSeries(lat, lon, allowed), { lat, lon, tz: validTz(tz) });
}

// ბოლო პროგნოზები სერვერის მეხსიერებაში: იგივე ადგილზე ბაზასაც აღარ ვაწუხებთ
const memory = new Map();
function remember(key, series, expires) {
  if (memory.size >= 100) memory.delete(memory.keys().next().value);
  memory.set(key, { series, expires: new Date(expires) });
  return series;
}

async function fetchSeries(lat, lon, allowed) {
  const key = `${lat},${lon}`;
  const mem = memory.get(key);
  if (mem && mem.expires > new Date()) return mem.series;
  const row = await one('SELECT data, last_modified, expires FROM weather_cache WHERE key = $1', [key]);
  if (row && new Date(row.expires) > new Date()) return remember(key, JSON.parse(row.data), row.expires);
  await allowed;

  const headers = { 'User-Agent': UA, Accept: 'application/json' };
  if (row?.last_modified) headers['If-Modified-Since'] = row.last_modified;
  let res;
  try { res = await fetch(`${API}?lat=${lat}&lon=${lon}`, { headers, signal: AbortSignal.timeout(10000) }); }
  catch (err) { if (row) return JSON.parse(row.data); throw err; } // კავშირი ვერ დამყარდა: ძველი პროგნოზი სჯობს არაფერს
  const expires = new Date(Math.max(Date.parse(res.headers.get('expires')) || 0, Date.now() + MIN_CACHE));
  let series;
  if (res.status === 304 && row) {
    series = JSON.parse(row.data);
    await q('UPDATE weather_cache SET expires = $2 WHERE key = $1', [key, expires]);
  } else {
    if (!res.ok) { if (row) return JSON.parse(row.data); throw new Error(`weather ${res.status}`); }
    // ვინახავთ მხოლოდ საათობრივ ნაწილს (≈2 დღე), დანარჩენი არ გვჭირდება
    series = (await res.json()).properties.timeseries.filter(x => x.data.next_1_hours).slice(0, 48);
    await q(`INSERT INTO weather_cache (key, data, last_modified, expires) VALUES ($1, $2, $3, $4)
      ON CONFLICT (key) DO UPDATE SET data = $2, last_modified = $3, expires = $4`,
    [key, JSON.stringify(series), res.headers.get('last-modified'), expires]);
  }
  // ძველი ჩანაწერები (დღეზე მეტი ხნის) იშლება
  q('DELETE FROM weather_cache WHERE expires < $1', [Date.now() - 864e5]).catch(() => {});
  return remember(key, series, expires);
}

// ადგილობრივი დრო ტექსტად, მაგ. "2026-11-27T21:00"
function localTime(ms, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    .formatToParts(ms).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

// „როგორ იგრძნობა“ (Steadman-ის apparent temperature): ტემპერატურა, ტენიანობა, ქარი (მ/წ)
function feelsLike(t, rh, ws) {
  const e = rh / 100 * 6.105 * Math.exp(17.27 * t / (237.7 + t));
  return Math.round((t + 0.33 * e - 0.7 * ws - 4) * 10) / 10;
}

// წვიმის ალბათობა. MET ყველგან არ იძლევა: მაშინ ნალექის რაოდენობით ვაფასებთ.
function rainChance(next) {
  const p = next.details?.probability_of_precipitation;
  if (Number.isFinite(p)) return Math.round(p);
  const mm = next.details?.precipitation_amount ?? 0;
  return mm >= 0.5 ? 80 : mm >= 0.1 ? 60 : mm > 0 ? 30 : 0;
}

export function normalize(series, { lat, lon, tz }) {
  const now = Date.now();
  // მიმდინარე საათიდან 24 საათი
  const start = Math.max(0, series.findLastIndex(x => Date.parse(x.time) <= now));
  const hours = series.slice(start, start + 24).map(x => {
    const d = x.data.instant.details, n = x.data.next_1_hours;
    return {
      time: localTime(Date.parse(x.time), tz),
      temp: d.air_temperature,
      feels_like: feelsLike(d.air_temperature, d.relative_humidity, d.wind_speed),
      rain_chance: rainChance(n),
      condition: toCondition(n.summary?.symbol_code),
      showers: /showers/.test(n.summary?.symbol_code), // ხანმოკლე ნალექი: შუალედში მზე ანათებს
      thunder: /thunder/.test(n.summary?.symbol_code),
      wind: Math.round(d.wind_speed * 3.6), // მ/წ -> კმ/სთ
      humidity: d.relative_humidity,
    };
  });
  if (!hours.length) throw new Error('weather empty');
  const min = k => Math.min(...hours.map(x => x[k]));
  const max = k => Math.max(...hours.map(x => x[k]));
  // მთავარი მდგომარეობა: ყველაზე „მძიმე“, რომელიც მინიმუმ 2 საათი გრძელდება
  const counts = {};
  hours.forEach(x => { counts[x.condition] = (counts[x.condition] || 0) + 1; });
  const condition = SEVERITY.filter(c => (counts[c] || 0) >= 2).pop()
    || Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  const sun = sunTimes(lat, lon, now);
  const h0 = hours[0];
  return {
    timezone: tz,
    current: {
      temp: h0.temp, feels_like: h0.feels_like, condition: h0.condition, wind: h0.wind, humidity: h0.humidity, showers: h0.showers, thunder: h0.thunder,
      time: localTime(now, tz), // ადგილობრივი დრო (სცენის დღე/ღამისთვის)
    },
    // მზის ამოსვლა/ჩასვლა დღეს (ადგილობრივი დრო): სცენაში განთიადი, დაისი და ღამე
    sun: sun && { rise: localTime(sun.rise, tz), set: localTime(sun.set, tz) },
    next24: {
      from: h0.time, to: hours.at(-1).time, condition,
      t_min: min('temp'), t_max: max('temp'),
      feels_min: min('feels_like'), feels_max: max('feels_like'),
      rain_chance: max('rain_chance'), wind_max: max('wind'),
      rainy_hours: hours.filter(x => x.rain_chance >= 50).length,
    },
    hours: hours.map(({ humidity, showers, thunder, ...h }) => h),
  };
}

// მზის ამოსვლა და ჩასვლა (NOAA-ს ფორმულა, ~1 წუთის სიზუსტით), დამატებითი მოთხოვნის გარეშე.
// აბრუნებს UTC მილიწამებს; პოლარულ დღე/ღამეს: null
export function sunTimes(lat, lon, ms) {
  const rad = Math.PI / 180;
  const day = Math.floor((ms / 86400000) + lon / 360); // ადგილობრივი მზის დღე
  const n = day + 0.5 - lon / 360 - 10957.5; // დღეები J2000-დან, შუადღისას
  const M = (357.5291 + 0.98560028 * n) % 360;
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
  const L = (M + C + 180 + 102.9372) % 360;
  const noon = 2451545 + n + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
  const dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad));
  const cosH = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
  if (cosH < -1 || cosH > 1) return null;
  const H = Math.acos(cosH) / rad / 360;
  const toMs = jd => (jd - 2440587.5) * 86400000;
  return { rise: toMs(noon - H), set: toMs(noon + H) };
}
