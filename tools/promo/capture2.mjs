// მეორე ვიდეოს ტელეფონის კადრები: დღისით +25°, საღამოს +10°. საიტის ნამდვილი გვერდია, ამინდი, ნივთები და AI-ს პასუხი კი გამოგონილი.
// შედეგი: out2/cap/<a|b|r>-<n>.jpg, out2/cap/rects.json (სად დგას ელემენტები ეკრანზე) და out2/cap/done.
import { serve } from './serve.mjs';
import { chromium, openApp } from './capture.mjs';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out2/cap'), T0 = new Date('2026-04-24T13:04:00+04:00').getTime(), stamp = i => new Date(T0 + (i + 4) * 3600e3).toISOString().slice(0, 16);
const T = [25, 25, 25, 24, 23, 20, 17, 14, 12, 10, 10, 10, 10, 10, 10, 10, 10, 11, 12, 14, 17, 20, 22, 24], hours = T.map((temp, i) => ({ time: stamp(i), temp, feels_like: temp, rain_chance: 0, condition: i > 5 && i < 18 ? 'cloudy' : 'clear', wind: 8 }));
const weather = { timezone: 'Asia/Tbilisi', current: { temp: 25, feels_like: 25, condition: 'clear', wind: 8, humidity: 38, showers: false, thunder: false, time: stamp(0) }, sun: { rise: '2026-04-24T06:20', set: '2026-04-24T20:05' }, next24: { from: stamp(0), to: stamp(23), condition: 'clear', t_min: 10, t_max: 25, feels_min: 10, feels_max: 25, rain_chance: 0, wind_max: 12, rainy_hours: 0 }, hours };
const outfit = items => ({ outfits: [{ item_ids: items.slice(0, 4).map(i => i.id), title: 'მეგობრებთან', reason: 'დღისით თბილა, საღამოს კი +10°-მდე აცივდება, ამიტომ მოსაცმელიც წაიღე!' }], by: 'ai', hints: {} });

rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
const srv = await serve(), app = await serve(0, { patch: false }), b = await chromium.launch(), rects = {}, opts = { weather, t0: T0, list: 'forSite2', outfit };
const film = async (name, dpr, fps, n, each, clip, o = opts) => { const pg = await openApp(b, srv, app, dpr, o); for (let i = 0; i < n; i++) { await each(i, pg); await pg.clock.runFor(1000 / fps); await pg.screenshot({ path: path.join(OUT, `${name}-${String(i).padStart(3, '0')}.jpg`), type: 'jpeg', quality: 95, clip }); } await pg.context().close(); };
const rect = (pg, s, i = 0) => pg.evaluate(([s, i]) => { const r = document.querySelectorAll(s)[i].getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }, [s, i]);
await Promise.all([
  film('a', 2.6, 30, 60, async (i, pg) => { if (!i) Object.assign(rects, { now: await rect(pg, '.weather'), hour: await rect(pg, '.hour', 3), hours: await rect(pg, '.hours') }); }), // ამინდი საათობრივად
  film('b', 2.9, 60, 46, async (i, pg) => { // ღილაკი ახლოდან; მე-10 კადრზე თითი აჭერს
    if (!i) { await pg.evaluate(() => { Element.prototype.scrollIntoView = () => {}; scrollTo(0, document.scrollingElement.scrollHeight); }); await pg.waitForTimeout(150); }
    if (i === 10) await pg.evaluate(() => document.querySelector('#dress').click());
  }, { x: 9, y: 0, width: 372.4, height: 720 }, { ...opts, outfit: null }),
  (async () => { let card = -1, y0 = 0, y1 = 0; await film('r', 2.2, 30, 150, async (i, pg) => { // საიტი კაცუნას აცმევს, მერე გვერდი პასუხამდე ჩადის
    if (!i) { y0 = await pg.evaluate(() => { Element.prototype.scrollIntoView = () => {}; const y = document.querySelector('.scene').getBoundingClientRect().top + scrollY - 64; scrollTo(0, y); return y; }); await pg.evaluate(() => document.querySelector('#dress').click()); await pg.waitForTimeout(500); }
    if (card < 0 && await pg.evaluate(() => !!document.querySelector('.outfit'))) { card = i; y1 = await pg.evaluate(() => { const c = document.querySelector('.outfit').getBoundingClientRect(); return c.top + scrollY - 70; }); rects.card = i; }
    if (card >= 0) { const k = Math.min(1, Math.max(0, (i - card - 12) / 26)), e = k * k * (3 - 2 * k); await pg.evaluate(v => scrollTo(0, v), y0 + (y1 - y0) * e); if (k === 1 && !rects.reason) { rects.reason = await rect(pg, '.outfit > p:last-of-type'); rects.items = await pg.evaluate(() => [...document.querySelectorAll('.outfit [data-wash]')].map(e => { const r = (e.closest('.piece, li, .item, figure') || e.parentElement).getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); })); } }
  }); })(),
]);
await b.close(); srv.close(); app.close(); writeFileSync(path.join(OUT, 'rects.json'), JSON.stringify(rects)); writeFileSync(path.join(OUT, 'done'), '');
