// გარდარის მესამე სარეკლამო ვიდეო: „დეითი“. 55 წამი, 1080x1920, 60 კადრი წამში; დროის ბადე: timeline3.js.
// ამბავი: კაცუნა გოგოს დეითზე პატიჟებს, თავისთვის ნორმალურად იცვამს, მაგრამ კინოდან გამოსულებს +10° ხვდებათ: მოსაცმელს გოგოს აძლევს და თვითონ იყინება.
// შემდეგ დეითამდე გარდარში „პაემანს“ ირჩევს, ის მოსაცმლის ქვეშ სვიტერსაც ურჩევს და ამჯერად ორივეს თბილა. ოთახი, ქუჩა და საერთო კადრები film2.js-დანაა.
import { face, Stage } from './rig.js';
import { belleFace, GLOSS } from './faces.js';
import { MAT } from '/body3d.js';
import { GRIP } from './bones.js';
import { P, play, add, blend, breathe, shiver, hop, walk, EASE } from './poses.js';
import { buildRoom } from './room.js';
import { sprite } from './closet.js';
import { PAL, caption, chip } from './card.js';
import { W, H, Cam, ramp, hash, mk, bloom, vignette, grade, flash, beam, motes, rays } from './cam.js';
import { shadow, star } from './fx.js';
import { ready, ss, soft, lerp, bump, memo, clothes, build, put, tap, ending, drawPhone, fingers, mark, phoneSet, pics } from './film.js';
import { garland, glow } from './street.js';
import { buildHall, popcorn, SEATS, REST } from './cinema.js';
import { finger } from './phone.js';
import { player } from './player.js';
import { rects, grown, ROOM, nightView, cells, ST, C, FY, wide, blink, he, POSE, cut, bubble, chamber, roomSky, sceneOf, wind, breaths, NRIM, NLIGHT, regret, askAgain, forecast, advice, wearIt } from './film2.js';
import { FPS, BEAT, LEN, START, SENT, READ, REPLY, TOUCH, DAY_END, GUST, COLD, OFFER, GIVE, FLY, ASKS, LIES, CARD, CHOOSE, LEND, GIVE2, ASKS2, SAID } from './timeline3.js';

export { W, H, LEN, ready };
ROOM.clock = 16.07;
const PINK = '#ffd3dc', ROSE = '#ff8fa6';

// ---------- გოგო ----------
const she = (look = 'wDate', extra) => memo('she' + look + JSON.stringify(extra), async () => { const m = await build('woman', (await clothes())[look], extra); m.ramps = m.ramps.slice(); m.ramps[MAT.HAIR] = GLOSS.map(c => ((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0); m.ramps[5] = m.ramps[MAT.SKIN]; return m; }); // 5: ძველი ბრეტელების ფერი
const belle = q => belleFace(q), man = q => face('man', q);
const CHAT = f => 'chatter' + (Math.floor(f / 1.5) & 1);

// ---------- გულები ----------
const HEART = ['.##.##.', '#hh####', '#h#####', '#######', '.#####.', '..###..', '...#...'];
function heart(g, x, y, s, c = '#f0455e') { if (s <= 0) return; const q = Math.max(1, Math.round(s)), X = Math.round(x - 3.5 * q), Y = Math.round(y - 3.5 * q); g.fillStyle = PAL.ink; HEART.forEach((r, j) => [...r].forEach((k, i) => k !== '.' && g.fillRect(X + i * q - 1, Y + j * q - 1, q + 2, q + 2))); HEART.forEach((r, j) => [...r].forEach((k, i) => { if (k === '.') return; g.fillStyle = k === 'h' ? '#ffd0d4' : c; g.fillRect(X + i * q, Y + j * q, q, q); })); }
// გულები მაღლა მიცურავს: x, y: საიდან; n: რამდენი; t: კადრი დაწყებიდან; gap: შუაში რამხელა ადგილი რჩება (რომ სახეს არ ფარავდეს)
const hearts = (g, x, y, t, { n = 6, w = 44, up = 1.5, life = 34, each = 4, gap = 0 } = {}) => { for (let i = 0; i < n; i++) { const q = t - i * each; if (q < 0 || q > life) continue; const e = q / life; heart(g, x + (gap ? (i & 1 ? 1 : -1) * (gap + hash(i, 3) * w / 2) : (hash(i, 3) - 0.5) * w) + Math.sin(q * 0.2 + i * 2) * 4, y - q * up - hash(i, 5) * 14, (q < 5 ? q / 5 : e > 0.8 ? (1 - e) * 5 : 1) * (i % 3 === 0 ? 2.4 : 1.2), i % 2 ? '#ff7f96' : '#f0455e'); } };
const heartIm = () => memo('heartIm', () => { const [c, g] = mk(14, 13); heart(g, 8.5, 6.5, 1); return c; });

// 1. ბიჭი წერს: „დეითზე წავიდეთ?“
async function text() {
  const S = await chamber(), L = roomSky(), m = await he('dateTee', { phone: true });
  return { step: L.step, draw(G, f, F) {
    const cam = new Cam(G, { z: 1.12 + 0.07 * soft(f, 0, 80), cx: 540, cy: 820 }), typing = f > 8 && f < SENT - 2, thumb = typing ? Math.abs(Math.sin(f * 1.1)) : 0, t = f - SENT; S.begin(cam, L, F, { look: 1, blink: f > 50 && f < 54 }); shadow(S.sh.clear(), C, FY, 32, 0.42); cam.put(S.sh.cv, wide);
    const pose = add(add(add(play([[0, POSE.text], [SENT + 6, add(POSE.text, { armL: { to: [0, -7, -2] }, armR: { to: [0, -7, -2] }, spine: { bend: -5 }, head: { nod: -9 } }), 9]], f), breathe(F)), hop(t - 1, 8, 6)), { armR: { to: [0, -1.5 * thumb, 0] }, armL: { to: [0, -1.5 * (typing ? Math.abs(Math.cos(f * 1.1)) : 0), 0] } }), wait = ss(f, SENT + 14, SENT + 20);
    put(cam, S.st, [{ model: m, pose: add(pose, shiver(f, 0.35 * wait)), x: C, y: FY, face: man(f < SENT - 2 ? { eyes: f > 20 && f < 27 ? 'up' : 'down', mouth: f > 20 && f < 27 ? 'flat' : 'smile', brows: f > 20 && f < 27 ? 'up' : 'normal' } : t < 14 ? { eyes: 'wide', mouth: 'o', brows: 'up' } : { eyes: t < 26 ? 'squeeze' : 'down', mouth: t < 26 ? 'wavy' : 'grin', brows: 'worry' }), rim: S.rim }]);
    S.end(cam, F, {}); bubble(G, { x: 640, y: 330, text: 'დეითზე წავიდეთ?', t, side: 1, c: '#ffd24a', size: 66 }); caption(G, [['გაბედა', 4], ['და', 9], '\n', ['მისწერა…', 13, PAL.sun]], { y: 250, size: 112, t: f, out: SENT - 1 }); cut(G, f + 5, 90);
  } };
}

// 2. გოგო თავის ოთახში კითხულობს და თანხმდება
async function answer() {
  const room = buildRoom(256, 384, { cx: 128, clock: ROOM.clock, sun: 1, her: true }), L = roomSky(), m = await she('wDate', { phone: true }), st = new Stage(ST, 384), [bg, g] = mk(256, 384), sh = cells(), fx = cells(), im = heartIm();
  return { step: L.step, draw(G, f, F) {
    const cam = new Cam(G, { z: 1.14 + 0.06 * soft(f, 0, 84), cx: 540, cy: 840 }); g.drawImage(L.back, room.win.x0 - 6, room.win.y0 - 20); g.drawImage(L.front, room.win.x0 - 6, room.win.y0 - 20); g.drawImage(room.cv, 0, 0); g.drawImage(room.front, 0, 0); const spots = garland(g, -6, 66, 262, 58, 20, F / FPS, 1); cam.put(bg, { x: -100, d: 0.72 }); for (const [x, y, a] of spots) { const p = cam.at(-100 + x * 5, y * 5, 0.72); glow(G, p[0], p[1], 80, 0.4 * a, '255,214,150'); } grade(G, '#ff9fb0', 0.2); beam(G, 'n', [[640, 380], [1010, 380], [740, 1900], [60, 1900]], '255,226,190', 0.32, F / FPS); shadow(sh.clear(), C, FY, 26, 0.36); cam.put(sh.cv, wide);
    const typing = f > REPLY - 18 && f < REPLY - 2, th = typing ? Math.abs(Math.sin(f * 1.1)) : 0, t = f - REPLY, shy = ss(f, READ + 8, READ + 16) * (1 - ss(f, REPLY - 20, REPLY - 13)), pose = add(add(add(play([[0, POSE.text], [REPLY + 3, add(POSE.text, { armL: { to: [-1, -9, -7] }, armR: { to: [-1, -9, -7] }, head: { nod: -12, tilt: 7 }, spine: { bend: -4 } }), 9]], f, 'woman'), breathe(F)), add(hop(f - READ - 8, 8, 6), hop(t - 1, 9, 6))), { head: { tilt: 8 * shy, turn: -6 * shy }, armR: { to: [0, -1.5 * th, 0] } });
    put(cam, st, [{ model: m, pose, x: C, y: FY, face: belle({ blush: f > READ + 8 ? 1 : 0, ...(f < READ + 6 ? { eyes: 'down', mouth: 'smile' } : f < READ + 14 ? { eyes: 'wide', mouth: 'o', brows: 'up' } : f < REPLY - 20 ? { eyes: 'happy', mouth: 'grin' } : f < REPLY ? { eyes: 'down', mouth: 'smile' } : { eyes: t < 20 ? 'happy' : blink(F), mouth: t < 20 ? 'laugh' : 'grin' }) }), rim: { d: [0.8, -0.45], c: [255, 236, 200], k: 0.5 } }]);
    const q = fx.clear(); if (t > 4) hearts(q, C, 214, t - 4, { n: 10, w: 40, gap: 34 }); cam.put(fx.cv, wide); motes(G, F / FPS, [260, 420, 960, 1800], 30, '255,226,220', 1); bloom(G, 0.36); vignette(G, 0.42);
    bubble(G, { x: 440, y: 340, text: 'დეითზე წავიდეთ?', t: f - READ, out: REPLY - READ - 1, side: -1, c: '#ffd24a', size: 66 }); bubble(G, { x: 620, y: 400, text: 'სიამოვნებით!', im, t, side: 1, c: PINK, size: 66 }); caption(G, [['დათანხმდა!', REPLY + 8, PAL.sun]], { y: 270, size: 122, t: f }); cut(G, f + 5, 90);
  } };
}

// 4. კინოში: ხელები პოპკორნში ერთმანეთს ეხება, დრო კი გარბის
async function movie() {
  const T = await memo('hall', () => buildHall()), st = new Stage(ST, 384), m = await he('dateZip', { sit: true }), w = await she('wDate', { sit: true }), pc = [1, 0.6, 0.2].map(popcorn), top = cells(), fx = cells(), COLORS = [[120, 170, 255], [255, 190, 120], [170, 130, 255], [130, 235, 220], [255, 140, 170]];
  const legs = s => { const q = { swing: 87, bend: 91, lift: s }; return { legL: q, legR: q }; }, dip = { to: [-41, 40, 27], pole: [-0.8, 0.8, -0.2], aim: { dir: [-0.5, 0.75, 0.3], palm: [0.4, 0.3, -0.7] }, k: 1, f: GRIP.hold }, bite = { ...POSE.bite }, EAT = [[6, 0], [17, 1], [TOUCH - 6, 2], [84, 0], [94, 1]];
  return { step() {}, draw(G, f, F) {
    const day = ramp(f, TOUCH + 18, DAY_END), cam = new Cam(G, { z: 1.03 + 0.1 * soft(f, 0, 60) + 0.05 * soft(f, 60, 118), cx: 540, cy: 1180 }), n = Math.floor(f / 11), k = ss(f, n * 11, n * 11 + 3), a = COLORS[(n + 4) % 5], b = COLORS[n % 5], c = a.map((v, i) => lerp(v, b[i], k) | 0), flick = 0.85 + 0.15 * Math.sin(f * 1.7) * Math.sin(f * 0.6); cam.put(T.cv, { ...wide, d: 0.8 });
    const X = v => wide.x + v * 5; for (const [x, y] of T.lamps.slice(0, 2)) { const p = cam.at(X(x), y * 5, 0.8); glow(G, p[0], p[1], 300, 0.4); } { const p = cam.at(X(T.eye[0]), T.eye[1] * 5, 0.8); rays(G, p[0], p[1], F / FPS * 0.4, 0.34 * flick, 1500, c.join()); glow(G, p[0], p[1], 260, 0.75 * flick, '220,232,255'); }
    const touch = ss(f, TOUCH, TOUCH + 4) * (1 - ss(f, TOUCH + 22, TOUCH + 28)), close = ss(f, TOUCH + 32, TOUCH + 44); const arm = (i, side) => { let d = 0, e = 0; for (const [at, who] of EAT) { if (who !== i && who !== 2) continue; const t = f - at; if (who === 2) d = Math.max(d, ss(t, 0, 6) * (1 - ss(t, 30, 37))); else { d = Math.max(d, ss(t, -4, 1) * (1 - ss(t, 4, 9))); e = Math.max(e, ss(t, 4, 10) * (1 - ss(t, 15, 21))); } } const who = i ? 'woman' : 'man', s = blend(POSE.sit, { ...POSE.sit, [side]: dip }, d, who); return blend(s, { ...s, [side]: bite }, e, who); }, chew = i => EAT.some(([at, who]) => who === i && f >= at + 13 && f < at + 27), bit = i => EAT.some(([at, who]) => who === i && f >= at + 9 && f < at + 13);
    const watch = { spine: { lean: 1.5 * Math.sin(F * 0.09) }, head: { nod: -3 } }, laugh = f > 22 && f < TOUCH - 4 ? 1 : 0, giggle = q => ({ spine: { bend: 1.6 * laugh * Math.sin(F * 0.62 + q) }, head: { nod: 3 * laugh * Math.sin(F * 0.62 + q) } }), look = d => ({ head: { turn: d * 30 * touch, nod: 5 * touch } });
    const pm = add(add(add({ ...arm(0, 'armR'), ...legs(4) }, watch), giggle(0)), { ...look(1), yaw: 8 + 6 * touch }), pw = add(add(add({ ...arm(1, 'armL'), ...legs(0) }, watch), giggle(1)), { ...look(-1), yaw: -8 - 6 * touch, spine: { lean: -7 * close }, head: { tilt: -13 * close } }), fc = (i, to) => bit(i) ? { eyes: 'shut', mouth: 'o' } : chew(i) ? { eyes: blink(F, 'open', i), mouth: Math.floor(f / 3) & 1 ? 'smile' : 'normal' } : touch > 0.4 ? { eyes: f < TOUCH + 9 ? 'wide' : f < TOUCH + 15 ? to : 'happy', mouth: f < TOUCH + 9 ? 'o' : 'grin', brows: f < TOUCH + 9 ? 'up' : 'normal' } : { eyes: laugh || close > 0.5 && i ? 'happy' : blink(F, 'open', i), mouth: laugh ? 'laugh' : 'smile' };
    const L0 = { rim: { d: [0, -1], c: [210, 200, 255], k: 0.4 }, light: [...c, 0.13 * flick] }, figs = [{ model: m, x: C - SEATS, y: 360, k: 0.9, pose: pm, face: man({ ...fc(0, 'right'), ...(fc(0).mouth === 'normal' ? { mouth: 'flat' } : {}) }), z: 0, ...L0 }, { model: w, x: C + SEATS, y: 360, k: 0.9, pose: pw, face: belle({ ...fc(1, 'left'), blush: f > TOUCH + 4 ? 1 : 0 }), z: -6, ...L0 }]; put(cam, st, figs);
    const g = top.clear(), left = f < TOUCH ? 0 : f < 84 ? 1 : 2; g.drawImage(T.front, 0, 0); g.drawImage(pc[left], C - 20, REST - 45); cam.put(top.cv, wide); const q = fx.clear(); if (f > TOUCH + 8) hearts(q, C, 236, f - TOUCH - 8, { n: 9, w: 22, up: 1.9 }); cam.put(fx.cv, wide);
    grade(G, `rgb(${c.join()})`, 0.2 * flick); motes(G, F / FPS, [60, 420, 1020, 1300], 34, '220,226,255', 1); bloom(G, 0.42); vignette(G, 0.5, '10,6,26');
    const min = 1140 + 180 * day, temp = Math.round(lerp(16, 10, EASE.io(day))), hh = `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(Math.floor(min % 60 / 5) * 5).padStart(2, '0')}`; chip(G, { x: 540, y: 226, kind: 'moon', temp: `+${temp}°`, time: hh, cell: 5.2, t: f - 2, pulse: bump(f, DAY_END - 4, DAY_END + 6) });
    caption(G, [['კინო,', 5, '#fff3d6'], ['პოპკორნი…', 11]], { y: 402, size: 108, t: f, out: TOUCH + 4 }); caption(G, [['დრო', TOUCH + 22], ['კი', TOUCH + 25], ['გაფრინდა!', TOUCH + 29, PAL.sun]], { y: 402, size: 108, t: f }); cut(G, f + 5, 124, -1);
  } };
}

// ---------- კინოს წინ, საღამოს ----------
// i: 0 კაცუნა (მარცხნივ), 1 გოგო (მარჯვნივ); ჯერ გოგო გამოდის
function comeOut(f, i) { const at = [17, 5][i], t = ramp(f, at, at + 30), e = EASE.soft(t) * 0.35 + t * 0.65, k = lerp(0.66, 1, e); return { t, k, x: lerp(-69, [-40, 40][i], EASE.io(t)), y: lerp(290, [FY, FY - 3][i], e), on: f >= at - 1, ph: (f - at) * 0.052, stop: ss(f, at + 23, at + 32), z: [0, -20][i] - 160 * (1 - t) }; }
const stride = (q, pose, i) => (q.stop < 1 ? blend(walk(q.ph, { yaw: (i ? 40 : 14) * (1 - q.stop), k: 0.8 }), pose, q.stop, i ? 'woman' : 'man') : pose);
// მოსაცმელი მისგან მასთან მიფრინავს. t: კადრი დაწყებიდან, a და b: საიდან და სად (უჯრებში, მხრების შუა)
const jacket = () => memo('jacket', async () => { const s = await sprite((await clothes()).dateZip[0], { hook: false }), [c, g] = mk(s.cv.width * 6, s.cv.height * 6); g.drawImage(s.cv, 0, 0, c.width, c.height); return c; });
function fly(cam, cv, t, a, b) { const G = cam.G; for (const [lag, al] of [[1.8, 0.18], [0.9, 0.32], [0, 1]]) { const k = (t - lag) / FLY; if (k <= 0 || k >= 1) continue; const e = EASE.io(k), x = wide.x + lerp(a[0], b[0], e) * 5, y = lerp(a[1], b[1], e) * 5 - Math.sin(k * Math.PI) * 190, z = 5 / 6 * (1 + 0.12 * Math.sin(k * Math.PI)); cam.set(1); G.imageSmoothingEnabled = true; G.globalAlpha = al; G.translate(x, y); G.rotate(Math.sin(k * Math.PI) * 0.5); G.scale(z, z); G.drawImage(cv, -cv.width / 2, -cv.height / 2); } cam.reset(); }
const ideaL = { ...P.idea, armL: P.idea.armR, armR: { to: [-31, 78, 8], pole: [-0.6, 0.2, -1] }, head: { nod: -3, tilt: -2 } }; // თითი გარეთა ხელით, რომ გოგოს სახეს არ ფარავდეს
const offer = { head: { turn: 26 }, spine: { twist: 8, lean: 3 }, armR: P.catch.armR }, snug = add(P.hug, { spine: { bend: -5 }, head: { nod: 2, tilt: -7 } });
const night = (G, cold = 0) => { grade(G, '#5a78d8', 0.14 + 0.12 * cold); bloom(G, 0.42); vignette(G, 0.48, '8,10,34'); };
const freezeFace = f => ({ eyes: f % 25 < 7 ? 'squeeze' : 'open', mouth: CHAT(f), brows: 'worry' });

// 5. გამოდიან: გოგოს სცივა და კაცუნა თავის მოსაცმელს აძლევს
async function exit() {
  const S = await sceneOf(1, true), zip = await he('dateZip'), tee = await he('dateTee'), w = await she(), wj = await she('wDateJ'), jk = await jacket(), D = GIVE + FLY;
  return { step: S.step, draw(G, f, F) {
    const gust = ss(f, GUST - 2, GUST + 6) * (1 - 0.5 * ss(f, 70, 100)), cold = ss(f, COLD - 6, COLD + 14) * (1 - ss(f, D, D + 12)), cam = new Cam(G, { z: 1.04 + 0.05 * soft(f, 0, 44) + 0.1 * soft(f, 44, 110), x: 26 * soft(f, 44, 60) * (1 - soft(f, OFFER - 6, OFFER + 8)), cx: 540, cy: 880 }); S.back(cam, F, { open: ss(f, 0, 7), breeze: gust });
    const Q = [0, 1].map(i => comeOut(f, i)), g0 = S.sh.clear(); Q.forEach(q => q.on && shadow(g0, C + q.x, q.y, 27 * q.k, 0.42)); wind(S.fx.clear(), f, gust); cam.put(S.fx.cv, wide); cam.put(S.sh.cv, wide); const hit = f >= D ? Math.exp(-(f - D) * 0.4) : 0;
    const mine = add(play([[0, P.rest], [COLD + 4, add(P.rest, { head: { turn: 24 }, spine: { twist: 6 } }), 8], [OFFER, add(ideaL, { head: { turn: 22 } }), 8], [GIVE - 8, offer, 7], [D + 4, add(P.hips, { head: { turn: 16 } }), 9]], f), breathe(F)), hers = add(add(add(play([[0, P.rest], [GUST + 2, add(P.shrug, { head: { turn: -6 } }), 7], [COLD, P.hug, 8], [GIVE - 4, add(P.dress, { head: { turn: -16 } }), 7], [D + 9, snug, 10]], f, 'woman'), shiver(f, 1.1 * ss(f, COLD, COLD + 5) * (1 - ss(f, GIVE - 4, GIVE)))), breathe(F)), { ...hop(f - D - 1, 8, 7), spine: { lean: -4 * hit } });
    const fm = f < GUST ? { eyes: blink(F), mouth: 'grin' } : f < COLD + 4 ? { eyes: 'wide', mouth: 'o', brows: 'up' } : f < OFFER ? { eyes: 'right', mouth: 'flat', brows: 'worry' } : f < D + 4 ? { eyes: 'right', mouth: 'grin', brows: 'up' } : { eyes: f % 40 < 18 ? 'happy' : 'right', mouth: 'grin' }, fw = f < GUST ? { eyes: blink(F, 'open', 1), mouth: 'grin' } : f < COLD ? { eyes: 'wide', mouth: 'o', brows: 'up' } : f < OFFER + 3 ? freezeFace(f + 9) : f < D ? { eyes: 'left', mouth: 'o', brows: 'up' } : { eyes: f < D + 22 ? 'happy' : 'left', mouth: f < D + 16 ? 'laugh' : 'grin', blush: 1 };
    const figs = [{ model: f >= GIVE ? tee : zip, pose: stride(Q[0], mine, 0), face: man(fm) }, { model: f >= D ? wj : w, pose: stride(Q[1], hers, 1), face: belle(fw), cold: 0.26 * cold }].map((q, i) => ({ ...q, x: C + Q[i].x, y: Q[i].y, k: Q[i].k, z: Q[i].z, on: Q[i].on, rim: NRIM, light: NLIGHT })).filter(q => q.on); if (figs.length) cam.put(S.st.draw(figs), wide);
    fly(cam, jk, f - GIVE, [C - 40, 226], [C + 40, 226]); const g = S.fx.clear(); if (cold > 0.4) breaths(g, f - COLD, Q, [1]); if (f >= D) { [[C + 66, 200], [C + 18, 190], [C + 74, 250], [C + 10, 262]].forEach(([x, y], i) => star(g, x, y, 9, (f - D - i * 1.5) / 15, i % 2 ? '#ffd84d' : '#fff6cf')); hearts(g, C + 40, 196, f - D - 5, { n: 9, w: 22, gap: 26 }); } cam.put(S.fx.cv, wide);
    night(G, cold); flash(G, 0.22 * hit, '#fff6d8'); chip(G, { x: 540, y: 226, kind: 'moon', temp: '+10°', time: '22:00', cell: 5.2, t: f - 12 }); const at = x => cam.at(wide.x + (C + x) * 5, 600)[0]; bubble(G, { x: at(40) - 60, y: 440, text: 'უი, მცივა!', t: f - COLD, out: OFFER - COLD - 1, side: 1, c: PINK, size: 66 }); bubble(G, { x: at(-40) + 210, y: 400, text: 'აი, ჩემი ჩაიცვი!', t: f - OFFER, out: D + 8 - OFFER, side: -1, c: '#ffd24a', size: 62 }); caption(G, [['ჯენტლმენი!', D + 11, PAL.sun]], { y: 402, size: 122, t: f }); cut(G, f, 200, -1);
  } };
}

// 6. „შენ არ გცივა?“ „მ-მე? ა-არა!“
async function brave() {
  const S = await sceneOf(1, true), m = await he('dateTee'), w = await she('wDateJ'), Q = [{ x: -36, y: FY, k: 1 }, { x: 36, y: FY - 3, k: 1 }];
  return { step: S.step, draw(G, f, F) {
    const gust = 0.5 + 0.5 * bump(f, 16, 52), cold = ss(f, 6, 34), cam = new Cam(G, { z: 1.34 + 0.1 * soft(f, 0, 84), y: -40, x: -30 * soft(f, 30, 60), cx: 540, cy: 1010 }); S.back(cam, F, { open: 1, breeze: gust }); const g0 = S.sh.clear(); Q.forEach(q => shadow(g0, C + q.x, q.y, 27, 0.42)); wind(S.fx.clear(), f, gust); cam.put(S.fx.cv, wide); cam.put(S.sh.cv, wide); // ფოთლები უკან მიფრინავს, სახეებს არ ეფარება
    const mine = add(add(play([[0, add(P.hug, { head: { nod: 3 } })], [LIES - 3, add(P.hips, { head: { turn: 14, nod: -6 }, spine: { bend: -3 } }), 8], [LIES + 27, P.hug, 8]], f), shiver(f, 0.8 + 0.5 * cold)), breathe(F)), hers = add(add(snug, breathe(F)), { head: { turn: -26 * ss(f, ASKS - 3, ASKS + 5), tilt: 5 * bump(f, ASKS + 4, ASKS + 30) } });
    const fm = f < LIES - 3 ? freezeFace(f) : f < LIES + 26 ? { eyes: Math.floor(f / 9) & 1 ? 'right' : 'open', mouth: Math.floor(f / 1.5) & 1 ? 'chatter0' : 'grin', brows: 'up' } : { eyes: 'squeeze', mouth: CHAT(f), brows: 'worry' }, fw = f < ASKS ? { eyes: 'happy', mouth: 'smile' } : f < ASKS + 26 ? { eyes: 'left', mouth: Math.floor(f / 4) & 1 ? 'o' : 'smile', brows: 'worry' } : { eyes: 'left', mouth: f > LIES + 20 ? 'pout' : 'smile', brows: f > LIES + 20 ? 'worry' : 'normal' };
    cam.put(S.st.draw([{ model: m, pose: mine, x: C - 36, y: FY, face: man(fm), cold: 0.14 + 0.22 * cold, rim: NRIM, light: NLIGHT }, { model: w, pose: hers, x: C + 36, y: FY - 3, z: -20, face: belle({ ...fw, blush: 1 }), rim: NRIM, light: NLIGHT }]), wide);
    const g = S.fx.clear(); breaths(g, f + 3, Q, [0]); cam.put(S.fx.cv, wide); night(G, 0.7 * cold); const at = x => cam.at(wide.x + (C + x) * 5, 600)[0];
    bubble(G, { x: Math.min(700, at(36) - 90), y: 330, text: 'შენ არ გცივა?', t: f - ASKS, out: LIES - ASKS - 1, side: 1, c: PINK, size: 68 }); bubble(G, { x: Math.max(420, at(-36) + 160), y: 330, text: 'მ-მე? ა-არა!', t: f - LIES, side: -1, c: '#ffd24a', size: 74 }); cut(G, f + 5, 90);
  } };
}
// 7. ახლოდან: ნეტა სვიტერიც ჩამეცვა
const sorry = async () => { const w = await she('wDateJ'); return regret({ look: 'dateTee', cinema: true, dream: (await clothes()).dateKnit[0], size: 118, words: [['ნეტა', 8], ['სვიტერიც', 12, PAL.sun], '\n', ['ჩამეცვა!', 17]], back: L => [{ model: w, pose: { ...snug, yaw: -16 }, x: C + 66, y: FY + 10, face: belle({ eyes: 'happy', mouth: 'smile', blush: 1 }), ...L }] }); };
const again = () => askAgain({ look: 'dateTee', when: 'დეითზე…' });
const hours = () => forecast({ now: '+20°,' });
const layers = () => advice({ item: 1, words: [['სვიტერიც', CARD, PAL.sun], ['ჩაიცვი!', CARD + 5]], then: [['მოსაცმელს', LEND, PAL.sun], ['თუ', LEND + 4], ['ათხოვებ,', LEND + 6], '\n', ['შენ', LEND + 14], ['არ', LEND + 16], ['შეგცივდება!', LEND + 18, '#8fd0ff']] });
// 10. „სად მიდიხარ?“ თითი „პაემანს“ აჭერს (საიტის ნამდვილი არჩევანი)
async function where() {
  const S = await phoneSet(), ui = await pics('c', 110), R = await rects(), q = 117 / 390, x = 31 + (R.chip[0] + R.chip[2] / 2) * q, y = 84 + (R.chip[1] + R.chip[3] / 2) * q;
  return { step() {}, draw(G, f, F) {
    const on = soft(f, 14, 32), cam = new Cam(G, { z: 1.34 + 0.12 * on, x: 26 - 6 * on, y: -60 * on, cx: 520, cy: 700 }); drawPhone(cam, S, ui[Math.min(109, Math.floor(f * 2))], { lift: 3 * Math.sin(F * 0.16) });
    const a = ramp(f, CHOOSE - 12, CHOOSE - 1), tp = bump(f, CHOOSE - 2, CHOOSE + 5), away = EASE.in(ramp(f, CHOOSE + 6, CHOOSE + 18)); mark(cam, grown(R.chip, 4), f - CHOOSE - 3); if (a > 0 && away < 1) cam.put(finger(S.w, S.h, { x: x + 4 + 50 * (1 - EASE.out(a)) + 60 * away, y: y + 4 + 120 * (1 - EASE.out(a)) - 3 * tp + 150 * away, k: 0.95, hot: 0.2, press: tp }), { n: 6 });
    fingers(cam, S); bloom(G, 0.18); vignette(G, 0.4); caption(G, [['სად', 7], ['მიდიხარ?', 11]], { y: 300, size: 120, t: f, out: CHOOSE - 1 }); caption(G, [['პაემანზე!', CHOOSE + 2, PAL.sun]], { y: 300, size: 134, t: f });
  } };
}
const pick = () => wearIt({ bare: 'dateTee', full: 'dateZip', temp: '+20°', time: '16:00', words: [['ასე', 17], ['წავალ!', 22, PAL.sun]] });
const dressed = () => wearIt({ bare: 'dateKnit', full: 'dateFull', temp: '+20°', time: '16:00' });

// 14. მეორე დეითი: ისევ აძლევს მოსაცმელს, თვითონ კი სვიტერშია და თბილა
async function evening() {
  const S = await sceneOf(1, true), full = await he('dateFull'), knit = await he('dateKnit'), w = await she(), wj = await she('wDateJ'), jk = await jacket(), G2 = GIVE2, D = GIVE2 + FLY;
  return { step: S.step, draw(G, f, F) {
    const gust = ss(f, GUST - 2, GUST + 6) * (1 - 0.6 * ss(f, 76, 100)), cold = ss(f, COLD - 6, COLD + 8) * (1 - ss(f, D, D + 10)), end = ss(f, SAID + 18, SAID + 30), cam = new Cam(G, { z: 1.04 + 0.05 * soft(f, 0, 44) + 0.16 * soft(f, 60, 200), cx: 540, cy: 880 }); S.back(cam, F, { open: ss(f, 0, 7), breeze: gust });
    const Q = [0, 1].map(i => comeOut(f, i)); Q[1].x -= 7 * end; Q[0].x += 3 * end; const g0 = S.sh.clear(); Q.forEach(q => q.on && shadow(g0, C + q.x, q.y, 27 * q.k, 0.42)); wind(S.fx.clear(), f, gust); cam.put(S.fx.cv, wide); cam.put(S.sh.cv, wide); const hit = f >= D ? Math.exp(-(f - D) * 0.4) : 0, T = SAID;
    const mine = add(add(play([[0, P.rest], [COLD, add(P.rest, { head: { turn: 24 }, spine: { twist: 6 } }), 7], [G2 - 7, offer, 7], [D + 3, P.hips, 9], [ASKS2 + 4, add(P.hips, { head: { turn: 24 }, spine: { twist: 6 } }), 9], [T, add(ideaL, { head: { turn: 10 } }), 9]], f), breathe(F)), { ...hop(f - T - 2, 9, 6), head: { tilt: 7 * end } }), hers = add(add(add(play([[0, P.rest], [GUST + 2, add(P.shrug, { head: { turn: -6 } }), 7], [COLD - 1, P.hug, 7], [G2 - 3, add(P.dress, { head: { turn: -16 } }), 7], [D + 9, snug, 10]], f, 'woman'), shiver(f, 1.1 * ss(f, COLD - 1, COLD + 4) * (1 - ss(f, G2 - 4, G2)))), breathe(F)), { ...hop(f - D - 1, 8, 7), spine: { lean: -4 * hit - 6 * end }, head: { turn: -24 * ss(f, ASKS2 - 3, ASKS2 + 5) * (1 - 0.6 * end), tilt: -8 * end } });
    const fm = f < GUST ? { eyes: blink(F), mouth: 'grin' } : f < D + 4 ? { eyes: 'right', mouth: f > G2 - 8 ? 'grin' : 'smile', brows: 'up' } : f < ASKS2 ? { eyes: 'happy', mouth: 'grin' } : f < T ? { eyes: 'right', mouth: 'smile', brows: 'up' } : { eyes: f > T + 8 && f < T + 17 ? 'wink' : end > 0.3 ? 'happy' : 'open', mouth: 'grin' }, fw = f < GUST ? { eyes: blink(F, 'open', 1), mouth: 'grin' } : f < COLD ? { eyes: 'wide', mouth: 'o', brows: 'up' } : f < G2 ? freezeFace(f + 9) : f < D ? { eyes: 'left', mouth: 'o', brows: 'up' } : f < ASKS2 ? { eyes: 'happy', mouth: 'laugh' } : f < T ? { eyes: 'left', mouth: f < ASKS2 + 18 && Math.floor(f / 4) & 1 ? 'o' : 'smile', brows: 'worry' } : f < T + 16 ? { eyes: 'wide', mouth: 'o', brows: 'up' } : { eyes: 'happy', mouth: end > 0.5 ? 'grin' : 'laugh' };
    const figs = [{ model: f >= G2 ? knit : full, pose: stride(Q[0], mine, 0), face: man(fm) }, { model: f >= D ? wj : w, pose: stride(Q[1], hers, 1), face: belle({ ...fw, blush: f >= D ? 1 : 0 }), cold: 0.26 * cold }].map((q, i) => ({ ...q, x: C + Q[i].x, y: Q[i].y, k: Q[i].k, z: Q[i].z, on: Q[i].on, rim: NRIM, light: [54, 74, 150, 0.1] })).filter(q => q.on); if (figs.length) cam.put(S.st.draw(figs), wide);
    fly(cam, jk, f - G2, [C - 40, 226], [C + 40, 226]); const g = S.fx.clear(); if (cold > 0.4) breaths(g, f - COLD, Q, [1]); if (f >= D) [[C + 66, 200], [C + 18, 190], [C + 74, 250], [C + 10, 262]].forEach(([x, y], i) => star(g, x, y, 9, (f - D - i * 1.5) / 15, i % 2 ? '#ffd84d' : '#fff6cf')); if (f > T + 14) hearts(g, C, 176, f - T - 14, { n: 8, w: 8, up: 1.9 }); if (f > T + 14) hearts(g, C, 200, f - T - 16, { n: 12, w: 26, each: 3, gap: 70 }); cam.put(S.fx.cv, wide);
    night(G); grade(G, '#ffb04d', 0.1 * ss(f, D, D + 16)); flash(G, 0.22 * hit, '#fff6d8'); chip(G, { x: 540, y: 226, kind: 'moon', temp: '+10°', time: '22:00', cell: 5.2, t: f - 12 }); const at = x => cam.at(wide.x + (C + x) * 5, 600)[0];
    caption(G, [['ახლა', D + 1], ['ორივეს', D + 4], ['გვთბილა!', D + 8, PAL.sun]], { y: 402, size: 100, t: f, out: ASKS2 + 3 }); bubble(G, { x: at(40) - 130, y: 420, text: 'შენ არ გცივა?', t: f - ASKS2 - 4, out: T - ASKS2 - 5, side: 1, c: PINK, size: 66 }); caption(G, [['გარდარმა', T + 2, PAL.sun], ['მირჩია!', T + 8]], { y: 402, size: 112, t: f }); cut(G, f, 200);
  } };
}

// 15. ლოგო: ის სვიტერშია, გოგო მის მოსაცმელშია
async function finale() {
  const m = await he('dateKnit'), w = await she('wDateJ'), scene = nightView([{ model: m, x: -38, y: 0, r: 28, pose: P.waveL, arms: { armL: -1 }, face: man }, { model: w, who: 'woman', x: 38, y: -2, r: 25, pose: P.waveR, arms: { armR: 1 }, face: q => belle({ ...q, blush: 1 }) }], true);
  return ending({ scene, guests: [m, w, 'woman', q => belle({ ...q, blush: 1 })] });
}

export const SHOTS = Object.entries({ text, her: answer, pick, movie, exit, brave, regret: sorry, ask: again, forecast: hours, where, tap, advice: layers, ready: dressed, evening, end: finale }).map(([name, shot]) => [START[name] * BEAT, shot]);
export const frame = player(SHOTS);
