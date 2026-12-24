// ტელეფონის კადრებისთვის: საიტის ნამდვილი გვერდი (public/) მობილურის ზომაში, გამოგონილი ამინდით და ნივთებით.
// არც ნამდვილი სერვერი, არც AI, არც ვინმეს მონაცემები. შედეგი: out/cap/<a|w|b>-<n>.jpg და out/cap/done. საიტი თუ შეიცვალა, out/cap წაშალეთ და თავიდან გადაიღეთ.
import { serve } from './serve.mjs';
import { scrolled, FULL } from './swipe.js';
import { createRequire } from 'node:module';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const need = createRequire(import.meta.url);
let pw; try { pw = need('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
export const chromium = pw.chromium;

const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out/cap');
export const VIEW = { width: 390, height: 720 }; // ტელეფონის ეკრანი CSS პიქსელებში

// მზიანი შუადღე: +27°
const T0 = new Date('2026-04-24T13:04:00+04:00').getTime(), stamp = i => new Date(T0 + (i + 4) * 3600e3).toISOString().slice(0, 16), warm = h => Math.round(20.4 + 7.4 * Math.cos((h - 15) / 24 * 2 * Math.PI));
const hour = i => ({ time: stamp(i), temp: warm(13 + i), feels_like: warm(13 + i), rain_chance: 0, condition: 'clear', wind: 8 });
const WEATHER = { timezone: 'Asia/Tbilisi', current: { temp: 27, feels_like: 27, condition: 'clear', wind: 8, humidity: 38, showers: false, thunder: false, time: stamp(0) },
  sun: { rise: '2026-04-24T06:20', set: '2026-04-24T20:05' }, next24: { from: stamp(0), to: stamp(23), condition: 'clear', t_min: 13, t_max: 28, feels_min: 13, feels_max: 28, rain_chance: 0, wind_max: 12, rainy_hours: 0 }, hours: Array.from({ length: 24 }, (_, i) => hour(i)) };

// srv: საიტი ვიდეოს დამატებებით (ტანსაცმლის დასახატად), app: საიტი უცვლელად
// o: სხვა ამინდი, დრო, ნივთები (looks.js-ის ფუნქცია) და /api/outfit-ის პასუხი (capture2.mjs)
export async function openApp(b, srv, app, dpr, { weather = WEATHER, t0 = T0, list = 'forSite', outfit = null } = {}) {
  const ctx = await b.newContext({ viewport: VIEW, deviceScaleFactor: dpr, isMobile: true, hasTouch: true, locale: 'ka-GE', timezoneId: 'Asia/Tbilisi', colorScheme: 'light', serviceWorkers: 'block' }), pg = await ctx.newPage();
  pg.on('pageerror', e => console.log('[error]', e.message));
  await pg.goto(srv.url + '/promo/blank.html');
  const items = await pg.evaluate(async f => (await import('/promo/looks.js'))[f](), list);
  const json = (r, body) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
  await pg.route('**/api/**', r => {
    const u = new URL(r.request().url()).pathname;
    if (u === '/api/me') return json(r, { user: { id: 1, name: 'კაცუნა', email: '', figure: 'man', tutorial: false } });
    if (u === '/api/config') return json(r, { ai: true, provider: 'gemini', image_search: true, google: false, languages: ['ka'] });
    if (u === '/api/weather') return json(r, weather);
    if (u === '/api/items') return json(r, { items });
    if (u === '/api/outfit') return outfit ? json(r, outfit(items)) : undefined; // პასუხი განზრახ არ მოდის: ღილაკი „ირჩევს“ მდგომარეობაში რჩება, სანამ კადრი შეიცვლება
    return json(r, {});
  });
  await pg.addInitScript(() => localStorage.setItem('coords', '{"lat":41.7151,"lon":44.8271}'));
  await pg.clock.install({ time: t0 }); await pg.goto(app.url + '/');
  await pg.waitForSelector('#dress', { timeout: 8000 }); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
  await pg.clock.pauseAt(await pg.evaluate(() => Date.now() + 50)); for (let i = 0; i < 30; i++) await pg.clock.runFor(33);
  return pg;
}
const tab = pg => pg.evaluate(() => [...document.querySelectorAll('nav *')].find(e => e.closest('nav') && /ჩემი გარდერობი/.test(e.textContent) && e.matches('button, a')).click());

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
  const srv = await serve(), app = await serve(0, { patch: false }), b = await chromium.launch();
  const film = async (name, dpr, fps, n, each, clip) => { // each(i, pg): რა ხდება i კადრამდე
    const pg = await openApp(b, srv, app, dpr);
    for (let i = 0; i < n; i++) { await each(i, pg); await pg.clock.runFor(1000 / fps); await pg.screenshot({ path: path.join(OUT, `${name}-${String(i).padStart(3, '0')}.jpg`), type: 'jpeg', quality: 95, clip }); }
    await pg.context().close();
  };
  await Promise.all([
    // a: ამინდის გვერდი; მე-60 კადრზე თითი „ჩემი გარდერობი“-ს აჭერს
    film('a', 1.8, 30, 68, async (i, pg) => { if (i === 60) await tab(pg); }),
    // w: გარდერობი, ორი გადასმით ტანსაცმლამდე (60 კადრი წამში, რომ გადასმა გლუვი იყოს)
    (async () => { let top = 0; await film('w', 1.8, 60, 136, async (i, pg) => {
      if (!i) { await tab(pg); await pg.waitForTimeout(400); await pg.clock.runFor(500); top = await pg.evaluate(() => document.querySelector('.item').getBoundingClientRect().top + scrollY) - 66; }
      await pg.evaluate(v => scrollTo(0, v), Math.round(top * Math.min(1, scrolled(i / 2) / FULL) * 2) / 2);
    }); })(),
    // b: ღილაკი ახლოდან (1080 პიქსელი სიგანე); მე-10 კადრზე თითი აჭერს
    film('b', 2.9, 60, 46, async (i, pg) => {
      if (!i) { await pg.evaluate(() => { Element.prototype.scrollIntoView = () => {}; scrollTo(0, document.scrollingElement.scrollHeight); }); await pg.waitForTimeout(150); }
      if (i === 10) await pg.evaluate(() => document.querySelector('#dress').click());
    }, { x: 9, y: 0, width: 372.4, height: 720 }),
  ]);
  await b.close(); srv.close(); app.close(); writeFileSync(path.join(OUT, 'done'), '');
}
