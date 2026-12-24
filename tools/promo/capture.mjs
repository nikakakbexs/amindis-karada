// ტელეფონის კადრისთვის: საიტის ნამდვილი გვერდი (public/) მობილურის ზომაში, გამოგონილი ამინდით და ნივთებით.
// არც ნამდვილი სერვერი, არც AI, არც ვინმეს მონაცემები. შედეგი: out/cap/ui-<n>.png (ნაბიჯ-ნაბიჯ, ვიდეოს კადრების სიხშირით).
import { serve } from './serve.mjs';
import { createRequire } from 'node:module';
import { mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const need = createRequire(import.meta.url);
let pw; try { pw = need('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
export const chromium = pw.chromium;

const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out/cap');
export const VIEW = { width: 390, height: 720 }; // ტელეფონის ეკრანი CSS პიქსელებში
const FPS = 30;

const T0 = new Date('2026-12-24T08:04:00+04:00').getTime();
const hour = i => ({ time: new Date(T0 + i * 3600e3 + 4 * 3600e3).toISOString().slice(0, 16), temp: Math.round(-7 + 3 * Math.sin(i / 24 * 6.28)), feels_like: -12, rain_chance: 70 + (i * 7) % 25, condition: i % 7 === 4 ? 'cloudy' : i < 9 ? 'heavy_snow' : 'snow', wind: 14 });
const WEATHER = { timezone: 'Asia/Tbilisi', current: { temp: -7, feels_like: -12, condition: 'heavy_snow', wind: 14, humidity: 88, showers: false, thunder: false, time: hour(0).time },
  sun: { rise: '2026-12-24T05:30', set: '2026-12-24T17:35' }, next24: { from: hour(0).time, to: hour(23).time, condition: 'heavy_snow', t_min: -9, t_max: -3, feels_min: -15, feels_max: -7, rain_chance: 92, wind_max: 22, rainy_hours: 20 }, hours: Array.from({ length: 24 }, (_, i) => hour(i)) };

// srv: საიტი ვიდეოს დამატებებით (ტანსაცმლის დასახატად), app: საიტი უცვლელად
export async function openApp(b, srv, app, { dpr, tz = 'Asia/Tbilisi' }) {
  const ctx = await b.newContext({ viewport: { width: VIEW.width, height: VIEW.height }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true, locale: 'ka-GE', timezoneId: tz, colorScheme: 'light', serviceWorkers: 'block' });
  const pg = await ctx.newPage();
  pg.on('pageerror', e => console.log('[error]', e.message));
  await pg.goto(srv.url + '/promo/blank.html');
  const items = await pg.evaluate(async () => { const L = await import('/promo/looks.js'); return (await L.wardrobe()).winter; });
  const json = (r, body) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
  await pg.route('**/api/**', r => {
    const u = new URL(r.request().url()).pathname;
    if (u === '/api/me') return json(r, { user: { id: 1, name: 'კაცუნა', email: '', figure: 'man', tutorial: false } });
    if (u === '/api/config') return json(r, { ai: true, provider: 'gemini', image_search: true, google: false, languages: ['ka'] });
    if (u === '/api/weather') return json(r, WEATHER);
    if (u === '/api/items') return json(r, { items });
    if (u === '/api/outfit') return new Promise(ok => setTimeout(ok, 20)).then(() => json(r, { by: 'ai', outfits: [{ item_ids: items.map(i => i.id), title: 'თოვლიანი დილა', reason: '' }], hints: {} }));
    return json(r, {});
  });
  await pg.addInitScript(() => {
    localStorage.setItem('coords', '{"lat":41.7151,"lon":44.8271}');
    Element.prototype.scrollIntoView = function () { const r = this.getBoundingClientRect(); window.goal = scrollY + r.top + r.height / 2 - innerHeight / 2; }; // რბილ სქროლს კადრებით ჩვენ ვმართავთ
  });
  await pg.clock.install({ time: T0 });
  await pg.goto(app.url + '/');
  return pg;
}

const ease = k => (k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k));
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
  const srv = await serve(), app = await serve(0, { patch: false }), b = await chromium.launch();
  const film = async (name, dpr, n, each) => { // each(i, pg): რა ხდება კადრამდე; აბრუნებს clip-ს
    const pg = await openApp(b, srv, app, { dpr });
    await pg.waitForSelector('#dress', { timeout: 8000 }); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
    const at = pg.clock; await at.pauseAt(await pg.evaluate(() => Date.now() + 50));
    for (let i = 0; i < 30; i++) await at.runFor(1000 / FPS);
    for (let i = 0; i < n; i++) { const clip = await each(i, pg); await at.runFor(1000 / FPS); await pg.screenshot({ path: path.join(OUT, `${name}-${String(i).padStart(2, '0')}.png`), clip }); }
    await pg.context().close();
  };
  const end = pg => pg.evaluate(() => document.scrollingElement.scrollHeight - innerHeight);
  await Promise.all([
    // a: ტელეფონი მთლიანად (702 პიქსელი სიგანე); ამინდის ბარათი, მერე ქვემოთ ჩამოსქროლვა ღილაკამდე
    film('a', 1.8, 36, async (i, pg) => { const y = await end(pg); await pg.evaluate(v => scrollTo(0, v), Math.round(y * ease((i - 19) / 11))); }),
    // b: ღილაკი ახლოდან (1080 პიქსელი სიგანე); მე-12 კადრზე თითი აჭერს, მერე გვერდი კაცუნასკენ ადის და პიქსელები იწყებს ცვენას
    film('b', 2.9, 38, async (i, pg) => {
      if (!i) await pg.evaluate(v => scrollTo(0, v), await end(pg));
      if (i === 12) await pg.evaluate(() => { window.from = scrollY; document.querySelector('#dress').click(); });
      if (i >= 17) await pg.evaluate(k => { if (window.goal != null) scrollTo(0, Math.round(from + (goal - from) * k)); }, ease((i - 16) / 8));
      return { x: 9, y: 0, width: 372.4, height: 720 };
    }),
  ]);
  await b.close(); srv.close(); app.close();
}
