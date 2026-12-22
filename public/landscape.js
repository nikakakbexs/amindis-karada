// ამინდის პეიზაჟი კაცუნას უკან (პიქსელ-არტი): კავკასიონი, ტბა ნამდვილი არეკვლით, ხეები, მდელო.
// ცოცხლობს და იცვლება ამინდის (მზე, ღრუბლები, ჟინჟღილი, წვიმა, კოკისპირული, ჭექა, თოვლჭყაპი, თოვლი, ქარბუქი, ნისლი),
// ყინვის, სიცხის, ქარის, დღე-ღამის და სეზონის მიხედვით. აქ მოძრაობაა; უძრავი ნახატი landscape-art.js-შია.
// ერთი პიქსელი = P ეკრანის პიქსელი, ~20 კადრი წამში, ეკრანს გარეთ ან დამალულ ჩანართში ჩერდება.
// ორი ტილოა: უკანა (პეიზაჟი) და წინა, კაცუნას წინ (ახლო წვეთები, ფანტელები, ნისლი, ორთქლი პირიდან).
import { build, css, clamp, rng } from './landscape-art.js';

const P = 2;
const FPS = 20;

// kind: clear | partly | cloudy | fog | drizzle | rain | heavy | storm | sleet | snow | blizzard
// showers: ხანმოკლე წვიმა (დღისით მზე და ცისარტყელა); thunder: ელვა თოვლშიც; heavySnow: ხშირი თოვა
export function mountLandscape(stage, opts) {
  const layer = cls => { const c = document.createElement('canvas'); c.className = cls; c.setAttribute('aria-hidden', 'true'); return c; };
  const cv = layer('landscape'), fv = layer('landscape front');
  stage.prepend(cv); stage.append(fv);
  const back = cv.getContext('2d'), front = fv.getContext('2d');
  const o = { kind: 'partly', phase: 'day', season: 'summer', wind: 10, temp: 15, now: Date.now(), ...opts };
  const wf = clamp((o.wind ?? 0) / 40, 0, 1.4), night = o.phase === 'night';
  const rainy = { drizzle: 70, rain: 170, heavy: 330, storm: 270, sleet: 80 }[o.kind] || 0;
  const flaky = { snow: o.heavySnow ? 420 : 260, blizzard: 440, sleet: 75 }[o.kind] || 0;
  const bolts = o.kind === 'storm' || !!o.thunder;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, sc = null, ps = null, visible = true, last = 0, clock = 0;
  let ctx = back;
  const px = (x, y, w = 1, h = 1) => ctx.fillRect(Math.round(x), Math.round(y), w, h);

  function setup() {
    const r = stage.getBoundingClientRect();
    const w = Math.max(60, Math.round(r.width / P)), h = Math.max(90, Math.round(r.height / P));
    if (w === W && h === H) return;
    W = cv.width = fv.width = w; H = cv.height = fv.height = h;
    sc = build(W, H, o);
    const R = rng(99), area = W * H / 50000, many = (n, f) => Array.from({ length: Math.round(n) }, (_, i) => f(i));
    const calm = ['clear', 'partly', 'cloudy'].includes(o.kind), warm = o.temp >= 13;
    ps = { R, splashes: [], ripples: [], breath: [], bolt: null, flash: 0, nextBolt: 1.5 + R() * 3, shoot: null, nextShoot: 3 + R() * 5, nextBreath: .5,
      drops: many(rainy * area, i => newDrop({ front: i % 7 === 0 }, true)),
      flakes: many(flaky * area, i => newFlake({ z: i % 9 === 0 ? 2 : i % 3 === 0 ? 1 : 0 }, true)),
      leaves: many(sc.snowing ? 0 : wf >= .5 ? 16 : o.season === 'autumn' ? 8 : o.season === 'spring' && calm ? 9 : 0, () => newLeaf({}, true)),
      gusts: many(wf >= .6 && !sc.snowing ? 4 : 0, i => ({ t: -i * .9, x: 0, y: 0 })),
      birds: calm && !night && wf < 1 ? many(5, i => ({ ph: i * 1.3, dx: -Math.abs(i - 2) * 6, dy: (i - 2) * 3.4 })) : [],
      flock: { x: W * .15, y: H * .2 },
      flies: calm && !night && warm && wf < .7 && sc.flowers.length ? many(5, i => ({ x: R() * W, y: H * (.62 + R() * .32), ph: R() * 6, c: css(sc.S(['#ffffff', '#f7d54a', '#f08a3c', '#8fb4ff', '#f7a8c4'][i])) })) : [],
      fireflies: night && calm && o.temp >= 12 ? many(22, () => ({ x: R() * W, y: H * (.52 + R() * .45), ph: R() * 6 })) : [],
      // ყინვის ნაპერწკლები ჰაერში; გაზაფხულ-ზაფხულში მსუბუქი მტვერი მზეზე
      glitter: many(sc.frost ? 75 * area : 0, () => ({ x: R() * W, y: H * (.12 + R() * .86), ph: R() * 6, v: 1 + R() * 2 })),
      sparkle: many(sc.cover === 1 || sc.frost ? 40 * area : 0, () => ({ x: R() * W, y: sc.yh + 6 + R() * (H - sc.yh), ph: R() * 6 })),
      seeds: many(calm && !night && warm && !sc.frost && wf < .8 ? 14 * area : 0, () => ({ x: R() * W, y: H * (.3 + R() * .6), ph: R() * 6 })) };
  }
  function newDrop(d, any) {
    const R = ps?.R || Math.random, big = o.kind === 'heavy' || o.kind === 'storm', far = d.front ? 1 : R();
    d.x = R() * (W * 1.5) - W * .4; d.y = any ? R() * H : -R() * 30;
    d.v = (o.kind === 'drizzle' ? 95 : 190) * (.7 + far * .5) * (d.front ? 1.35 : 1); d.len = Math.round((o.kind === 'drizzle' ? 2.5 : big ? 8 : 5.5) * (.6 + far * .6) * (d.front ? 1.6 : 1));
    d.a = d.front ? .5 : .28 + far * .34; d.stop = d.front ? H + 20 : sc.yh + 3 + far ** 1.4 * (H - sc.yh); return d;
  }
  function newFlake(f, any) {
    const R = ps?.R || Math.random; f.x = R() * W; f.y = any ? R() * H : -3; f.ph = R() * 6; f.v = [9, 16, 27][f.z] * (.8 + R() * .4) * (o.kind === 'sleet' ? 2.6 : 1) * (o.temp > 0 ? 1.2 : 1);
    f.stop = f.z ? H + 4 : H * (.5 + R() * .52); return f;
  }
  function newLeaf(l, any) {
    const R = ps?.R || Math.random; l.tree = wf < .5; l.x = l.tree ? W * R() * .36 : any ? R() * W : -5 - R() * 40; l.y = l.tree ? (any ? R() * H * .9 : H * (.08 + R() * .22)) : H * (.2 + R() * .65);
    l.v = l.tree ? 5 + R() * 6 : 34 + wf * 45 + R() * 20; l.ph = R() * 6; l.c = css(sc.S(sc.season.leaves[Math.floor(R() * sc.season.leaves.length)])); l.s = R() > .5 ? 2 : 1; return l;
  }

  // ---------- კადრი ----------
  function draw(time, dt) {
    ctx = back; drawSky(time, dt);
    ctx.drawImage(sc.back, 0, 0);
    if (sc.rainbow) { ctx.globalAlpha = .8 + Math.sin(time * .5) * .2; ctx.drawImage(sc.rainbow, 0, 0); ctx.globalAlpha = 1; }
    drawLake(time, dt);
    if (sc.m.heat) shimmer(time);
    cloudShadows(time);
    for (const f of sc.fogs) if (!f.front && f.y < H * .4) band(f, time);
    drawPlants(time);
    for (const f of sc.fogs) if (!f.front && f.y >= H * .4) band(f, time);
    drawLife(time, dt);
    drawRain(time, dt); drawSnow(time, dt, false);
    if (ps.flash > 0) flash(dt);
    ctx = front; ctx.clearRect(0, 0, W, H);
    for (const f of sc.fogs) if (f.front) band(f, time);
    frontRain(dt); drawSnow(time, dt, true); drawBreath(time, dt);
  }

  function drawSky(time, dt) {
    const { sun } = sc, R = ps.R;
    ctx.drawImage(sc.sky, 0, 0);
    for (const s of sc.stars) {
      const a = .4 + .6 * Math.sin(time * 1.5 + s.ph) ** 2;
      ctx.fillStyle = css(s.c, a); px(s.x, s.y);
      if (s.big) { ctx.fillStyle = css(s.c, a * .4); px(s.x - 1, s.y, 3, 1); px(s.x, s.y - 1, 1, 3); }
    }
    if (sc.stars.length) {
      ps.nextShoot -= dt;
      if (ps.nextShoot <= 0 && !ps.shoot) ps.shoot = { x: W * (.1 + R() * .5), y: H * (.03 + R() * .12), t: 0 };
      if (ps.shoot) {
        const s = ps.shoot; s.t += dt;
        for (let i = 0; i < 16; i++) { ctx.fillStyle = css([255, 255, 240], (1 - i / 16) * (1 - s.t / .8)); px(s.x + s.t * 110 - i, s.y + s.t * 40 - i * .37); }
        if (s.t > .8) { ps.shoot = null; ps.nextShoot = 6 + R() * 9; }
      }
    }
    if (sc.sunVisible && !sc.m.sunny) night ? moon(sun) : drawSun(time, sun);
    else if (sc.sunPale) disc(sun.x, sun.y, sun.r, [255, 255, 250], .5);
    for (const d of sc.decks) { const w = W * 2, x = Math.round((time * d.v * (1 + wf * 5)) % w); ctx.drawImage(d.cv, x - w, d.y); ctx.drawImage(d.cv, x, d.y); }
    for (const c of sc.clouds) {
      c.x += c.v * (1 + wf * 6) * dt; if (c.x > W + 4) c.x = -c.spr.w - 4;
      ctx.drawImage(c.spr.cv, Math.round(c.x), c.y);
    }
    if (bolts) {
      ps.nextBolt -= dt;
      if (ps.nextBolt <= 0) { ps.bolt = boltPath(R); ps.flash = .5; ps.nextBolt = 4 + R() * 6; }
      if (ps.bolt) {
        const a = Math.min(1, ps.flash * 3), g = ctx.createRadialGradient(ps.bolt.x, H * .16, 2, ps.bolt.x, H * .16, H * .4);
        g.addColorStop(0, `rgba(205,200,255,${.75 * a})`); g.addColorStop(1, 'rgba(150,150,230,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, sc.yh);
        ctx.fillStyle = `rgba(170,170,255,${a * .5})`; for (const [x, y, w] of ps.bolt.pts) px(x - 1, y, w + 2, 1);
        ctx.fillStyle = `rgba(255,255,245,${a})`; for (const [x, y, w] of ps.bolt.pts) px(x, y, w, 1);
      }
    }
    if (ps.birds.length) {
      const f = ps.flock; f.x += 7 * dt * (1 + wf); if (f.x > W + 50) { f.x = -30; f.y = H * (.1 + R() * .16); }
      ctx.fillStyle = css(o.phase === 'day' ? [52, 62, 84] : [58, 36, 66]);
      for (const b of ps.birds) { const x = f.x + b.dx, y = f.y + b.dy + Math.sin(time + b.ph) * 1.5, w = Math.round(Math.sin(time * 7 + b.ph) * 1.6); px(x, y, 2, 1); px(x - 1, y - (w > 0 ? 1 : 0)); px(x + 2, y - (w > 0 ? 1 : 0)); px(x - 3, y - w, 2, 1); px(x + 3, y - w, 2, 1); }
    }
  }
  function drawSun(time, s) {
    const low = sc.m.warm, col = low ? [255, 176, 96] : [255, 226, 130], core = low ? [255, 226, 160] : [255, 250, 220], pulse = 1 + Math.sin(time * 1.2) * .05;
    // სხივები
    if (!low) for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + time * .035, l = s.r * (sc.m.heat ? 9 : 6.5) * (1 + Math.sin(time * .8 + i * 2) * .15), w = .1;
      ctx.fillStyle = css([255, 250, 215], sc.m.heat ? .13 : .09); ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + Math.cos(a - w) * l, s.y + Math.sin(a - w) * l); ctx.lineTo(s.x + Math.cos(a + w) * l, s.y + Math.sin(a + w) * l); ctx.fill();
    }
    for (const [k, a] of [[2.6, .1], [1.9, .16], [1.4, .28]]) disc(s.x, s.y, s.r * k * pulse, col, a);
    disc(s.x, s.y, s.r, col, 1); disc(s.x, s.y, s.r * .8, core, 1);
  }
  // მთვარე ნამდვილი ფაზით
  function moon(s) {
    const age = ((o.now / 864e5 - 10962.76) / 29.530588 % 1 + 1) % 1, k = Math.cos(age * 2 * Math.PI), sgn = age < .5 ? 1 : -1, full = (1 - k) / 2;
    for (const [q, a] of [[3.4, .05], [2.3, .07], [1.5, .1]]) disc(s.x, s.y, s.r * q, [214, 224, 255], a * (.4 + full));
    for (let y = -s.r; y <= s.r; y++) { const hw = Math.sqrt(s.r * s.r - y * y); for (let x = -Math.floor(hw); x <= hw; x++) {
      const on = sgn * x > k * hw - .5, spot = ((x * 3 + y * 5) % 11 + 11) % 11 < 2 && (x * x + y * y) < s.r * s.r * .6;
      ctx.fillStyle = on ? spot ? '#d9d0b0' : x + y < -s.r * .5 ? '#fffbe6' : '#f4edcc' : 'rgba(70,84,130,.55)'; px(s.x + x, s.y + y); } }
  }
  function boltPath(R) {
    const pts = [], x0 = W * (R() < .5 ? .2 + R() * .14 : .66 + R() * .2);
    const go = (x, y, end, w, dir) => { while (y < end) { pts.push([x, y, w]); y++; if (R() < .6) x += (R() < .5 + dir ? 1 : -1) * (R() < .3 ? 2 : 1); if (w > 1 && R() < .09) go(x, y, Math.min(end, y + H * (.05 + R() * .1)), 1, R() < .5 ? .35 : -.35); } };
    go(x0, H * .02, sc.yh - H * .02, 2, 0); return { x: x0, pts };
  }
  function flash(dt) {
    ps.flash -= dt; const f = ps.flash, a = f > .4 ? .3 : f > .2 && f < .3 ? .16 : 0;
    if (a) { ctx.fillStyle = `rgba(214,216,255,${a})`; ctx.fillRect(0, 0, W, H); }
    if (f <= 0) ps.bolt = null;
  }

  function drawLake(time) {
    const amp = sc.frozen ? 0 : .7 + wf * 1.8 + (rainy ? .6 : 0);
    for (const [y, j, x, w] of sc.waterRows) {
      const off = Math.round(Math.sin(time * 1.6 + j * .9) * amp * (.4 + j / sc.lake.ry * .5)), sx = clamp(x + off, 0, W - 1), sw = Math.min(w, W - sx);
      ctx.drawImage(sc.water, sx, j, sw, 1, x, y, sw, 1); if (sw < w) ctx.drawImage(sc.water, W - (w - sw), j, w - sw, 1, x + sw, y, w - sw, 1);
      if (sc.frozen) continue;
      // ტალღის ათინათი, დაისზე და მთვარიან ღამეს კი შუქის ბილიკი
      const n = Math.max(1, w / 34);
      for (let i = 0; i < n; i++) { const q = Math.sin(j * 12.9 + i * 78.2) * 43758.5, u = q - Math.floor(q); const a = Math.sin(time * (1 + u) + u * 40); if (a > .55) { ctx.fillStyle = night ? 'rgba(170,190,240,.25)' : 'rgba(255,255,255,.34)'; px(x + u * w, y, 2 + (u * 7 | 0), 1); } }
      if (sc.sunVisible && (sc.m.warm || night)) for (let i = 0; i < 4; i++) { const a = Math.sin(time * 3 + j * 2.3 + i * 1.9); if (a > -.2) { ctx.fillStyle = night ? 'rgba(244,238,208,.75)' : 'rgba(255,232,170,.85)'; const xx = sc.sun.x + Math.sin(i * 5.1 + j * 1.7 + time) * (2 + j * .55); if (xx > x && xx < x + w - 3) px(xx, y, 2, 1); } }
    }
    if (rainy && !sc.frozen && ps.R() < .75) { const [y, , x, w] = sc.waterRows[Math.floor(ps.R() * sc.waterRows.length)]; ps.ripples.push({ x: x + ps.R() * w, y, t: 0, s: 5 }); }
  }
  // სიცხეში ჰორიზონტთან ჰაერი „დნება“
  function shimmer(time) {
    for (let y = sc.yh - 16; y < sc.yh + 14; y++) { const k = 1 - Math.abs(y - sc.yh) / 17, off = Math.round(Math.sin(time * 5 + y * .8) * 1.5 * k); if (off) ctx.drawImage(cv, 0, y, W, 1, off, y, W, 1); }
  }
  function cloudShadows(time) {
    if (o.kind !== 'partly' || night) return;
    ctx.fillStyle = 'rgba(20,50,60,.13)';
    for (let i = 0; i < 2; i++) { const w = W * (.5 + i * .3), x = (time * (3 + wf * 14) + i * W * .9) % (W + w * 2) - w, y = sc.yh + H * (.09 + i * .2), h = H * (.022 + i * .035); for (let j = -h; j < h; j++) { const q = Math.sqrt(1 - (j / h) ** 2) * w * .5 + Math.sin(j * 1.3) * 4; px(x - q, y + j, Math.round(q * 2), 1); } }
  }
  function band(f, time) { const w = W * 2, x = Math.round(((time * f.v * (1 + wf)) % w + w) % w); ctx.drawImage(f.cv, x - w, f.y); ctx.drawImage(f.cv, x, f.y); }

  function drawPlants(time) {
    for (const t of sc.trees) {
      const a = t.amp * (.8 + wf * 2.2), sp = 1.1 + wf * 1.6, lean = wf * t.amp * 2.2, { cv: im, w, h } = t.spr, s = Math.sin(time * sp + t.ph) * a + lean, s2 = Math.sin(time * sp * 1.9 + t.ph) * a * .35;
      // რიგები, რომლებიც ერთნაირად იხრება, ერთ ნაჭრად იხატება
      let from = 0, cur = null; const at = y => { const f = 1 - y / h; return Math.round((s + s2 * Math.sin(y * .12)) * f * Math.sqrt(f)); };
      for (let y = 0; y <= h; y++) { const q = y < h ? at(y) : NaN; if (cur === null) cur = q; else if (q !== cur) { ctx.drawImage(im, 0, from, w, y - from, t.x + cur, t.y + from, w, y - from); from = y; cur = q; } }
      if (t.berries) { ctx.fillStyle = css(sc.S('#d8322f')); for (const [x, y] of t.berries) px(t.x + x, t.y + y, t.berryR, t.berryR); }
    }
    const sp = 1.6 + wf * 3, amp = .7 + wf * 1.5, lean = wf * 2.6;
    const bend = (g, h) => (Math.sin(time * sp + g.ph * .3 + g.x * .06) * amp + lean) * Math.min(4, .3 + h * .11);
    ctx.fillStyle = sc.reedC;
    for (const r of sc.reeds) { const b = bend(r, r.h); for (let i = 0; i < r.h; i++) px(r.x + b * (i / r.h) ** 2, r.y - i); if (r.tail) { ctx.fillStyle = sc.reedD; px(r.x + b, r.y - r.h - 2, 1, 4); ctx.fillStyle = sc.reedC; } }
    for (const g of sc.blades) {
      const b = bend(g, g.h), m = Math.round(g.h * .45), q = Math.round(g.h * .28), n = g.h - m - q;
      ctx.fillStyle = g.c; px(g.x, g.y - m, g.w, m); px(g.x + b * .4, g.y - m - q, g.w, q);
      ctx.fillStyle = g.t; const n1 = Math.ceil(n / 2); px(g.x + b * .7, g.y - m - q - n1, 1, n1); px(g.x + b, g.y - g.h, 1, n - n1);
    }
    for (const f of sc.flowers) {
      const b = bend(f, f.h), m = f.h >> 1; ctx.fillStyle = sc.stem; px(f.x, f.y - m, 1, m); px(f.x + b * .5, f.y - f.h, 1, f.h - m);
      if (f.leaf) { px(f.x + 1, f.y - m * .7, 2, 1); px(f.x - 2, f.y - m * .4, 2, 1); }
      ctx.drawImage(f.spr.cv, Math.round(f.x + b * .8) - f.spr.c, f.y - f.h - f.spr.c);
    }
  }

  function drawLife(time, dt) {
    for (const f of ps.flies) {
      f.ph += dt; const x = f.x + Math.sin(f.ph * .7) * W * .12, y = f.y + Math.sin(f.ph * 1.9) * 7, open = Math.sin(time * 16 + f.ph) > -.2;
      ctx.fillStyle = f.c; if (open) { px(x - 2, y - 1, 2, 2); px(x + 1, y - 1, 2, 2); px(x - 1, y + 1); px(x + 1, y + 1); } else { px(x - 1, y - 2, 1, 3); px(x + 1, y - 2, 1, 3); }
      ctx.fillStyle = 'rgba(40,30,30,.85)'; px(x, y - 1, 1, 3);
    }
    for (const f of ps.fireflies) {
      const a = Math.max(0, Math.sin(time * 1.3 + f.ph * 3)), x = f.x + Math.sin(time * .4 + f.ph) * 10, y = f.y + Math.cos(time * .5 + f.ph) * 5;
      disc(Math.round(x), Math.round(y), 3, [205, 255, 110], a * .16); ctx.fillStyle = `rgba(220,255,130,${a * .5})`; px(x - 1, y, 3, 1); px(x, y - 1, 1, 3); ctx.fillStyle = `rgba(250,255,200,${a})`; px(x, y);
    }
    for (const s of ps.seeds) { s.x += (2 + wf * 14) * dt; s.y += Math.sin(time * .6 + s.ph) * .06; if (s.x > W) s.x = 0; ctx.fillStyle = `rgba(255,250,220,${.25 + .4 * Math.sin(time * 1.4 + s.ph) ** 2})`; px(s.x, s.y); }
    for (const g of ps.glitter) { g.y += g.v * dt * 2; g.x += Math.sin(time * .7 + g.ph) * .1 + wf * 8 * dt; if (g.y > H) g.y = H * .1; if (g.x > W) g.x = 0; star(g, Math.sin(time * 2.6 + g.ph * 5), time); }
    for (const g of ps.sparkle) star(g, Math.sin(time * 1.7 + g.ph * 7) - .25, time);
    for (const l of ps.leaves) {
      l.ph += dt * (l.tree ? 2.4 : 7);
      if (l.tree) { l.y += l.v * dt; l.x += (Math.sin(l.ph) * 9 + 3 + wf * 20) * dt; if (l.y > H * .97) newLeaf(l); } else { l.x += l.v * dt; l.y += Math.sin(l.ph) * 1.1; if (l.x > W + 5) newLeaf(l); }
      ctx.fillStyle = l.c; Math.sin(l.ph) > 0 ? px(l.x, l.y, l.s + 1, l.s) : px(l.x, l.y, l.s, l.s + (l.s > 1 ? 1 : 0));
    }
    // ქარის ხვეულები
    for (const g of ps.gusts) {
      g.t += dt; if (g.t < 0) continue; if (!g.x || g.t > 1.9) { g.t = 0; g.x = W * (ps.R() * .7 - .1) || 1; g.y = H * (.16 + ps.R() * .6); }
      const head = g.t / 1.5, L = W * .42; for (let i = 0; i < 46; i++) { const u = i / 46; if (u > head || u < head - .55) continue; const c = u > .72 ? (u - .72) / .28 * 5.4 : 0, r = H * .02; ctx.fillStyle = `rgba(255,255,255,${.6 * (1 - (head - u) / .55)})`; px(g.x + Math.min(u, .72) * L + (c ? Math.sin(c) * r * (1 - c * .09) : 0), g.y + Math.sin(u * 5) * 2 - (c ? (1 - Math.cos(c)) * r * (1 - c * .09) : 0), 2, 1); }
    }
  }
  function star(g, a) { if (a <= .35) return; ctx.fillStyle = `rgba(255,255,255,${a})`; px(g.x, g.y); if (a > .86) { ctx.fillStyle = `rgba(255,255,255,${a * .55})`; px(g.x - 1, g.y, 3, 1); px(g.x, g.y - 1, 1, 3); } }

  const slant = wf * .55;
  function rainColor(a) { return night ? `rgba(160,182,225,${a * .8})` : `rgba(226,238,250,${a})`; }
  function drawRain(time, dt) {
    if (!rainy) return;
    for (const d of ps.drops) {
      if (d.front) continue; d.y += d.v * dt; d.x += d.v * dt * slant;
      ctx.fillStyle = rainColor(d.a); streak(d);
      if (d.y >= d.stop) { if (ps.splashes.length < 90 && d.x > 0 && d.x < W) ps.splashes.push({ x: Math.round(d.x), y: Math.round(d.stop), t: 0, k: (d.stop - sc.yh) / (H - sc.yh) }); newDrop(d); }
    }
    ctx.fillStyle = rainColor(.75);
    for (const s of ps.splashes) { s.t += dt; const r = 1 + s.t * 14 * (.4 + s.k), up = Math.sin(Math.min(1, s.t / .2) * Math.PI) * (1 + s.k * 2.5); px(s.x - r, s.y - up); px(s.x + r, s.y - up); if (s.k > .4) px(s.x, s.y - up * 1.5); }
    ps.splashes = ps.splashes.filter(s => s.t < .2);
    if (!sc.frozen) for (const p of sc.puddles) if (ps.R() < dt * (o.kind === 'drizzle' ? 3 : 8)) ps.ripples.push({ x: p.x + (ps.R() - .5) * p.w * 1.3, y: p.y + (ps.R() - .5) * p.h * .8, t: 0, s: p.w * .7 });
    for (const r of ps.ripples) { r.t += dt; const q = 1 + r.t * r.s * 1.6; ctx.fillStyle = `rgba(240,248,255,${.6 * (1 - r.t / .55)})`; for (let a = 0; a < 12; a++) px(r.x + Math.cos(a / 6 * Math.PI) * q, r.y + Math.sin(a / 6 * Math.PI) * q * .28); }
    ps.ripples = ps.ripples.filter(r => r.t < .55);
  }
  function streak(d) { if (slant < .12) px(d.x, d.y - d.len, 1, d.len); else for (let i = 0; i < d.len; i++) px(d.x - i * slant, d.y - i); }
  function frontRain(dt) { if (rainy) for (const d of ps.drops) if (d.front) { d.y += d.v * dt; d.x += d.v * dt * slant; ctx.fillStyle = rainColor(d.a); streak(d); if (d.y >= d.stop) newDrop(d); } }
  function drawSnow(time, dt, isFront) {
    const drift = o.kind === 'blizzard' ? 150 : wf * 42;
    for (const f of ps.flakes) {
      if ((f.z === 2) !== isFront) continue;
      f.y += f.v * dt; f.x += (Math.sin(time * 1.1 + f.ph) * (5 + f.z * 3) + drift * (.6 + f.z * .35)) * dt;
      if (f.y > f.stop) newFlake(f); if (f.x > W + 3) f.x -= W + 6;
      ctx.fillStyle = night ? 'rgba(206,218,245,.9)' : `rgba(255,255,255,${[.78, .95, .96][f.z]})`;
      if (o.kind === 'blizzard' && f.z) { px(f.x - 3, f.y - 1, 3, 1); px(f.x, f.y, 2, 1); }
      else if (f.z === 2) { px(f.x - 1, f.y, 3, 1); px(f.x, f.y - 1, 1, 3); if (f.ph > 3) { px(f.x - 1, f.y - 1, 3, 3); } }
      else if (f.z) px(f.x, f.y, 2, 2); else px(f.x, f.y);
    }
  }
  // სიცივეში პირიდან ორთქლი ამოდის (სახე სცენის ცენტრშია, ~0.18H-ზე)
  function drawBreath(time, dt) {
    if (o.temp > 3 || still) return;
    ps.nextBreath -= dt; if (ps.nextBreath <= 0) { ps.nextBreath = 3.4; for (let i = 0; i < 9; i++) ps.breath.push({ x: W * .5 + 1, y: H * .183, vx: 5 + ps.R() * 9 + wf * 16, vy: -1 - ps.R() * 4, t: -i * .05 }); }
    for (const b of ps.breath) { b.t += dt; if (b.t < 0) continue; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= .97; disc(Math.round(b.x), Math.round(b.y), 1 + b.t * 2.6, [240, 246, 255], .26 * (1 - b.t / 1.5)); }
    ps.breath = ps.breath.filter(b => b.t < 1.5);
  }
  function disc(cx, cy, r, c, a) {
    ctx.fillStyle = css(c, a);
    for (let y = -Math.floor(r); y <= r; y++) { const hw = Math.floor(Math.sqrt(Math.max(0, r * r - y * y))); ctx.fillRect(cx - hw, cy + y, hw * 2 + 1, 1); }
  }

  function loop(ts) {
    if (!cv.isConnected) { ro.disconnect(); io.disconnect(); return; }
    if (!still) requestAnimationFrame(loop);
    if (!visible || document.hidden) return;
    if (ts - last < 1000 / FPS - 2) return;
    const dt = last ? Math.min(.1, (ts - last) / 1000) : 1 / FPS; last = ts; clock += dt;
    draw(clock, dt);
  }
  const ro = new ResizeObserver(() => { setup(); if (still) draw(0, 0); });
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; });
  setup(); ro.observe(stage); io.observe(stage);
  draw(0, 0);
  requestAnimationFrame(loop);
  return cv;
}

// დღე-ღამე მზის ამოსვლა/ჩასვლის მიხედვით: dawn | day | dusk | night
export function dayPhase(f) {
  const now = f?.current?.time || f?.hours?.[0]?.time;
  const mins = s => s ? +s.slice(11, 13) * 60 + +s.slice(14, 16) : NaN;
  const n = mins(now);
  if (!Number.isFinite(n)) return 'day';
  let rise = mins(f.sun?.rise), set = mins(f.sun?.set);
  if (!Number.isFinite(rise)) rise = 6 * 60 + 30;
  if (!Number.isFinite(set)) set = 19 * 60;
  if (n < rise - 35 || n > set + 40) return 'night';
  if (n < rise + 45) return 'dawn';
  if (n > set - 50) return 'dusk';
  return 'day';
}
// სეზონი თვის მიხედვით (სამხრეთ ნახევარსფეროში პირიქით)
export function seasonOf(f, lat = 42) {
  const s = f?.current?.time || f?.hours?.[0]?.time;
  let mo = s ? +s.slice(5, 7) : new Date().getMonth() + 1;
  if (lat < 0) mo = (mo + 5) % 12 + 1;
  return mo >= 3 && mo <= 5 ? 'spring' : mo >= 6 && mo <= 8 ? 'summer' : mo >= 9 && mo <= 11 ? 'autumn' : 'winter';
}
