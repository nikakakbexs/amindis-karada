// გარდარის სარეკლამო ვიდეო: 42 წამი, 1080x1920, 60 კადრი წამში. დრო ითვლება 30-იან კადრებში (F), ნახევარი კადრიც არსებობს. დროის ბადე: timeline.js.
// ამბავი: დილით ცივა, კაცუნა თბილად იცვამს; შუადღეს მზე გამოდის, სცხელა და ნანობს; გარდარი ერთი დაჭერით აცმევს ამინდის მიხედვით.
// თითო კადრი (shot) უჯრებში იხატება, კამერა (cam.js) კი ეკრანზე დიდებს; წარწერები გლუვი შრიფტითაა.
import { mountLandscape } from '/landscape.js';
import { makeModel, face, Stage } from './rig.js';
import { B } from './bones.js';
import { P, play, add, blend, breathe, pant, shiver, hop, run, walk, EASE } from './poses.js';
import { wardrobe } from './looks.js';
import { buildRoom, drawCat } from './room.js';
import { Closet, doors, sprite } from './closet.js';
import { finger, phoneBody, SCREEN } from './phone.js';
import { touch, scrolled, FULL } from './swipe.js';
import { PAL, loadFonts, loadLogo, caption, chip, button, icon as sign, logoZoom, spring } from './card.js';
import { W, H, Cam, clamp, ramp, hash, mk, bloom, vignette, grade, flash, beam, motes, rays } from './cam.js';
import { FPS, BEAT, LEN, START, DRESS, SUN_AT, ICON_AT, OPEN_AT, TICKS, TAP_AT, HIT_AT, LOGO_AT, CTA_AT } from './timeline.js';
import { shadow, cast, star, puff, steam, drop, whirl, DUST } from './fx.js';

export { W, H, LEN };
export const SITE = ''; // საიტის მისამართი: დომენის ყიდვის მერე ჩაიწერება (მაგ. 'gardari.ge') და ბოლო კადრის ღილაკზე გამოჩნდება

const ss = (f, a, b) => EASE.io(ramp(f, a, b)), soft = (f, a, b) => EASE.soft(ramp(f, a, b)), lerp = (a, b, k) => a + (b - a) * k, bump = (f, a, b) => Math.sin(ramp(f, a, b) * Math.PI);
const once = new Map(), memo = (k, f) => { if (!once.has(k)) once.set(k, f()); return once.get(k); };
const clothes = () => memo('clothes', wardrobe);
const WARM = { hat: true, scarf: true }; // თბილი ლუქი: ქუდი და შარფიც
// მოდელები რიგრიგობით იწყობა: საიტის კოდი ერთდროულად ერთ ფიგურას ამუშავებს
let line = Promise.resolve();
const build = (...a) => (line = line.then(() => makeModel(...a))), model = (who, look, extra) => memo(`${who}-${look}-${JSON.stringify(extra)}`, async () => build(who, look ? (await clothes())[look] : [], extra));
// ბოლო n კადრში ერთხელ დახამხამება
const BLINKS = [31, 95, 232, 318, 396, 556, 806, 838, 880, 940, 1010, 1096, 1160], blink = (F, eyes = 'open') => (eyes === 'open' && BLINKS.some(b => F >= b && F < b + 4) ? (BLINKS.some(b => F >= b + 1 && F < b + 3) ? 'shut' : 'half') : eyes);

// პეიზაჟი საიტიდან (გაზაფხული, ერთი და იგივე ადგილი); დრო კადრებით მიდის, ამიტომ ყოველთვის ერთნაირი გამოდის
const SUN = { x: 209, y: 43 };
function world(o, warm = 80) {
  const L = mountLandscape(document.createElement('div'), { film: true, noBreath: true, W: 283, H: 503, now: Date.UTC(2026, 3, 24), phase: 'day', season: 'spring', wind: 8, ...o, sunAt: o.W ? null : SUN });
  let t = 2; const step = (dt = 1 / 60) => { t += dt; L.draw(t, Math.min(dt, 0.1)); }; for (let i = 0; i < warm; i++) step();
  return { back: L.back, front: L.front, step, sc: L.sc };
}
const FOG = { kind: 'fog', temp: 6 }, NOON = { kind: 'clear', temp: 33, wind: 5 };
const OUT = { ox: -33 * 5, y: 366, sun: [(SUN.x - 33) * 5, SUN.y * 5] }; // პეიზაჟი კადრზე ცოტა განიერია; y: სად დგას; sun: მზე ეკრანზე
const CX = 108, FY = 356;

// ფიგურა ეკრანზე: ახტომა და გადაადგილება პიქსელებში ითვლება, ამიტომ გლუვია. px: გადაწევა ეკრანის პიქსელებში
function put(cam, st, figs, { n = 5, px = 0, py = 0, d = 1, a = 1 } = {}) {
  const lift = figs.length === 1 ? figs[0].pose.y || 0 : 0; if (lift) figs = [{ ...figs[0], pose: { ...figs[0].pose, y: 0 } }];
  cam.put(st.draw(figs), { n, x: W / 2 - st.w * n / 2 + px, y: py + lift * n, d, a });
}
const layer = () => { const [cv, g] = mk(216, 384); return { cv, g, clear() { g.clearRect(0, 0, 216, 384); return g; } }; };
// ოფლი: წვეთები სახიდან და სხეულიდან ხტება. at: საიდან (უჯრებში), k: რამდენი
function sweat(g, at, f, k = 1, s = 1) { for (let i = 0; i < Math.round(9 * k); i++) { const T = 17 + hash(i, 1) * 9, t = (f + hash(i, 2) * T) % T, n = Math.floor((f + hash(i, 2) * T) / T), dir = (i + n) % 2 ? 1 : -1, x = at[0] + dir * (13 + hash(i, n, 2) * 5 + t * (0.55 + hash(i, n, 3) * 0.75)) * s, y = at[1] + (-16 + hash(i, n, 4) * 14 - t * 1.25 + 0.085 * t * t) * s; if (f > 0) drop(g, x, y, hash(i, n, 5) > (s > 1 ? 0.3 : 0.5) ? 1 : 0); } }

// ---------- 1. გარდერობის შიგნიდან: კარი იღება, ნამძინარევი კაცუნა ტანსაცმელს აქეთ-იქით წევს ----------
async function closeUp() {
  const w = 145, h = 250, n = 8, room = buildRoom(w, h, { k: 0.86, cx: 58, footY: 318 }), L = world({ ...FOG, W: 84, H: 150 }), man = await model('man'), st = new Stage(w, h), [bg, g] = mk(w, h), [dc, dg] = mk(135, 240), it = await clothes();
  const cl = await Closet.make({ d: 1.5, rail: 60, hang: [{ it: it.rain[0], x: 60, near: 215, z: 9.5, phi: 56, side: -1, d: 1.35, dark: 0.3 }, { it: it.autumn[0], x: 1024, near: 895, z: 9.5, phi: 56, side: 1, d: 1.35, dark: 0.3 }, { it: it.winter[0], x: -34, near: 118, z: 12, phi: 46, side: -1, d: 1.7, blur: 4 }, { it: it.summer[0], x: 1118, near: 985, z: 12, phi: 42, side: 1, d: 1.7, blur: 4 }] });
  const keys = [[0, add(P.rest, { head: { nod: 6 } })], [6, { spine: { bend: -5 }, head: { nod: -10 }, armR: { to: [-26, -30, -4], pole: [-1, 0.3, 0.2], f: [0.8, 0.8, 0.8, 0.8, 0.8, 0] }, armL: { to: [-34, 70, 4] } }, 11, 'io'], [21, P.reach, 8, 'io'], [28, P.part, 11], [47, blend(P.part, P.think, 1), 11]];
  return { step: L.step, draw(G, f, F) {
    const cam = new Cam(G, { z: 1 + 0.07 * soft(f, 0, 68), cy: 860 }), open = 0.12 + 0.9 * EASE.soft(ramp(f, -9, 13)) - 0.03 * ss(f, 13, 18), light = ss(f, -8, 9), yawn = f >= 6 && f < 20, look = f < 36 ? 0 : f < 43 ? -1 : f < 50 ? 1 : 0;
    g.drawImage(L.back, room.win.x0 - 4, room.win.y0 - 16); g.drawImage(L.front, room.win.x0 - 4, room.win.y0 - 16); g.drawImage(room.cv, 0, 0); g.drawImage(room.front, 0, 0); cam.put(bg, { n, x: -40, y: -20, d: 0.5 }); grade(G, '#5f8fc4', 0.26);
    const turn = { head: { turn: 15 * (-ss(f, 34, 38) + 2 * ss(f, 41, 46) - 1.4 * ss(f, 49, 55)), tilt: 3 - 5 * ss(f, 50, 56) } };
    const fc = yawn ? { eyes: f < 8 || f > 18 ? 'half' : 'shut', mouth: f < 8 || f > 18 ? 'o' : 'yawn' } : f < 6 ? { eyes: 'sleepy', mouth: 'flat' } : f < 28 ? { eyes: f < 24 ? 'sleepy' : 'half', mouth: 'flat' } : { eyes: blink(F, look < 0 ? 'left' : look > 0 ? 'right' : f > 50 ? 'up' : 'open'), mouth: f > 50 ? 'wavy' : 'flat', brows: f >= 48 ? 'worry' : 'normal' };
    put(cam, st, [{ model: man, pose: add(add(play(keys, f), turn), breathe(F)), x: 72, y: 336, face: face('man', fc), rim: { d: [0.8, -0.45], c: [214, 232, 246], k: 0.45 } }], { n });
    beam(G, 'c', [[760, 200], [1100, 200], [760, 1900], [200, 1900]], '196,222,240', 0.22 * light, F / FPS); dg.clearRect(0, 0, 135, 240); doors(dg, clamp(open, 0, 1.04), light); cam.put(dc, { n, d: 1.2 });
    cl.draw(cam, f / FPS + 3, { spread: 0.1 * ss(f, 20, 27) + 0.9 * EASE.back(ramp(f, 27, 40)), light: 0.12 + 0.88 * light, kicks: [[3 + 28 / FPS, 0.16], [3 + 33 / FPS, 0.1]] });
    bloom(G, 0.3 + 0.3 * bump(f, 2, 20)); vignette(G, 0.55 + 0.3 * (1 - light));
    caption(G, [['დილაა…', 2]], { y: 400, size: 132, t: f, out: 27 }); caption(G, [['რა', 29], ['ჩავიცვა?', 32, PAL.sun]], { y: 400, size: 132, t: f });
  } };
}

// ---------- ოთახი მთელი ტანით, გარდერობის შიგნიდან ----------
const roomSet = (noon = 0) => memo('room' + noon, async () => {
  const room = buildRoom(256, 384, { cx: 128, clock: noon ? 13.1 : 8.1, sun: noon }), it = await clothes(), st = new Stage(216, 384), [bg, g] = mk(256, 384), sh = layer(), fx = layer(), top = layer();
  const cl = await Closet.make({ hang: [{ it: it.rain[0], x: 46, z: 7, phi: 55, side: -1, d: 1.4, dark: 0.32, id: 'rain' }, { it: it.winter[0], x: -40, z: 8.5, phi: 46, side: -1, d: 1.7, id: 'red' }, { it: it.autumn[0], x: 1086, z: 7, phi: 58, side: 1, d: 1.4, dark: 0.32, id: 'coat' }, { it: it.summer[0], x: 1156, z: 8.5, phi: 46, side: 1, d: 1.7, id: 'tee' }] });
  return { st, room, sh, fx, top, begin(cam, L, F, cat = {}) {
    g.drawImage(L.back, room.win.x0 - 6, room.win.y0 - 20); g.drawImage(L.front, room.win.x0 - 6, room.win.y0 - 20); g.drawImage(room.cv, 0, 0); drawCat(g, room.X(78), room.sill, F / FPS, cat); g.drawImage(room.front, 0, 0); cam.put(bg, { x: -100, d: 0.72 });
    if (noon) { grade(cam.G, '#ffb84d', 0.2); beam(cam.G, 'n', [[640, 380], [1010, 380], [740, 1900], [60, 1900]], '255,226,150', 0.4, F / FPS); } else { grade(cam.G, '#5f8fc4', 0.24); beam(cam.G, 'm', [[640, 380], [1010, 380], [760, 1900], [60, 1900]], '196,220,236', 0.17, F / FPS); }
  }, end(cam, F, o = {}) {
    motes(cam.G, F / FPS, [260, 420, 960, 1800], 26, noon ? '255,240,190' : '230,240,250', noon ? 1 : 0.55); cl.draw(cam, F / FPS, o); bloom(cam.G, 0.32); vignette(cam.G, 0.5);
  }, rim: { d: [0.8, -0.45], c: noon ? [255, 236, 180] : [214, 232, 246], k: noon ? 0.55 : 0.42 } };
});
const roomWorld = o => world({ ...o, W: 92, H: 160 });

// ---------- 2. „გარეთ ცივა!“ ----------
async function coldWindow() {
  const S = await roomSet(), L = roomWorld(FOG), man = await model('man'), look = { yaw: 16, head: { turn: 34, tilt: 3, nod: 2 }, spine: { twist: 8 } }, keys = [[0, blend(P.part, P.shrug, 0.4)], [0, P.shrug, 8], [21, add(P.rest, look), 11, 'io'], [38, add(P.hug, { head: { turn: 10 } }), 9]];
  return { step: L.step, draw(G, f, F) {
    const cam = new Cam(G, { z: 1.02 + 0.09 * soft(f, 14, 68), x: 118 * soft(f, 17, 40), cx: 600, cy: 900 }), cold = ss(f, 36, 58); S.begin(cam, L, F, { look: f > 44 ? 1 : 0, blink: f > 54 && f < 58 }); shadow(S.sh.clear(), CX, FY, 32, 0.4); cam.put(S.sh.cv);
    const fc = f < 20 ? { brows: 'worry', mouth: 'wavy', eyes: blink(F) } : f < 37 ? { eyes: f < 24 ? 'right' : 'open', mouth: f < 28 ? 'flat' : 'o', brows: 'up' } : { eyes: f % 19 < 5 ? 'squeeze' : 'open', mouth: 'chatter' + (Math.floor(f / 1.5) & 1), brows: 'worry' };
    put(cam, S.st, [{ model: man, pose: add(add(play(keys, f), breathe(F)), shiver(f, 1.1 * ss(f, 42, 48))), x: CX, y: FY, face: face('man', fc), cold: 0.34 * cold, rim: S.rim }]);
    const g = S.fx.clear(); if (f > 44) steam(g, CX + 10, FY - 219, (f - 45) % 14, { n: 4, life: 13, dx: 14, dy: -4, size: 4, a: 0.7, seed: Math.floor((f - 45) / 14) }); cam.put(S.fx.cv);
    S.end(cam, F, {}); chip(G, { x: 782, y: 590, kind: 'fog', temp: '+6°', cell: 5, t: f - 25 });
    caption(G, [['გარეთ', 33], ['ცივა!', 36, '#bfe6ff']], { y: 400, size: 138, t: f });
    if (f < 12) caption(G, [['რა', -20], ['ჩავიცვა?', -20, PAL.sun]], { y: 400, size: 132, t: f, out: 20 }); else caption(G, [['რა', -20], ['ჩავიცვა?', -20, PAL.sun]], { y: 400, size: 132, t: f, out: 20 });
  } };
}

// ---------- 3. „თბილად ჩავიცვამ!“: ტანსაცმელი გარდერობიდან მოფრინავს და სათითაოდ ეცმევა ----------
async function dressWarm() {
  const S = await roomSet(), L = roomWorld(FOG), it = (await clothes()).winter, full = await model('man', 'winter', WARM), nude = await model('man'); // it: ქურთუკი, სვიტერი, ჯინსი, ჩექმა
  const steps = [[[it[2]], {}, it[2], -1], [[it[2], it[1]], {}, it[1], 1], [[it[2], it[1], it[3]], {}, it[3], 1], [it, {}, it[0], -1], [it, { hat: true }, 'hat', 1], [it, WARM, 'scarf', -1]].map((q, i) => [DRESS[i], ...q]), fly = [];
  for (const [at, items, extra, thing, side] of steps) {
    const m = extra === WARM ? full : await build('man', items, extra); let sp;
    if (typeof thing === 'string') { const lo = thing === 'hat' ? 40 : 42, src = S.st.draw([{ model: full, pose: {}, x: CX, y: FY, hide: p => p < lo || p > lo + 1 }]), o = S.st.out; let x0 = 999, x1 = 0, y0 = 999, y1 = 0; for (let i = 0; i < o.length; i++) if (o[i]) { const x = i % 216, y = i / 216 | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const [cv, g] = mk(x1 - x0 + 1, y1 - y0 + 1); g.drawImage(src, -x0, -y0); sp = { cv, x: x0, y: y0 }; } else { const s = await sprite(thing, { hook: false }); sp = { cv: s.cv, x: CX + s.art.x - 39.5 - s.pad[0], y: FY - 206 + s.art.y - s.pad[1] }; }
    const [big, bg] = mk(sp.cv.width * 6, sp.cv.height * 6); bg.drawImage(sp.cv, 0, 0, big.width, big.height); fly.push({ at, m, side, big, cx: (sp.x + sp.cv.width / 2) * 5, cy: (sp.y + sp.cv.height / 2) * 5, thing });
  }
  const st2 = new Stage(216, 384), [gc, gg] = mk(216, 384), glow = new ImageData(216, 384), wait = add(P.dress, { head: { nod: 2 } }), keys = [[0, blend(P.hug, wait, 0.3)], [0, wait, 7], [70, P.hips, 9]], T0 = START.dress * BEAT;
  return { step: L.step, draw(G, f, F) {
    const done = fly.filter(q => f >= q.at), last = done.at(-1), t = last ? f - last.at : 99, hit = t < 7 ? Math.exp(-t * 0.55) : 0, cam = new Cam(G, { z: 1.07 + 0.012 * hit + 0.05 * soft(f, 68, 102), x: 118 * (1 - ss(f, 0, 12)), cx: 540, cy: 900 });
    S.begin(cam, L, F, { look: 1, blink: f > 30 && f < 34 }); shadow(S.sh.clear(), CX, FY, 32, 0.4); cam.put(S.sh.cv);
    const sq = t < 6 ? Math.sin(t / 6 * Math.PI) * 0.028 : 0, dir = last ? last.side : 0, pose = add(add(add(play(keys, f), breathe(F)), hop(f - 77, 8, 7)), { sy: 1 - sq, sx: 1 + sq * 0.8, spine: { lean: -dir * 3 * hit }, head: { tilt: -dir * 4 * hit }, tail: [6 * hit + 3, 4 * Math.sin(f * 0.5) * hit], pom: [0, 8 * Math.sin(t) * hit] });
    const next = fly.find(q => f < q.at), fc = f >= 72 ? { eyes: f < 88 ? 'happy' : blink(F), mouth: f < 86 ? 'laugh' : 'grin' } : t < 4 ? { eyes: last.thing === 'hat' ? 'squeeze' : 'happy', mouth: 'grin' } : { eyes: next && next.side < 0 ? 'left' : 'right', mouth: 'smile', brows: 'up' };
    const fig = { model: last ? last.m : nude, pose, x: CX, y: FY, face: face('man', fc), cold: 0.34 * (1 - ramp(f, 14, 56)), rim: S.rim }; put(cam, S.st, [fig]);
    if (t < 5) { const now = S.st.out.slice(), was = (st2.draw([{ ...fig, model: done.at(-2)?.m || nude, pose: { ...pose, y: 0 } }]), st2.out), px = new Uint32Array(glow.data.buffer); for (let i = 0; i < px.length; i++) px[i] = now[i] && now[i] !== was[i] ? 0xffffffff : 0; gg.putImageData(glow, 0, 0); cam.put(gc, { y: (pose.y || 0) * 5, a: 0.6 * (1 - t / 5) }); }
    const g = S.fx.clear(); if (last && t < 12) { const x = last.cx / 5, y = last.cy / 5; for (let i = 0; i < 8; i++) star(g, Math.round(x + Math.cos(i * 2.4 + last.at) * (26 + hash(i, last.at) * 26)), Math.round(y + Math.sin(i * 2.4 + last.at) * (20 + hash(i, last.at, 2) * 30)), 6 + (i % 3) * 3, (t - (i % 3) * 1.2) / 10, i % 2 ? '#ffd84d' : '#fff6cf'); if (last.thing === it[3]) puff(g, CX, FY, t, { c: DUST, n: 10, size: 4 }); } cam.put(S.fx.cv);
    S.end(cam, F, { gone: f >= DRESS[3] - 10 ? ['red'] : [], kicks: [[(T0 + DRESS[3] - 10) / FPS, 0.12, -1], [(T0 + DRESS[1] - 10) / FPS, 0.05, 1], [(T0 + DRESS[0] - 10) / FPS, 0.05, -1]] });
    for (const q of fly) for (const [lag, al] of [[2.2, 0.16], [1.1, 0.3], [0, 1]]) { const k = (f - lag - q.at + 10) / 10; if (k <= 0 || k >= 1) continue; const e = k * k * (1.6 - 0.6 * k), x = lerp(540 + q.side * 760, q.cx, e), y = lerp(q.cy + 180, q.cy, e) - Math.sin(k * Math.PI) * 210, s = lerp(1.75, 1, e) * 5 / 6; cam.set(1); G.imageSmoothingEnabled = true; G.globalAlpha = al; G.translate(x, y); G.rotate((1 - e) * q.side * -0.9); G.scale(s, s); G.drawImage(q.big, -q.big.width / 2, -q.big.height / 2); } cam.reset();
    caption(G, [['თბილად', 5, PAL.sun], ['ჩავიცვამ!', 9]], { y: 400, size: 89, t: f });
    if (f < 5) caption(G, [['გარეთ', -20], ['ცივა!', -20, '#bfe6ff']], { y: 400, size: 138, t: f + 1, out: 5 });
  } };
}

// ---------- გარეთ ----------
const outdoor = () => { const st = new Stage(216, 384), st2 = new Stage(216, 384), sh = layer(), fx = layer(); return { st, st2, sh, fx }; };
const land = (cam, L, a = 1) => { cam.put(L.back, { x: OUT.ox, d: 0.62, a }); };
const near = (cam, L, a = 1) => { cam.put(L.front, { x: OUT.ox, d: 1.35, a }); };
const clock = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;

// 4. ნისლიანი დილა: კმაყოფილი მოდის, ორთქლი ამოსდის
async function morning() {
  const { st, sh, fx } = outdoor(), L = world(FOG), red = await model('man', 'winter', WARM), Y = OUT.y;
  return { step: L.step, draw(G, f, F) {
    const v = 0.5 / BEAT, go = f < 24 ? f : 24 + 12 * (1 - (1 - ramp(f, 24, 36)) ** 2) / 2, X = -116 * v * (30 - go) * 5, stop = ss(f, 25, 37), cam = new Cam(G, { z: 1.03 + 0.05 * soft(f, 0, 68), x: -40 * (1 - soft(f, 0, 40)), cx: 540, cy: 1100 }); land(cam, L);
    const w = walk(go * v, { yaw: 56, k: 1 }), pose = f < 40 ? blend(w, add(P.rest, { tail: [2, 0] }), stop) : play([[0, P.rest], [40, P.breath, 9, 'io'], [52, P.hips, 9]], f), p = add(add(pose, breathe(F, 1.3)), hop(f - 54, 8, 5));
    cast(sh.clear(), (st.draw([{ model: red, pose: { ...p, y: 0 }, x: CX, y: Y }]), st), CX, Y, { sx: 0.55, sy: 0.05, a: 0.16 }); shadow(sh.g, CX, Y, 30, 0.22); cam.put(sh.cv, { x: X * 1 });
    const fc = f < 38 ? { mouth: 'smile', eyes: blink(F) } : f < 52 ? { eyes: 'shut', mouth: f < 47 ? 'smile' : 'blow' } : { eyes: f < 60 ? 'happy' : 'open', mouth: 'grin' };
    put(cam, st, [{ model: red, pose: p, x: CX, y: Y, face: face('man', fc), light: [206, 218, 224, 0.1], rim: { d: [0.5, -0.8], c: [238, 244, 246], k: 0.4 } }], { px: X });
    const g = fx.clear(); if (f >= 47) steam(g, CX + 5, Y - 214, f - 47, { n: 11, life: 26, dx: 34, dy: -14, size: 9, a: 0.95 }); if (f < 34) steam(g, CX + X / 5 + 22, Y - 222, (f + 4) % 15, { n: 4, life: 14, dx: 9, dy: -5, size: 5, a: 0.75, seed: Math.floor((f + 4) / 15) }); cam.put(fx.cv); near(cam, L);
    grade(G, '#a9c3d6', 0.22); bloom(G, 0.28); vignette(G, 0.42); chip(G, { x: 425, y: 212, kind: 'fog', temp: '+6°', time: '09:00', cell: 5, t: f - 4 }); caption(G, [['რა', 33], ['თბილად', 35, PAL.sun], ['ვარ!', 38]], { y: 404, size: 100, t: f });
  } };
}

// 5. დრო გადის: ნისლი იფანტება, ღრუბელი მზეს ეცლება, კაცუნას სცხელა
async function timeLapse() {
  const { st, st2, sh, fx } = outdoor(), A = world(FOG), C = world({ kind: 'partly', temp: 15, wind: 8 }), D = world(NOON), red = await model('man', 'winter', WARM), wom = await model('woman', 'wSpring'), Y = OUT.y, AT = SUN_AT, big = C.sc.clouds.reduce((a, b) => (b.spr.w > a.spr.w ? b : a));
  big.x = 126; big.y = -4; const home = C.sc.clouds.map(c => c.x);
  return { step(n) { const f = n / 2; A.step(f < 34 ? 1 / 12 : 1 / 60); if (f < 60) { C.sc.clouds.forEach((c, i) => { c.x = home[i]; }); C.step(1 / 60); C.sc.clouds.forEach((c, i) => { if (c === big) home[i] = 126 + 190 * EASE.in(ramp(f, 24, 60)); else home[i] += 1.5; if (home[i] > 290) home[i] = -c.spr.w; }); } if (f > 36) D.step(); }, draw(G, f, F) {
    const cam = new Cam(G, { z: 1.08 + 0.02 * Math.exp(-Math.abs(f - AT) * 0.35) * (f >= AT) + 0.04 * soft(f, 60, 102), cx: 540, cy: 1000 }), dayK = ss(f, 6, 26), noon = ss(f, 44, 58), hot = ss(f, 52, 84), min = 540 + 240 * EASE.io(ramp(f, 5, 50));
    land(cam, A); if (dayK > 0) land(cam, C, dayK); if (noon > 0) land(cam, D, noon); if (noon > 0) rays(G, ...cam.at(...OUT.sun, 0.62), F / FPS, 0.5 * noon + 0.5 * bump(f, AT - 1, AT + 14), 1500);
    const g0 = sh.clear(), slump = play([[0, P.hips], [57, { ...P.wipe }, 9], [74, P.slump, 11]], f), idle = ss(f, 5, 11) * (1 - ss(f, 40, 48)), pose = add(add(add(slump, breathe(F, 1.2 - hot)), pant(f, hot * ss(f, 70, 78))), { head: { turn: 13 * idle * Math.sin((f - 5) * 0.31), tilt: 2.5 * idle * Math.sin(f * 0.47) }, spine: { lean: 2.2 * idle * Math.sin(f * 0.62) } }); // idle: დრო აჩქარებულად გადის, ის კი აქეთ-იქით იყურება
    const eyes = f < 40 ? blink(F, f < 10 ? 'happy' : 'open') : f < 57 ? 'up' : f < 73 ? 'squeeze' : f < 82 ? 'tired' : f < 92 ? 'right' : 'left', fc = { eyes, brows: f > 44 ? 'worry' : 'normal', mouth: f < 40 ? 'grin' : f < 57 ? 'flat' : f < 74 ? 'wavy' : 'pant' + (Math.floor(f / 5) & 1) };
    const fig = { model: red, pose, x: CX, y: Y, face: face('man', fc), hot: hot * 0.95, rim: { d: [0.62, -0.78], c: noon > 0 ? [255, 240, 190] : [238, 244, 246], k: 0.35 + 0.25 * noon } };
    st.draw([{ ...fig, pose: { ...pose, y: 0 } }]); const lap = ramp(f, 4, 52); cast(g0, st, CX, Y, { sx: lerp(-1.1, 0.16, lap) * 1, sy: 0.1, a: 0.14 * dayK + 0.2 * noon }); shadow(g0, CX, Y, 31, 0.26);
    const wx = 128 - 4.56 * (f - 54), wOn = f > 53, wp = walk(0.3 + f * 0.046, { dir: -1 }); if (wOn) shadow(g0, CX + wx, Y - 29, 21, 0.24); cam.put(sh.cv); // ქალი შორს მიდის, ამიტომ პატარაა
    if (wOn) put(cam, st2, [{ model: wom, k: 0.8, pose: add(wp, { head: { turn: 40 * bump(f, 70, 104) } }), x: CX, y: Y - 29, face: face('woman', { eyes: f > 84 && f < 90 ? 'happy' : 'open', mouth: 'grin' }), rim: fig.rim }], { px: wx * 5 });
    put(cam, st, [fig]);
    const g = fx.clear(), head = st.at(0, B.HEAD, [-0.5, -30, 0]); if (hot > 0.15) sweat(g, head, f - 58, clamp((f - 58) / 26)); if (f > 60) for (const [i, s] of [[0, -1], [1, 1], [2, -1]]) steam(g, CX + s * 13, Y - 200, (f - 60 + i * 9) % 27, { n: 4, life: 24, dx: s * 9, dy: -30, size: 5, a: 0.5, seed: i + Math.floor((f - 60 + i * 9) / 27) * 3 }); cam.put(fx.cv);
    near(cam, A, 1 - dayK); if (noon > 0) near(cam, D, noon); if (f < 30) grade(G, '#a9c3d6', 0.22 * (1 - dayK)); grade(G, '#ffae3b', 0.26 * noon); bloom(G, 0.28 + 0.3 * noon + 0.5 * bump(f, AT - 1, AT + 12)); flash(G, 0.4 * bump(f, AT - 1, AT + 7), '#fff3c4'); vignette(G, 0.42 - 0.1 * noon, noon > 0.5 ? '70,24,10' : '18,12,34');
    const temp = Math.round(lerp(6, 27, EASE.io(ramp(f, 7, 51)))); chip(G, { x: 425, y: 212, kind: f < 24 ? 'fog' : 'partly', kind2: f < 24 ? 'partly' : 'sun', mix: f < 24 ? ss(f, 14, 20) : ss(f, 46, 51), temp: `+${temp}°`, time: clock(min), cell: 5, hot: ramp(temp, 18, 26), pulse: bump(f, AT, AT + 9) });
    caption(G, [['შუადღეს', 5], ['კი…', 9]], { y: 404, size: 108, t: f, out: 49 }); caption(G, [['დაცხა!', AT, '#ffb12e']], { y: 414, size: 148, t: f });
  } };
}

// 6. ახლოდან: ქშინავს, შუბლს იწმენდს, მერე თავის ქურთუკს დახედავს და თავს აქნევს: ნეტა თბილად არ ჩამეცვა!
async function regret() {
  const n = 8, w = 145, h = 240, D = world(NOON), st = new Stage(w, h), red = await model('man', 'winter', WARM), [fx, g] = mk(w, h), WIPE = 33, TUG = 51, NO = 77, keys = [[0, P.fan], [WIPE, P.wipe, 9], [TUG, P.tug, 10], [NO, add(P.tug, { head: { nod: -17, tilt: 3 }, spine: { bend: -4 }, armL: { to: [-3, 6, 0] }, armR: { to: [-3, 6, 0] } }), 9]];
  return { step: D.step, draw(G, f, F) {
    const cam = new Cam(G, { z: 1 + 0.09 * soft(f, 0, 102), y: f < 5 ? 14 * (1 - f / 5) * Math.cos(f * 2) : 0, cy: 980 }); cam.put(D.back, { n: 8.6, x: -760, y: -520, d: 0.5 }); G.save(); G.imageSmoothingEnabled = true; G.filter = 'blur(5px)'; G.drawImage(D.back, -760, -520, 283 * 8.6, 503 * 8.6); G.restore(); rays(G, 880, 150, F / FPS, 0.85, 1700); grade(G, '#ffae3b', 0.3);
    const wave = Math.sin(f * 0.75), flap = Math.sin((f - TUG - 6) * 0.72) * ss(f, TUG + 6, TUG + 10) * (1 - ss(f, NO - 4, NO)), no = Math.sin((f - NO - 5) * 0.5) * ss(f, NO + 4, NO + 7), move = f < WIPE ? { armL: { to: [-13 + 5 * wave, 3 + wave * 2, 5 + 6 * wave] }, armR: { to: [0, 2.2 * Math.sin(f * 0.9), 2 * Math.sin(f * 0.9)] } } : f < TUG ? { armR: { to: [Math.sin((f - WIPE) * 0.42) * 7, 0, 0] } } : { armL: { to: [-5 * flap, 0, 2.5 * flap] }, armR: { to: [-5 * flap, 0, 2.5 * flap] }, head: { turn: 15 * no, tilt: -2 * no } };
    const pose = add(add(play(keys, f), pant(f, f < NO ? 1 : 0.5)), move), fc = f < 9 ? { eyes: 'squeeze', mouth: 'blow' } : f < WIPE ? { eyes: f % 26 < 4 ? 'shut' : 'tired', mouth: 'pant' + (Math.floor(f / 5) & 1) } : f < TUG + 1 ? { eyes: 'squeeze', mouth: 'wavy' } : f < NO + 2 ? { eyes: 'down', mouth: f < TUG + 13 ? 'pant' + (Math.floor(f / 5) & 1) : 'sad' } : { eyes: f > NO + 5 && f < NO + 19 ? 'shut' : 'open', mouth: 'sad' }; fc.brows = 'worry';
    put(cam, st, [{ model: red, pose, x: 72, y: 347, face: face('man', fc), hot: 1, rim: { d: [0.62, -0.78], c: [255, 240, 190], k: 0.7 } }], { n });
    g.clearRect(0, 0, w, h); const at = p => st.at(0, B.HEAD, p); for (const [i, x, y0, T] of [[0, -11, -31, 34], [1, 10, -30, 41], [2, 4, -32, 47], [3, -5, -31, 53]]) { const t = (f + i * 13) % T, k = t / T; if (k > 0.94) continue; const q = at([x * (1 - 0.12 * k), y0 + 24 * EASE.in(k), 12.5 - Math.abs(x) * 0.35]); drop(g, q[0], q[1], 0); } // სახეზე ჩამოცურებული წვეთები
    sweat(g, at([-0.5, -30, 0]), f, 1.1, 1.5); for (const [i, s] of [[0, -1], [1, 1], [2, 1], [3, -1]]) steam(g, 72 + s * (17 + i * 2), 170, (f + i * 8) % 30, { n: 4, life: 27, dx: s * 10, dy: -56, size: 6, a: 0.3, seed: i + 9 * Math.floor((f + i * 8) / 30) }); cam.put(fx, { n });
    bloom(G, 0.5, null); vignette(G, 0.4, '90,28,8'); caption(G, [['უფ!', 0, '#ffb12e']], { y: 400, size: 230, t: f + 2, out: 19, shake: 6 }); caption(G, [['ნეტა', 18], ['თბილად', 21, '#ffb12e'], '\n', ['არ', 25], ['ჩამეცვა!', 27]], { y: 326, size: 118, t: f, lead: 1.14 });
  } };
}

// 7. სახლში გარბის
async function runHome() {
  const { st, sh, fx } = outdoor(), D = world(NOON), red = await model('man', 'winter', WARM), Y = OUT.y;
  return { step: D.step, draw(G, f, F) {
    const go = f - 9, X = go > 0 ? -(0.5 * go * go + 2.6 * go) : 5 * Math.sin(ramp(f, 0, 9) * Math.PI), cam = new Cam(G, { z: 1.09, x: clamp(X * 0.9, -120, 20) * 1.1, cx: 540, cy: 1000 }); land(cam, D); rays(G, ...cam.at(...OUT.sun, 0.62), F / FPS, 0.5, 1500);
    const pose = f < 5 ? blend(P.slump, add(P.tada, { y: -8, armL: { to: [6, 20, 6] }, armR: { to: [6, 20, 6] } }), EASE.back(ramp(f, 0, 5))) : go < 3 ? blend(add(P.tada, { y: -8 * (1 - ramp(f, 5, 9)), armL: { to: [6, 20, 6] }, armR: { to: [6, 20, 6] } }), run(0.02, -1), ss(f, 6, 12)) : run(0.02 + (go - 3) / BEAT, -1);
    shadow(sh.clear(), CX + X, Y, 32, 0.28); cam.put(sh.cv); const g = fx.clear(); for (const [i, t] of [[0, 0], [1, 6], [2, 11], [3, 15]]) puff(g, CX - [0, 44, 110, 190][i] + 14, Y - 2, go - t, { dir: 1, n: 11, size: 8, seed: i, c: DUST }); cam.put(fx.cv);
    if (X > -230) put(cam, st, [{ model: red, pose, x: CX, y: Y, face: face('man', { eyes: 'wide', mouth: 'shout', brows: 'up' }), hot: 0.95, rim: { d: [0.62, -0.78], c: [255, 240, 190], k: 0.6 } }], { px: X * 5 });
    const g2 = fx.clear(); if (X > -190) sweat(g2, [CX + X + 6, Y - 232], f, 1); cam.put(fx.cv); near(cam, D); grade(G, '#ffae3b', 0.26); bloom(G, 0.5); vignette(G, 0.32, '70,24,10');
  } };
}

const pics = (name, n) => memo('pics-' + name, () => Promise.all(Array.from({ length: n }, async (_, i) => { const im = new Image(); im.src = `/cap/${name}-${String(i).padStart(3, '0')}.jpg`; await im.decode(); return im; })));
const icon = () => memo('icon', async () => { const i = new Image(); i.src = '/icon.svg'; await i.decode(); return i; });
// აპის ხატულა: ტელეფონიდან ამოხტება
function appIcon(G, im, x, y, size, t) {
  if (t < 0) return; const k = spring(t, 11, 2.2), s = size * (0.3 + 0.7 * k); G.save(); G.translate(x, y); G.globalCompositeOperation = 'screen'; const q = G.createRadialGradient(0, 0, 0, 0, 0, size * 1.25); q.addColorStop(0, `rgba(255,226,140,${0.75 * clamp(t / 6)})`); q.addColorStop(1, 'rgba(255,226,140,0)'); G.fillStyle = q; G.fillRect(-size * 1.3, -size * 1.3, size * 2.6, size * 2.6); G.globalCompositeOperation = 'source-over';
  G.rotate((1 - k) * -0.5 + 0.03 * Math.sin(t * 0.16)); const r = s * 0.24, box = (d, c) => { G.fillStyle = c; G.beginPath(); G.roundRect(-s / 2 - d, -s / 2 - d, s + 2 * d, s + 2 * d, r + d); G.fill(); }; box(16, PAL.ink); box(10, '#fffaf0'); G.beginPath(); G.roundRect(-s / 2, -s / 2, s, s, r); G.clip(); G.imageSmoothingEnabled = true; G.imageSmoothingQuality = 'high'; G.drawImage(im, -s / 2, -s / 2, s, s); G.restore();
}

// ---------- 8. ოთახი შუადღეს: „ჰკითხე გარდარს“ ----------
async function askPhone() {
  const S = await roomSet(1), L = roomWorld(NOON), red = await model('man', 'winter', { ...WARM, phone: true }), im = await icon(), keys = [[0, P.slump], [11, P.wipe, 7], [21, P.phone, 9]];
  return { step: L.step, draw(G, f, F) {
    const k = EASE.out(ramp(f, -2, 9)), px = 700 * (1 - k), zoom = EASE.in(ramp(f, 91, 102)), cam = new Cam(G, { z: 1.03 + 0.05 * soft(f, 8, 50) + 0.19 * soft(f, 36, 92) + 0.75 * zoom, x: 80 * soft(f, 26, 50) * (1 - zoom) - 69 * zoom, y: -46 * zoom, cx: 560, cy: 624 }), hot = 0.95 - 0.35 * ss(f, 10, 60);
    S.begin(cam, L, F, { look: 1, blink: f > 20 && f < 24 }); const g0 = S.sh.clear(); shadow(g0, CX + px / 5, FY, 33, 0.42); cam.put(S.sh.cv);
    // ხატულას გახედავს (34), თავს დაუქნევს (48), მაყურებელს გაუღიმებს (62), მერე ტელეფონს დახედავს და თითს აჭერს (OPEN_AT)
    const pose = f < 9 ? blend(run(0.1 + f / BEAT, -1), P.slump, ss(f, 3, 10)) : play(keys, f), side = ss(f, 34, 40) * (1 - ss(f, 61, 68)), us = ss(f, 61, 68) * (1 - ss(f, 76, 82)), down = ss(f, 76, 82), lift = ss(f, 74, 81) * (1 - ss(f, OPEN_AT - 3, OPEN_AT)), tap = bump(f, OPEN_AT - 1, OPEN_AT + 6);
    const p = add(add(pose, pant(f, 1 - 0.6 * ss(f, 22, 40))), f > 34 ? { head: { nod: -5 * ss(f, 34, 40) + 10 * bump(f, 47, 55) + 7 * bump(f, 54, 62) + 9 * down, turn: 9 * side - 3 * down, tilt: 5 * us }, armR: { to: [-3 * lift, -4 * lift - tap, 5 * lift - 2 * tap] } } : {});
    const fc = f < 11 ? { eyes: 'squeeze', mouth: 'shout' } : f < 21 ? { eyes: 'squeeze', mouth: 'pant' + (Math.floor(f / 5) & 1) } : f < 33 ? { eyes: 'down', mouth: 'pant' + (Math.floor(f / 5) & 1) } : { eyes: f < 41 ? 'wide' : f < 62 ? blink(F, 'right') : f < 66 ? 'open' : f < 75 ? 'happy' : f < 79 ? 'open' : 'down', mouth: f < 41 ? 'o' : f < 79 ? 'grin' : 'smile' }; fc.brows = f < 33 ? 'worry' : f < 80 ? 'up' : 'normal';
    put(cam, S.st, [{ model: red, pose: p, x: CX, y: FY, face: face('man', fc), hot, rim: S.rim, hide: f < 21 ? part => part === 14 : null }], { px });
    const g = S.fx.clear(), head = S.st.at(0, B.HEAD, [-0.5, -30, 0]); sweat(g, [head[0] + px / 5, head[1]], f + 9, 0.9 * (1 - ss(f, 24, 48))); puff(g, CX + 16, FY - 2, f - 5, { dir: -1, n: 11, size: 6, c: DUST }); for (const [i, s] of [[0, -1], [1, 1]]) if (f > 9 && f < 50) steam(g, CX + s * 13, FY - 200, (f + i * 11) % 26, { n: 4, life: 23, dx: s * 9, dy: -30, size: 5, a: 0.4, seed: i + 5 * Math.floor((f + i * 11) / 26) }); cam.put(S.fx.cv);
    S.end(cam, F, { gone: ['red'] }); const t = f - ICON_AT, e = EASE.back(ramp(t, 0, 9)), beat = t > BEAT ? Math.exp(-(t % BEAT) * 0.3) : 0, a = cam.at(lerp(585, 846, e), lerp(900, 726, e)); if (t > -1 && zoom < 0.6) { appIcon(G, im, a[0], a[1], 236 * (1 + 0.05 * beat - 0.2 * bump(f, OPEN_AT - 2, OPEN_AT + 5)), t); const r = f - OPEN_AT, q = 124 + 11 * r; if (r >= 0 && r < 9) { G.save(); G.globalAlpha = 0.85 * (1 - r / 9); G.lineWidth = 12 - r; G.strokeStyle = '#fff6cf'; G.beginPath(); G.roundRect(a[0] - q, a[1] - q, 2 * q, 2 * q, q * 0.5); G.stroke(); G.restore(); } caption(G, [['გარდარი', ICON_AT + 9]], { x: a[0], y: a[1] + 206, size: 60, t: f, max: 330 }); // როგორც ტელეფონის ეკრანზე: ხატულა და ქვეშ აპის სახელი
      const [c, sg] = memo('st', () => mk(216, 384)); sg.clearRect(0, 0, 216, 384); [[128, 128], [196, 132], [132, 196], [200, 190], [164, 116]].forEach(([x, y], i) => star(sg, x, y, 8, (t - 4 - i * 2) / 12, i % 2 ? '#ffd84d' : '#fff6cf')); G.imageSmoothingEnabled = false; G.drawImage(c, 0, 0, W, H); }
    caption(G, [['ჰკითხე', 33], ['გარდარს', 36, PAL.sun]], { y: 388, size: 99, t: f, out: 97 });
  } };
}

// ---------- 9, 10. ტელეფონი: ეკრანზე საიტის ნამდვილი გვერდია ----------
const phoneSet = () => memo('phone', async () => { const w = 180, h = 320, room = buildRoom(216, 384, { clock: 13.1, sun: 1 }), [bg, g] = mk(216, 384); g.fillStyle = '#bfe3f2'; g.fillRect(0, 0, 216, 384); g.drawImage(room.cv, 0, 0); const [b2, q] = mk(270, 480); q.imageSmoothingEnabled = true; q.filter = 'blur(4px)'; q.drawImage(bg, 40, 130, 100, 178, -10, -10, 290, 500); return { w, h, body: phoneBody(w, h, 0, 0.3), room: b2 }; });
// ფენები: კორპუსი, ეკრანი, თითები; lift: რამდენი პიქსელით ქვემოთაა
function drawPhone(cam, S, screen, { lift = 0, tilt = 0 } = {}) {
  const G = cam.G; G.imageSmoothingEnabled = true; G.drawImage(S.room, 0, 0, W, H); grade(G, '#1c2340', 0.5, 'source-over'); cam.y -= lift; cam.r = tilt;
  cam.put(S.body.back, { n: 6, still: true }); cam.put(S.body.body, { n: 6, still: true }); cam.set(1); G.imageSmoothingEnabled = true; G.imageSmoothingQuality = 'high'; G.save(); G.beginPath(); G.rect(SCREEN.x * 6, SCREEN.y * 6, SCREEN.w * 6, SCREEN.h * 6); G.clip(); G.drawImage(screen, SCREEN.x * 6, SCREEN.y * 6, SCREEN.w * 6, SCREEN.h * 6); G.restore(); cam.reset();
}
const fingers = (cam, S) => cam.put(S.body.front, { n: 6, still: true });
// მონიშვნა ეკრანზე: ჩარჩო და ✓ (tick 1) ან ✗ (-1). r: [x, y, w, h] ეკრანის CSS პიქსელებში (390 სიგანე)
function mark(cam, [x, y, w, h], t, { tick = 0, c = tick ? '#36b46a' : '#ffb12e' } = {}) {
  if (t < 0) return; const G = cam.G, q = SCREEN.w * 6 / 390, k = spring(t, 9, 1.8), X = SCREEN.x * 6 + (x + w / 2) * q, Y = SCREEN.y * 6 + (y + h / 2) * q, a = w * q / 2 * (1.12 - 0.12 * k), b = h * q / 2 * (1.12 - 0.12 * k); cam.set(1); G.globalAlpha = clamp(t / 3); G.lineJoin = 'round'; G.lineWidth = 16; G.strokeStyle = PAL.ink; G.beginPath(); G.roundRect(X - a, Y - b, 2 * a, 2 * b, 30); G.stroke(); G.lineWidth = 9; G.strokeStyle = c; G.stroke();
  if (tick) { const s = 1.5 * k; G.translate(X + a - 14, Y - b + 14); G.scale(s, s); G.fillStyle = PAL.ink; G.beginPath(); G.arc(0, 0, 29, 0, 7); G.fill(); G.fillStyle = tick > 0 ? '#36b46a' : c; G.beginPath(); G.arc(0, 0, 24, 0, 7); G.fill(); G.strokeStyle = '#fff'; G.lineWidth = 8; G.lineCap = 'round'; G.beginPath(); if (tick > 0) { G.moveTo(-10, 1); G.lineTo(-3, 9); G.lineTo(11, -8); } else { G.moveTo(-8, -8); G.lineTo(8, 8); G.moveTo(8, -8); G.lineTo(-8, 8); } G.stroke(); }
  cam.reset();
}
async function phoneWeather() {
  const S = await phoneSet(), ui = await pics('a', 68);
  return { step() {}, draw(G, f, F) {
    const cam = new Cam(G, { z: 1 + 0.09 * soft(f, 4, 40) - 0.09 * soft(f, 50, 66), cx: 540, cy: 760 }), lift = 900 * (1 - EASE.back(ramp(f, -3, 10))) + 3 * Math.sin(f * 0.16), tilt = 0.09 * (1 - EASE.out(ramp(f, -2, 12))); drawPhone(cam, S, ui[clamp(Math.floor(f), 0, 67)], { lift, tilt }); if (f < 60) mark(cam, [27, 128, 336, 66], f - 17);
    fingers(cam, S); const a = ramp(f, 46, 57), tap = bump(f, 57, 64), fx = 122 - 31 * EASE.out(a), fy = 352 - 58 * EASE.out(a) - 4 * tap; if (a > 0) cam.put(finger(S.w, S.h, { x: fx, y: fy, k: 1.1, hot: 0.3, press: tap }), { n: 6 }); bloom(G, 0.18); vignette(G, 0.4);
    caption(G, [['გარდარი', 6, PAL.sun], ['ამინდს', 10], '\n', ['ამოწმებს', 14]], { y: 282, size: 98, t: f, lead: 1.2 });
  } };
}
async function phoneClothes() {
  const S = await phoneSet(), ui = await pics('w', 136);
  return { step() {}, draw(G, f, F) {
    const cam = new Cam(G, { z: 1 + 0.07 * soft(f, 22, 60), cx: 540, cy: 900 }), lift = 3 * Math.sin(F * 0.16); drawPhone(cam, S, ui[clamp(Math.floor(f * 2), 0, 135)], { lift });
    const dy = FULL - scrolled(f); [[16, 66], [200, 66], [16, 467], [200, 467]].forEach(([x, y], i) => mark(cam, [x, y + dy, 173, 172], f - TICKS[i], i < 3 ? { tick: 1 } : { tick: -1, c: '#e5533d' })); // გვერდი ჯერ კიდევ ოდნავ სრიალებს, ნიშანი ბარათს მიჰყვება
    fingers(cam, S); const q = touch(f), out = ss(f, 26, 35); if (out < 1) cam.put(finger(S.w, S.h, { x: 118 + 5 * (1 - q.k) + 14 * out, y: 268 - q.y * 0.3 + 5 * (1 - q.k) + 110 * out, k: 1.1, hot: 0.3, press: q.k }), { n: 6 }); bloom(G, 0.18); vignette(G, 0.4);
    caption(G, [['გარდერობიდან', 4, PAL.sun], ['სასურველ', 8], '\n', ['ტანსაცმელს', 13], ['გირჩევს', 17]], { y: 282, size: 86, t: f, lead: 1.34 });
  } };
}
// ---------- 11. ღილაკი ახლოდან: ერთი დაჭერა ----------
async function tap() {
  const w = 135, h = 240, ui = await pics('b', 46), [cv, g] = mk(w, h), T = TAP_AT;
  return { step() {}, draw(G, f, F) {
    const cam = new Cam(G, { z: 1 + 0.08 * soft(f, 0, T) - 0.05 * bump(f, T, T + 6), cx: 70, cy: 1326 }), t = f - T, i = clamp(Math.floor(t < 0 ? f * 0.3 : 10 + t * 2), 0, 45); cam.set(1); G.imageSmoothingEnabled = true; G.imageSmoothingQuality = 'high'; const im = ui[i], hh = W / im.width * im.height; G.fillStyle = '#f6f1ea'; G.fillRect(0, 0, W, H); G.drawImage(im, 0, H - hh, W, hh); cam.reset();
    if (t >= 0) { g.clearRect(0, 0, w, h); for (let r = 0; r < 3; r++) { const q = t - r * 3, R = 8 + q * 4.6; if (q < 0 || q > 13) continue; g.fillStyle = `rgba(255,${r === 1 ? 255 : 210},${r === 1 ? 255 : 70},${(1 - q / 13) * 0.95})`; for (let a = 0; a < 260; a++) g.fillRect(Math.round(67 + Math.cos(a / 260 * 6.283) * R), Math.round(166 + Math.sin(a / 260 * 6.283) * R * 0.8), 2, 2); } cam.put(cv, { n: 8 }); }
    const a = EASE.out(ramp(f, 3, 20)), y = t < 0 ? 246 - 44 * a + 1.4 * Math.sin(f * 0.3) * a * (1 - ramp(t, -9, -7)) + 6 * bump(t, -8, -2) - 33 * EASE.in(ramp(t, -5, 0)) : t < 6 ? 169 : 169 + 3.2 * (t - 6) ** 1.5, // ჯერ ღილაკი იკითხება, მერე თითი აჭერს
      x = 72 + (y - 169) * 0.3; if (y < 262 && f > 0) cam.put(finger(w, h, { x, y: y + 1, k: 1.7, hot: 0.3, press: t >= 0 && t < 6 ? 1 : 0 }), { n: 8 }); flash(G, 0.25 * bump(f, T, T + 5), '#fff3c4'); bloom(G, 0.15); vignette(G, 0.35);
    caption(G, [['ერთი', 6], ['დაჭერა', 10, PAL.sun]], { y: 430, size: 120, t: f });
  } };
}

// ---------- 12. თბილი ტანსაცმელი იშლება, ახალი კი პიქსელებად ცვივა, როგორც საიტზე ----------
async function dressed() {
  const S = await roomSet(1), L = roomWorld(NOON), it = (await clothes()).summer, red = await model('man', 'winter', WARM), nude = await model('man'), tee = await model('man', 'summer'), w = 216, h = 384, HIT = HIT_AT;
  const pose = { ...P.dress, head: { nod: -8 } }, shot = (m, o = {}) => { S.st.draw([{ model: m, pose, x: CX, y: FY, face: face('man', { eyes: 'wide', mouth: 'o', brows: 'up' }), rim: S.rim, ...o }]); return S.st.out.slice(); };
  const warm = shot(red, { hot: 0.6 }), skin = shot(nude, { hot: 0.6 }), burst = [], parts = [];
  for (let i = 0; i < warm.length; i++) if (warm[i] && warm[i] !== skin[i] && (i % w + (i / w | 0)) % 2 === 0) { const x = i % w, y = i / w | 0, a = Math.atan2(y - 215, x - CX) + (hash(i, 1) - 0.5) * 0.9, v = 2.4 + hash(i, 2) * 5; burst.push({ x, y, c: warm[i], vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8 - 2.4 - hash(i, 3) * 2, T: 13 + hash(i, 4) * 12 }); }
  let prev = skin; for (const [n, items] of [[it[2]], [it[2], it[1]], it].entries()) {
    const now = shot(items === it ? tee : await build('man', items), { hot: 0.6 }), start = 6 + n * 5;
    for (let i = 0; i < now.length; i++) if (now[i] !== prev[i]) { const y = i / w | 0, up = 1 - (y - 100) / 260; if (now[i]) parts.push({ i, x: i % w, y, c: now[i], d: start + up * 4 + hash(i, 1) * 3.2, T: 6.5 + hash(i, 2) * 3.5, dx: (hash(i, 3) - 0.5) * 40, y0: -8 - hash(i, 4) * 150 }); else parts.push({ i, x: i % w, y, c: 0, d: start + up * 4 + 6, T: 1 }); } prev = now;
  }
  const buf = new ImageData(w, h), out = new Uint32Array(buf.data.buffer), [pc, pg] = mk(w, h), keys = [[0, pose], [HIT, P.open, 9], [HIT + 22, P.thumb, 10]];
  return { step: L.step, draw(G, f, F) {
    const t = f - HIT, cam = new Cam(G, { z: 1.06 + 0.035 * Math.exp(-Math.max(0, t) * 0.22) * (t >= 0) + 0.03 * soft(f, HIT + 8, 85) - 0.02 * soft(f, 0, HIT), cx: 540, cy: 900 }); S.begin(cam, L, F, { look: 1, blink: t > 10 && t < 14 }); shadow(S.sh.clear(), CX, FY, 32, 0.42); cam.put(S.sh.cv);
    if (t < 0) {
      out.set(f < 0.5 ? warm : skin); for (const p of parts) if (f - p.d >= p.T) out[p.i] = p.c;
      for (const p of parts) { const q = f - p.d; if (q <= 0 || q >= p.T || !p.c) continue; const k = q / p.T, y = Math.round(p.y0 + (p.y - p.y0) * k * k), x = Math.round(p.x + p.dx * (1 - k) ** 2); if (y >= 0 && x >= 0 && x < w) { out[y * w + x] = p.c; if (y > 0) out[(y - 1) * w + x] ||= p.c; } }
      for (const p of burst) { if (f >= p.T) continue; const x = Math.round(p.x + p.vx * f), y = Math.round(p.y + p.vy * f + 0.16 * f * f); for (const [a, b] of f < p.T * 0.6 ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]]) if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) out[(y + b) * w + x + a] = p.c; }
      pg.putImageData(buf, 0, 0); cam.put(pc);
    } else {
      const p = add(add(play(keys, f), hop(t, 11, 10)), breathe(F)), fc = t < 20 ? { eyes: 'happy', mouth: 'laugh' } : { eyes: t > 34 && t < 42 ? 'wink' : blink(F), mouth: 'grin' }; put(cam, S.st, [{ model: tee, pose: p, x: CX, y: FY, face: face('man', fc), hot: 0.6 * (1 - ramp(t, 0, 8)), rim: S.rim }]);
      const g = S.fx.clear(); [[46, 210], [170, 196], [58, 128], [160, 122], [40, 290], [176, 286], [108, 84], [30, 160], [190, 240]].forEach(([a, b], i) => star(g, Math.round(a + (a - CX) * 0.16 * EASE.out(ramp(t, 0, 16))), Math.round(b - t * 0.35), 8 + (i % 3) * 4, (t - (i % 4) * 1.5) / 17, i % 2 ? '#ffd84d' : '#fff6cf')); for (let i = 0; i < 46; i++) { const q = t - hash(i, 9) * 4; if (q < 0 || q > 40) continue; const a = hash(i, 11) * 6.283, v = 2.6 + hash(i, 12) * 4.4, x = CX + Math.cos(a) * v * q * (1 - q * 0.008), y = 205 + Math.sin(a) * v * q * 0.8 - 1.6 * q + 0.075 * q * q; g.fillStyle = ['#ffd24a', '#ef6a50', '#7fd0a0', '#8fd0f5', '#ffffff'][i % 5]; g.fillRect(Math.round(x), Math.round(y), 3, Math.abs(Math.sin(q * 0.4 + i)) > 0.4 ? 3 : 1); } cam.put(S.fx.cv);
    }
    if (t >= 0 && t < 16) rays(G, 540, 1000, F / FPS * 4, 0.55 * (1 - t / 16), 1300); S.end(cam, F, { gone: t < -10 ? ['red', 'tee'] : ['tee'], kicks: [[(F - f + HIT) / FPS, 0.06]] }); flash(G, t >= 0 ? 0.55 * Math.exp(-t * 0.42) : 0.35 * Math.exp(-f * 0.5), '#fff6d8');
    caption(G, [['და', HIT - 2], ['მზად', HIT], ['ხარ!', HIT + 5, PAL.sun]], { y: 408, size: 114, t: f });
  } };
}

// ---------- 13. ნებისმიერ ამინდში: გმირი თავის ადგილზე დგას, იცვლება ამინდი და ტანსაცმელი ----------
const HUG = { to: [-12, 73, -12], pole: [-1, 0.2, -0.4] }; // ხელი მეორის ზურგს უკან
const DAYS = [ // [ამინდი, ხატულა, ტემპერატურა, შუქი, ფიგურები: [ვინ, ტანსაცმელი, დამატება, x, პოზა, სახე]]
  [NOON, 'sun', '+27°', '#ffae3b', [['man', 'summer', {}, 0, P.tada, { eyes: 'happy', mouth: 'laugh' }]]],
  [{ kind: 'partly', season: 'autumn', wind: 32, temp: 13 }, 'wind', '+13°', '#ff9d52', [['woman', 'wAutumn', {}, 0, P.hips, { mouth: 'smile' }]]],
  [{ kind: 'rain', season: 'autumn', wind: 14, temp: 9 }, 'rain', '+9°', '#6f9fd0', [['man', 'rain', {}, 0, P.catch, { eyes: 'up', mouth: 'grin' }]]],
  [{ kind: 'snow', heavySnow: true, season: 'winter', wind: 10, temp: -7 }, 'snow', '−7°', '#9cc4f0', [['man', 'winter', WARM, -35, { ...P.waveL, armR: HUG }, { eyes: 'happy', mouth: 'grin' }], ['woman', 'wWinter', WARM, 35, { ...P.waveR, armL: HUG }, { mouth: 'grin' }]]],
];
async function anyWeather() {
  const { st, sh, fx } = outdoor(), Y = OUT.y, n = 2 * BEAT, list = []; for (const [sky, icon, temp, tint, figs] of DAYS) list.push({ sky, icon, temp, tint, L: world(sky), figs: await Promise.all(figs.map(async q => [await model(q[0], q[1], q[2]), ...q])) });
  return { step(i) { list[Math.min(3, Math.floor(i / 2 / n))].L.step(); }, draw(G, f, F) {
    const q = list[Math.min(3, Math.floor(f / n))], t = f - n * list.indexOf(q), kick = Math.exp(-t * 0.5), cam = new Cam(G, { z: 1.04 + 0.05 * kick + 0.04 * ramp(t, 0, n), cx: 540, cy: 900 }), sway = Math.sin(F * Math.PI / BEAT), windy = q.sky.wind > 30; land(cam, q.L); if (q.icon === 'sun') rays(G, ...cam.at(...OUT.sun, 0.62), F / FPS, 0.55, 1500);
    const jump = add(hop(t - 1, 9, 6), hop(t - BEAT - 1, 9, 6)), g0 = sh.clear(), figs = q.figs.map(([m, who, , , x, pose, fc], i) => { const s = i ? -1 : 1, two = q.figs.length > 1, wave = two && i ? { armR: { to: [sway * 9, 0, 0] } } : two ? { armL: { to: [sway * -9, 0, 0] } } : pose === P.tada ? { armL: { to: [sway * -5, 0, 0] }, armR: { to: [sway * 5, 0, 0] } } : {}; shadow(g0, CX + x, Y, 30 + (jump.y || 0) * 0.6, 0.28);
      return { model: m, pose: add(add(add(play([[0, blend(P.rest, pose, 0.45, who)], [0, pose, 9]], t, who), windy ? { roll: 2.4 + Math.sin(F * 0.6), head: { tilt: -3 + 1.5 * Math.sin(F * 0.8) } } : { spine: { lean: sway * 2 * s }, head: { tilt: -sway * 3 * s } }), wave), { ...jump, tail: [6 + 8 * Math.abs(sway), sway * 8], pom: [0, sway * 9] }), x: CX + x, y: Y, face: face(who, { ...fc, eyes: blink(F, fc.eyes || 'open') }), light: q.icon === 'rain' ? [120, 150, 190, 0.08] : null, rim: { d: [0.62, -0.78], c: q.icon === 'sun' ? [255, 240, 190] : [232, 240, 250], k: 0.42 } }; }); cam.put(sh.cv);
    if (figs.length === 1) put(cam, st, figs); else { const y = jump.y || 0; cam.put(st.draw(figs.map(q => ({ ...q, pose: { ...q.pose, y: 0 } }))), { y: y * 5 }); }
    const g = fx.clear(); for (const [, , , , x] of q.figs) puff(g, CX + x, Y - 1, t - 10, { n: 8, size: 4, life: 10, seed: q.temp.length, c: q.sky.season === 'winter' ? undefined : q.icon === 'rain' ? ['#d6ecfb', '#9cc4e2', '#6d9cc4'] : DUST }); if (q.icon === 'snow') for (const [i, , , , x] of q.figs) steam(g, CX + x + 6, Y - 214, (t + (x > 0 ? 6 : 0)) % 17, { n: 4, life: 15, dx: 10, dy: -6, size: 5, a: 0.7, seed: 3 }); cam.put(fx.cv);
    near(cam, q.L); grade(G, q.tint, 0.2); bloom(G, 0.34); flash(G, 0.5 * Math.exp(-t * 0.7)); vignette(G, 0.4); chip(G, { x: 540, y: 228, kind: q.icon, temp: q.temp, cell: 6, t: t - 1 }); caption(G, [['ნებისმიერ', 0], ['ამინდში', 4, PAL.sun]], { y: 420, size: 82, t: f + 1 });
  } };
}

// ---------- 14. საღამო ორივესთან ერთად; კამერა გარდერობის ფანჯრიდან გამოდის და ლოგო ჩნდება ----------
// ბოლო კადრის ფონი: თბილი ნათება, ნელი სხივები და ამინდის პატარა ხატულები, რომლებიც ნელა ჩამოცურავს
function backdrop(G, F, a, cy) {
  if (a <= 0) return; G.save(); G.globalAlpha = a; const q = G.createRadialGradient(540, cy, 60, 540, cy, 1250); q.addColorStop(0, 'rgba(255,206,128,.46)'); q.addColorStop(0.3, 'rgba(190,176,140,.24)'); q.addColorStop(0.62, 'rgba(36,58,80,.1)'); q.addColorStop(1, 'rgba(10,14,30,.62)'); G.fillStyle = q; G.fillRect(0, 0, W, H); G.restore();
  rays(G, 540, cy, F / FPS * 0.8, 0.34 * a, 1250); G.save(); G.imageSmoothingEnabled = true;
  ['sun', 'rain', 'snow', 'partly', 'wind', 'fog'].forEach((k, i, all) => { for (let j = 0; j < 3; j++) { const n = i + j * all.length, z = 4.4 + hash(n, 1) * 2.6, x = 90 + ((n * 5) % 18) * 53 + 26 * Math.sin(F * 0.018 + n), y = (hash(n, 2) * 700 + j * 760 + F * (0.9 + z * 0.16)) % 2280 - 160; G.globalAlpha = a * (0.16 + 0.05 * (z - 4)); G.setTransform(1, 0, 0, 1, x, y); G.rotate(0.22 * Math.sin(F * 0.02 + n * 2)); G.drawImage(sign(k), -8 * z, -8 * z, 16 * z, 16 * z); } });
  G.restore();
}
// რბილი ჩრდილი იატაკზე
function pool(G, x, y, rx, ry, a) { G.save(); G.translate(x, y); G.scale(1, ry / rx); const q = G.createRadialGradient(0, 0, 0, 0, 0, rx); q.addColorStop(0, `rgba(12,16,30,${a})`); q.addColorStop(0.6, `rgba(12,16,30,${a * 0.6})`); q.addColorStop(1, 'rgba(12,16,30,0)'); G.fillStyle = q; G.fillRect(-rx, -rx, 2 * rx, 2 * rx); G.restore(); }
async function ending() {
  const BW = 460, BH = 460, Z = 5, L = world({ kind: 'clear', season: 'summer', phase: 'dusk', wind: 6, temp: 22, W: BW, H: BH }), st = new Stage(BW, BH), man = await model('man', 'evening'), wom = await model('woman', 'wSpring'), red = await model('man', 'winter', WARM), tee = await model('man', 'summer'), logo = await loadLogo();
  const gy = Math.round(BH * 0.925), EX = 60, [cells, g] = mk(BW, BH + EX), [big, bg] = mk(BW * Z, (BH + EX) * Z), small = new Stage(130, 276), [cc, cg] = mk(64, 60), ZOOM = 32, SET = LOGO_AT, WARM_L = [255, 150, 90, 0.1];
  const scene = { cv: big, x: BW * Z / 2, y: (gy - 355 + 192) * Z }, waveArm = s => ({ to: [s * -9, 0, 0] });
  return { step(i) { if (i < 140) L.step(); }, draw(G, f, F) {
    const sway = Math.sin(F * Math.PI / BEAT), k = EASE.io(ramp(f, ZOOM, SET)) ** 0.92, t = f - SET;
    if (k < 1) {
      const j = hop(f - 1, 10, 9), rim = { d: [0.3, -0.9], c: [255, 206, 140], k: 0.5 }; g.drawImage(L.back, 0, 0); shadow(g, BW / 2 - 37, gy, 28, 0.3); shadow(g, BW / 2 + 37, gy, 24, 0.3);
      const pm = add(add(add(play([[0, blend(P.rest, P.waveL, 0.5)], [0, P.waveL, 9]], f), { armL: waveArm(sway), spine: { lean: sway * 1.5 }, head: { tilt: sway * 2 } }), j), breathe(F)), pw = add(add(play([[0, blend(P.rest, P.waveR, 0.5, 'woman')], [0, P.waveR, 9]], f, 'woman'), { armR: waveArm(-sway), spine: { lean: sway * 1.5 }, head: { tilt: sway * 2 } }), hop(f - 3, 10, 8));
      g.drawImage(st.draw([{ model: man, pose: { ...pm, armR: HUG }, x: BW / 2 - 37, y: gy, face: face('man', { eyes: f % 40 > 28 ? 'happy' : 'open', mouth: 'grin' }), light: WARM_L, rim }, { model: wom, pose: { ...pw, armL: HUG }, x: BW / 2 + 37, y: gy, face: face('woman', { eyes: f % 44 > 34 ? 'happy' : 'open', mouth: 'grin' }), light: WARM_L, rim }]), 0, 0); g.drawImage(L.front, 0, 0);
      g.save(); g.translate(0, BH * 2); g.scale(1, -1); g.drawImage(cells, 0, BH - EX, BW, EX, 0, BH - EX, BW, EX); g.restore(); // მიწა ქვემოთ სარკისებურად გრძელდება, რომ მრგვალი ფანჯარა ბოლომდე შეივსოს
      bg.drawImage(cells, 0, 0, big.width, big.height);
      if (k <= 0) { const z = 1 + 0.03 * Math.exp(-f * 0.4); G.save(); G.translate(W / 2, H / 2); G.scale(z, z); G.imageSmoothingEnabled = z > 1.0005; G.drawImage(big, -scene.x, -scene.y); G.restore(); bloom(G, 0.4); vignette(G, 0.4 * (1 - ramp(f, ZOOM - 8, ZOOM))); flash(G, 0.4 * Math.exp(-f * 0.6)); return; }
    }
    const up = 84, bounce = t >= 0 && t < 10 ? Math.sin(t / 10 * Math.PI) * 10 * (1 - t / 10) : 0; logoZoom(G, logo, k < 1 ? scene : null, k, { cy: 700 - up + bounce, behind: () => { backdrop(G, F, ramp(k, 0.72, 1), 760 - up); if (t >= 0) pool(G, 540, 1032 - up, 330 + 190 * EASE.out(ramp(t, 12, 26)), 40, 0.55 * ramp(t, 0, 6)); } }); if (k < 0.35) bloom(G, 0.4 * (1 - k / 0.35));
    if (t < 0) return;
    const pop = (at, x, who, m, pose) => { const q = f - at; if (q < 0) return; const e = EASE.back(ramp(q, 0, 11)), c = small.draw([{ model: m, pose: add(add(play([[0, blend(P.rest, pose, 0.3, who)], [3, pose, 10]], q, who), pose === P.waveL ? { armL: waveArm(sway) } : { armR: waveArm(-sway) }), { spine: { lean: sway }, head: { tilt: sway * 2 }, tail: [4, sway * 6], pom: [0, sway * 8] }), x: 65, y: 270, face: face(who, { eyes: q > 9 && q < 24 ? 'happy' : blink(F), mouth: 'grin' }) }]); G.imageSmoothingEnabled = false; G.drawImage(c, x - 195 + Math.round((1 - e) * (x < 540 ? -420 : 420)), 1030 - up - 810 - Math.round(60 * Math.sin(clamp(q / 11) * Math.PI)), 390, 828); };
    pop(SET + 14, 188, 'man', tee, P.waveL); pop(SET + 18, 892, 'woman', wom, P.waveR);
    if (t >= 26) { cg.clearRect(0, 0, 64, 60); drawCat(cg, 30, 40, F / FPS, { look: 1, blink: t % 40 < 4 }); G.imageSmoothingEnabled = false; G.drawImage(cc, 480 - 120, 392 - up - 164 + Math.round(44 * (1 - EASE.back(ramp(t, 26, 36)))), 256, 240); }
    G.fillStyle = PAL.bg; caption(G, [['გარდარი', 0]], { y: 1210 - up, size: 157, t: t + 1, flat: true }); caption(G, [['დარია', 15, '#ffd98a'], ['თუ', 18, '#ffd98a'], ['ავდარი,', 20, '#ffd98a'], '\n', ['შენ', 30, '#ffd98a'], ['ჩაგაცმევს', 33, '#ffd98a'], ['გარდარი!', 37, PAL.sun]], { y: 1318 - up, size: 82, lead: 1.17, t, weight: 800, flat: true });
    const q = t - CTA_AT; button(G, { x: 540, y: 1458, text: SITE || 'სცადე შენც', t: q, beat: q > 10 ? Math.exp(-(q % BEAT) * 0.28) : 0, shine: ramp(q, 12, 28) }); void red;
  } };
}

// [პირველი კადრი, ფუნქცია]
export const SHOTS = Object.entries({ wake: closeUp, cold: coldWindow, dress: dressWarm, walk: morning, noon: timeLapse, regret, run: runHome, ask: askPhone, weather: phoneWeather, clothes: phoneClothes, tap, ready: dressed, days: anyWeather, end: ending }).map(([name, shot]) => [START[name] * BEAT, shot]);

const made = new Map(), pos = {};
// F კადრის დახატვა G ტილოზე (F ნახევრებითაც მოდის). კადრები რიგრიგობით უნდა მოდიოდეს; გამოტოვებულზე მხოლოდ დრო გადის
export async function frame(G, F) {
  const n = SHOTS.findLastIndex(s => F >= s[0]), f = F - SHOTS[n][0], i = Math.round(f * 2);
  if (!made.has(n) || pos[n] > i + 1) { made.clear(); made.set(n, await SHOTS[n][1]()); pos[n] = 0; }
  const s = made.get(n); while (pos[n] <= i) { s.step(pos[n]); pos[n]++; }
  G.setTransform(1, 0, 0, 1, 0, 0); G.globalAlpha = 1; G.globalCompositeOperation = 'source-over'; G.imageSmoothingEnabled = false; G.fillStyle = '#000'; G.fillRect(0, 0, W, H); s.draw(G, f, F);
}
export const ready = loadFonts;
void whirl;
