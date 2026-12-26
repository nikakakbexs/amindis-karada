// მეორე და მესამე (--film=3) ვიდეოს ტელეფონის კადრები: დღისით თბილა, საღამოს +10°-ია. საიტის ნამდვილი გვერდია, ამინდი, ნივთები და AI-ს პასუხი კი გამოგონილი.
// შედეგი: out2/cap/<a|b|r>-<n>.jpg, out2/cap/rects.json (სად დგას ელემენტები ეკრანზე) და out2/cap/done; მესამისთვის out3/cap.
import { serve } from './serve.mjs';
import { chromium, openApp } from './capture.mjs';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const FILM = process.argv.includes('--film=3') ? 3 : 2, SET = { // hour: მერამდენე უჯრაა საათობრივ პროგნოზში 22:00 (უჯრა სამ საათში ერთხელაა)
  2: { at: '13:04', temps: [25, 25, 25, 24, 23, 20, 17, 14, 12, 10, 10, 10, 10, 10, 10, 10, 10, 11, 12, 14, 17, 20, 22, 24], hour: 3, list: 'forSite2', title: 'მეგობრებთან', reason: 'დღისით თბილა, საღამოს კი +10°-მდე აცივდება, ამიტომ მოსაცმელიც წაიღე!' },
  3: { at: '16:04', temps: [20, 19, 18, 16, 14, 12, 10, 10, 10, 10, 10, 10, 10, 10, 11, 12, 13, 15, 17, 18, 19, 20, 20, 20], hour: 2, list: 'forSite3', occasion: 'date', title: 'პაემნისთვის', reason: 'საღამოს +10°-მდე აცივდება. ქვეშ სვიტერი ჩაიცვი: მოსაცმელს თუ ათხოვებ, შენ არ შეგცივდება!' },
}[FILM];
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), `out${FILM}/cap`), T0 = new Date(`2026-04-24T${SET.at}:00+04:00`).getTime(), stamp = i => new Date(T0 + (i + 4) * 3600e3).toISOString().slice(0, 16);
const NIGHT = 20 - +SET.at.slice(0, 2), T = SET.temps, hours = T.map((temp, i) => ({ time: stamp(i), temp, feels_like: temp, rain_chance: 0, condition: i > NIGHT - 2 && i < NIGHT + 11 ? 'cloudy' : 'clear', wind: 8 }));
const weather = { timezone: 'Asia/Tbilisi', current: { temp: T[0], feels_like: T[0], condition: 'clear', wind: 8, humidity: 38, showers: false, thunder: false, time: stamp(0) }, sun: { rise: '2026-04-24T06:20', set: '2026-04-24T20:05' }, next24: { from: stamp(0), to: stamp(23), condition: 'clear', t_min: 10, t_max: T[0], feels_min: 10, feels_max: T[0], rain_chance: 0, wind_max: 12, rainy_hours: 0 }, hours };
const outfit = items => ({ outfits: [{ item_ids: items.slice(0, 4).map(i => i.id), title: SET.title, reason: SET.reason }], by: 'ai', hints: {} });

rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
const srv = await serve(), app = await serve(0, { patch: false }), b = await chromium.launch(), rects = {}, opts = { weather, t0: T0, list: SET.list, outfit };
const film = async (name, dpr, fps, n, each, clip, o = opts) => { const pg = await openApp(b, srv, app, dpr, o); for (let i = 0; i < n; i++) { await each(i, pg); await pg.clock.runFor(1000 / fps); await pg.screenshot({ path: path.join(OUT, `${name}-${String(i).padStart(3, '0')}.jpg`), type: 'jpeg', quality: 95, clip }); } await pg.context().close(); };
const choose = pg => SET.occasion && pg.evaluate(o => document.querySelector(`.chip[data-o="${o}"]`).click(), SET.occasion); // „სად მიდიხარ?“
const rect = (pg, s, i = 0) => pg.evaluate(([s, i]) => { const r = document.querySelectorAll(s)[i].getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }, [s, i]);
await Promise.all([
  SET.occasion && (async () => { let y = 0; await film('c', 2.6, 60, 110, async (i, pg) => { // პროგნოზიდან „სად მიდიხარ?“-მდე ჩადის; 68-ე კადრზე თითი „პაემანს“ აჭერს
    if (!i) y = await pg.evaluate(() => { Element.prototype.scrollIntoView = () => {}; return document.querySelector('.dress-panel').getBoundingClientRect().top + scrollY - 330; });
    const k = Math.min(1, Math.max(0, (i - 8) / 34)); await pg.evaluate(v => scrollTo(0, v), y * k * k * (3 - 2 * k)); if (i === 60) Object.assign(rects, { chip: await rect(pg, `.chip[data-o="${SET.occasion}"]`) }); if (i === 68) await choose(pg);
  }); })(),
  film('a', 2.6, 30, 60, async (i, pg) => { if (!i) Object.assign(rects, { now: await rect(pg, '.weather'), hour: await rect(pg, '.hour', SET.hour), hours: await rect(pg, '.hours') }); }), // ამინდი საათობრივად
  film('b', 2.9, 60, 46, async (i, pg) => { // ღილაკი ახლოდან; მე-10 კადრზე თითი აჭერს
    if (!i) { await choose(pg); await pg.evaluate(() => { Element.prototype.scrollIntoView = () => {}; scrollTo(0, document.scrollingElement.scrollHeight); }); await pg.waitForTimeout(150); }
    if (i === 10) await pg.evaluate(() => document.querySelector('#dress').click());
  }, { x: 9, y: 0, width: 372.4, height: 720 }, { ...opts, outfit: null }),
  (async () => { let card = -1, y0 = 0, y1 = 0; await film('r', 2.2, 30, 150, async (i, pg) => { // საიტი კაცუნას აცმევს, მერე გვერდი პასუხამდე ჩადის
    if (!i) { await choose(pg); y0 = await pg.evaluate(() => { Element.prototype.scrollIntoView = () => {}; const y = document.querySelector('.scene').getBoundingClientRect().top + scrollY - 64; scrollTo(0, y); return y; }); await pg.evaluate(() => document.querySelector('#dress').click()); await pg.waitForTimeout(500); }
    if (card < 0 && await pg.evaluate(() => !!document.querySelector('.outfit'))) { card = i; y1 = await pg.evaluate(() => { const c = document.querySelector('.outfit').getBoundingClientRect(); return c.top + scrollY - 70; }); rects.card = i; }
    if (card >= 0) { const k = Math.min(1, Math.max(0, (i - card - 12) / 26)), e = k * k * (3 - 2 * k); await pg.evaluate(v => scrollTo(0, v), y0 + (y1 - y0) * e); if (k === 1 && !rects.reason) { rects.reason = await rect(pg, '.outfit > p:last-of-type'); rects.items = await pg.evaluate(() => [...document.querySelectorAll('.outfit [data-wash]')].map(e => { const r = (e.closest('.piece, li, .item, figure') || e.parentElement).getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); })); } }
  }); })(),
]);
await b.close(); srv.close(); app.close(); writeFileSync(path.join(OUT, 'rects.json'), JSON.stringify(rects)); writeFileSync(path.join(OUT, 'done'), '');
