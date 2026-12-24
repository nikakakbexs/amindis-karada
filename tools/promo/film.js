// გარდარის სარეკლამო ვიდეო: 20 წამი, 1080x1920, 30 კადრი წამში, 150 დარტყმა წუთში (1 დარტყმა = 12 კადრი).
// თითო კადრი (shot) თავის პიქსელურ ბადეზე იხატება და მთელი რიცხვით იზრდება; წარწერები გლუვი შრიფტითაა.
import { mountLandscape } from '/landscape.js';
import { makeModel, face, Stage } from './rig.js';
import { P, play, add, blend, breathe, shiver, hop, run, EASE } from './poses.js';
import { wardrobe } from './looks.js';
import { buildRoom, drawCat } from './room.js';
import { Closet } from './closet.js';
import { finger, phoneBody, SCREEN } from './phone.js';
import { PAL, loadFonts, loadLogo, caption, chip, logoZoom, spring } from './card.js';

export const W = 1080, H = 1920, FPS = 30, BEAT = 12, LEN = 600;
export const SITE = ''; // საიტის მისამართი ბოლო კადრისთვის: ჩაიწერება დომენის ყიდვის მერე, მაგ. 'gardari.ge'

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ramp = (f, a, b) => clamp((f - a) / (b - a)), ss = (f, a, b) => EASE.io(ramp(f, a, b));
const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: false }); g.imageSmoothingEnabled = false; return [c, g]; };

// ---------- საერთო: მოდელები, პეიზაჟი, ოთახი ----------
const once = new Map(), memo = (k, f) => { if (!once.has(k)) once.set(k, f()); return once.get(k); };
const clothes = () => memo('clothes', wardrobe);
const model = (who, look, phone) => memo(`${who}-${look}-${phone}`, async () => makeModel(who, look ? (await clothes())[look] : [], { phone }));
// პეიზაჟი საიტიდან; დრო კადრებით მიდის, ამიტომ ყოველთვის ერთნაირი გამოდის
function world(o) {
  const L = mountLandscape(document.createElement('div'), { film: true, noBreath: true, W: 216, H: 384, now: Date.UTC(2026, 11, 24), phase: 'day', wind: 8, ...o });
  let n = 0; const step = () => { L.draw(n / FPS + 2, 1 / FPS); n++; };
  for (let i = 0; i < 40; i++) step();
  return { back: L.back, front: L.front, step };
}
const SNOWY = { kind: 'snow', heavySnow: true, season: 'winter', wind: 12, temp: -7 };

// ---------- პატარა ეფექტები (უჯრებში) ----------
function shadow(g, x, y, rx, a = 0.34) { g.fillStyle = `rgba(22,16,38,${a})`; for (let j = -4; j <= 4; j++) { const w = Math.round(rx * Math.sqrt(1 - (j / 4.6) ** 2)); g.fillRect(Math.round(x - w), Math.round(y + j), w * 2, 1); } }
// ოთხქიმიანი ვარსკვლავი; k 0..1: ჩნდება და ქრება
function star(g, x, y, r, k, c = '#fff6cf') { const s = Math.round(r * Math.sin(clamp(k) * Math.PI)); if (s <= 0) return; g.fillStyle = c; g.fillRect(x - s, y, s * 2 + 1, 1); g.fillRect(x, y - s, 1, s * 2 + 1); const q = Math.floor(s / 2.4); if (q) g.fillRect(x - q, y - q, q * 2 + 1, q * 2 + 1); g.fillStyle = '#ffffff'; if (q > 1) g.fillRect(x - q + 1, y - q + 1, q * 2 - 1, q * 2 - 1); }
// თოვლის ან მტვრის ღრუბელი: t კადრი
function puff(g, x, y, t, { n = 9, dir = 0, c = ['#ffffff', '#dce8f4', '#b4c8de'], size = 6, life = 13, seed = 0 } = {}) {
  if (t < 0 || t > life) return; const k = t / life;
  for (let i = 0; i < n; i++) { const a = hash(i, seed) * 6.28, d = (4 + hash(i, seed, 2) * 13) * EASE.out(k), px = x + Math.cos(a) * d + dir * 16 * EASE.out(k), py = y - Math.abs(Math.sin(a)) * d * 0.75 - 3 * k, r = size * (0.5 + hash(i, seed, 3) * 0.6) * (1 - k ** 2); for (let j = Math.ceil(-r); j <= r; j++) { const w = Math.round(Math.sqrt(Math.max(0, r * r - j * j))); if (!w) continue; g.fillStyle = c[j < -r * 0.2 ? 0 : j < r * 0.45 ? 1 : 2]; g.fillRect(Math.round(px - w), Math.round(py + j), w * 2, 1); } }
}
// ტრიალის ზოლები სხეულის გარშემო; half: -1 უკანა ნახევარი, 1 წინა
function whirl(g, x, y, k, half, cols) {
  if (k <= 0 || k >= 1) return; const a = Math.sin(k * Math.PI);
  for (let i = 0; i < 16; i++) {
    const yy = y - 12 - i * 13, rx = 30 + 14 * Math.sin(i * 1.7) + 8 * a, ph = i * 1.9 + k * 13; g.fillStyle = cols[i % cols.length];
    for (let q = 0; q < 34; q++) { const t = ph + q * 0.05, s = Math.sin(t); if ((s > 0 ? 1 : -1) !== half || hash(i, q) > a * 1.15) continue; g.fillRect(Math.round(x + Math.cos(t) * rx), Math.round(yy + s * 7), 3, q > 24 ? 1 : 2); }
  }
}
const BULB = ['....yyyyy....', '..yymmyyyyy..', '.yymmyyyyyyy.', '.ymmyyyyyyyy.', 'yymyyyyyyyyyy', 'yymyyyyyyyyyy', 'yyyyyyyyyyyyy', '.yyyyoyoyyyy.', '.yyyyoyoyyyo.', '..yyyoyoyyo..', '...yyoyoyo...', '....ggggg....', '....GGGGG....', '....ggggg....', '.....GGG.....'];
function bulb(g, x, y, t) {
  if (t < 0) return; const k = spring(t, 7, 2.6), c = { y: '#ffd84d', m: '#fff8dc', o: '#f0a02c', g: '#cfd6dd', G: '#8d99a6' }, Y = Math.round(y + (1 - k) * 12);
  for (let i = 0; i < 9; i++) { const a = -Math.PI + (i / 8) * Math.PI, r0 = 11 + (t % 8 < 4 ? 1 : 0), r1 = r0 + 4 * clamp(t / 6); for (let r = r0; r <= r1; r++) { g.fillStyle = '#fff2b0'; g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(Y - 7 + Math.sin(a) * r), 1, 1); } }
  const px = []; BULB.forEach((r, j) => [...r].forEach((q, i) => { if (c[q]) px.push([x - 6 + i, Y - 14 + j, c[q]]); }));
  g.fillStyle = PAL.ink; for (const [a, b] of px) g.fillRect(a - 1, b - 1, 3, 3); for (const [a, b, q] of px) { g.fillStyle = q; g.fillRect(a, b, 1, 1); }
}
const sayWhat = (g, f) => caption(g, [['დილაა.', 1], '\n', ['რა', 26, PAL.sun], ['ჩავიცვა?', 28, PAL.sun]], { y: 334, size: 118, t: f, out: 82, lead: 1.16 });

// ---------- კადრები ----------
// 1ა. გარდერობის შიგნიდან: კარი იღება, ნამძინარევი კაცუნა ტანსაცმელს აქეთ-იქით წევს
async function closeUp() {
  const w = 108, h = 192, Z = 10, [cv, g] = mk(w, h), [fg, fgx] = mk(w, h), room = buildRoom(w, h, { k: 0.72, cx: 44, footY: 262 }), L = world({ ...SNOWY, W: 70, H: 120 }), man = await model('man'), st = new Stage(w, h);
  const cl = new Closet(w, h, { rail: 7, left: [['#c8302c', 30, 134, 'puffer', 2], ['#f0c022', 24, 150, 'parka', 22]], right: [['#2f5d46', 30, 176, 'coat', 107], ['#ef6a50', 22, 84, 'tee', 88]] });
  const keys = [[0, blend(P.rest, P.reach, 0.6)], [8, P.reach, 5, 'out'], [13, P.part, 8]];
  return { step: L.step, draw(G, f) {
    g.drawImage(L.back, room.win.x0 - 4, room.win.y0 - 16); g.drawImage(L.front, room.win.x0 - 4, room.win.y0 - 16); g.drawImage(room.cv, 0, 0); g.drawImage(room.front, 0, 0);
    const open = 0.17 + 0.87 * EASE.io(ramp(f, -1, 11)) - 0.04 * ss(f, 11, 15), look = f < 23 ? 0 : f < 30 ? -1 : f < 36 ? 1 : f < 41 ? -1 : 0, yawn = f >= 5 && f < 20;
    g.fillStyle = `rgba(18,20,44,${0.16 + 0.3 * (1 - ramp(f, 0, 10))})`; g.fillRect(0, 0, w, h);
    const turn = { head: { turn: 13 * (f < 23 ? 0 : -EASE.io(ramp(f, 23, 26)) + 2 * EASE.io(ramp(f, 30, 33)) - 2 * EASE.io(ramp(f, 36, 39)) + EASE.io(ramp(f, 41, 44))), tilt: 3 + 5 * ss(f, 41, 47), nod: yawn ? 9 * Math.sin(ramp(f, 5, 20) * Math.PI) : 0 } };
    const fc = face('man', yawn ? { eyes: f < 7 || f > 17 ? 'sleepy' : 'shut', mouth: f < 7 || f > 17 ? 'flat' : 'o' } : f < 5 ? { eyes: 'sleepy', mouth: 'flat' } : f < 23 ? { eyes: f > 20 ? 'shut' : 'open', mouth: 'flat' } : { eyes: look < 0 ? 'left' : look > 0 ? 'right' : 'open', mouth: 'flat', brows: f >= 41 ? 'worry' : 'normal' });
    g.drawImage(st.draw([{ model: man, pose: add(add(play(keys, f), turn), breathe(f)), x: 54, y: 312, face: fc }]), 0, 0);
    cl.doors(g, clamp(open, 0, 1.04)); fgx.clearRect(0, 0, w, h); cl.clothes(fgx, f / FPS, 0.52 + 0.48 * EASE.back(ramp(f, 13, 23)), 0.16 + 0.5 * (1 - clamp(open))); g.drawImage(fg, 0, 0); cl.posts(g);
    G.drawImage(cv, 0, 0, w * Z, h * Z); sayWhat(G, f);
  } };
}

// ოთახი მთელი ტანით, გარდერობის შიგნიდან დანახული (1ბ, 2, 4ა, 5)
async function roomSet() {
  const w = 216, h = 384, [cv, g] = mk(w, h), [fg, fgx] = mk(w, h), room = buildRoom(), L = world({ ...SNOWY, W: 92, H: 160 }), st = new Stage(w, h);
  const cl = new Closet(w, h, { rail: 9, left: [['#c8302c', 34, 160, 'puffer', 0], ['#f0c022', 28, 186, 'parka', 25]], right: [['#2f5d46', 34, 206, 'coat', 217], ['#ef6a50', 26, 96, 'tee', 193]] }), all = { left: cl.left, right: cl.right };
  return { g, st, L, room, begin(f, cat = {}) {
    g.drawImage(L.back, room.win.x0 - 6, room.win.y0 - 20); g.drawImage(L.front, room.win.x0 - 6, room.win.y0 - 20); g.drawImage(room.cv, 0, 0); drawCat(g, room.X(78), room.sill, f / FPS, cat); g.drawImage(room.front, 0, 0);
  }, end(G, f, dy = 0, worn = '') { // worn: 'tee', 'red' = კაცუნას აცვია, ამიტომ საკიდზე აღარ ჰკიდია
    cl.left = all.left.filter((_, i) => i || worn !== 'red'); cl.right = all.right.filter((_, i) => !i || !worn);
    fgx.clearRect(0, 0, w, h); cl.clothes(fgx, f / FPS, 1, 0.16); g.drawImage(fg, 0, 0); cl.posts(g); G.drawImage(cv, 0, dy * 5, w * 5, h * 5);
  } };
}
const CX = 108, FY = 356;

// 1ბ. „რა ჩავიცვა?“, მერე იდეა
async function whatToWear() {
  const S = await roomSet(), man = await model('man'), keys = [[0, P.part], [1, P.shrug, 8], [20, P.think, 9], [34, P.idea, 7]];
  return { step: S.L.step, draw(G, f, F) {
    S.begin(F, { look: f >= 38 ? 1 : 0 }); shadow(S.g, CX, FY, 30);
    const tilt = { head: { tilt: f < 20 ? -14 * ss(f, 9, 14) : 0 } }, fc = f < 20 ? { brows: 'worry', mouth: 'sad', eyes: f > 9 ? 'left' : 'open' } : f < 34 ? { eyes: f < 27 ? 'down' : 'right', mouth: 'flat' } : { eyes: 'wide', brows: 'up', mouth: f > 38 ? 'grin' : 'o' };
    S.g.drawImage(S.st.draw([{ model: man, pose: add(add(add(play(keys, f), tilt), breathe(F)), hop(f - 34, 7, 5)), x: CX, y: FY, face: face('man', fc) }]), 0, 0);
    bulb(S.g, CX + 2, 95, f - 35); S.end(G, F); sayWhat(G, F);
  } };
}

// 2. მაისური: დატრიალდა და ჩაიცვა, მერე ამაყად გარბის
async function justTee() {
  const S = await roomSet(), nude = await model('man'), tee = await model('man', 'summer'), keys = [[0, P.idea], [1, P.rest, 5, 'io'], [8, P.hips, 8]];
  return { step: S.L.step, draw(G, f, F) {
    const go = f - 33, k = ramp(f, 0, 11), yaw = 720 * (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2), look = f < 33 ? 1 : f < 38 ? 0 : 1;
    S.begin(F, { look, blink: f >= 43 && f < 46 }); const x = CX + (go > 0 ? 1.1 * go ** 2 + 3 * go : go > -5 ? -5 * Math.sin((go + 5) / 5 * Math.PI) : 0), cols = ['#fff6da', '#ff9a80', '#ffffff', '#ffd84d'];
    if (x < 300) shadow(S.g, x, FY, 30 + 6 * Math.sin(k * Math.PI)); whirl(S.g, CX, FY, k, -1, cols);
    let pose = f < 33 ? add(add(play(keys, f), { yaw }), breathe(F)) : go < 2 ? blend(P.hips, run(0, 1), 0.5 + 0.25 * go) : run(0.05 + go * 0.105, 1); pose = f < 12 ? { ...pose, sx: 1 - 0.05 * Math.sin(k * Math.PI) } : add(pose, hop(f - 11, 6, 4));
    const fc = f < 12 ? { mouth: 'grin' } : f < 20 ? { eyes: 'happy', mouth: 'grin' } : f < 30 ? { eyes: 'wink', mouth: 'grin' } : { mouth: 'grin' };
    if (x < 290) S.g.drawImage(S.st.draw([{ model: f < 5 ? nude : tee, pose, x, y: FY, face: face('man', fc) }]), 0, 0); whirl(S.g, CX, FY, k, 1, cols);
    if (f >= 11) for (const [i, a, b] of [[0, 62, 150], [1, 156, 128], [2, 148, 232], [3, 66, 250]]) star(S.g, a, b, 8, (f - 11 - i * 2) / 10); puff(S.g, CX - 12, FY - 2, go, { dir: -1, c: ['#efe3cf', '#d8c6a8', '#b29c7c'] }); puff(S.g, CX + 26, FY - 2, go - 4, { dir: -1, n: 6, seed: 4, c: ['#efe3cf', '#d8c6a8', '#b29c7c'] });
    S.end(G, F, 0, f < 5 ? '' : 'tee'); caption(G, [['მაისური', 9], '\n', ['მეყოფა!', 13, PAL.sun]], { y: 322, size: 120, t: f, out: 46 });
  } };
}

// 3ა. გარეთ: იგივე ამაყი პოზა, მაგრამ თოვს. სილურჯე ფეხებიდან ადის
async function outside() {
  const L = world({ ...SNOWY, wind: 18 }), [cv, g] = mk(216, 384), st = new Stage(216, 384), tee = await model('man', 'summer'), keys = [[0, P.hips], [30, blend(P.hips, P.hug, 0.35), 10], [39, P.hug, 7]];
  return { step: L.step, draw(G, f, F) {
    const lvl = 215 - 260 * EASE.io(ramp(f, 17, 43)), cold = y => clamp((y - lvl) / 10 + 0.5), sh = ss(f, 24, 42);
    g.drawImage(L.back, 0, 0); shadow(g, CX, 355, 30, 0.26);
    const fc = f < 10 ? { eyes: 'happy', mouth: 'grin' } : f < 17 ? { mouth: 'grin' } : f < 23 ? { eyes: 'left', mouth: 'flat' } : f < 28 ? { eyes: 'down', mouth: 'flat' } : f < 40 ? { eyes: 'wide', mouth: 'flat', brows: 'up' } : { eyes: 'wide', mouth: 'chatter' + (f >> 1 & 1), brows: 'worry' };
    g.drawImage(st.draw([{ model: tee, pose: add(add(add(play(keys, f), f < 18 ? breathe(F, 1.6) : {}), shiver(f, sh)), { head: { nod: f >= 23 && f < 30 ? 12 * Math.sin(ramp(f, 22, 30) * Math.PI) : 0 } }), x: CX, y: 355, face: face('man', fc), cold, snow: 0.72 * ramp(f, 6, 44) }]), 0, 0);
    g.drawImage(L.front, 0, 0); G.drawImage(cv, 0, 0, W, H); chip(G, { x: 540, y: 300, kind: 'snow', temp: '−7°', cell: 6, t: f - 9 });
  } };
}
// 3ბ. ახლოდან: გაყინული სახე
async function brrr() {
  const w = 108, h = 192, L = world({ ...SNOWY, wind: 26 }), [cv, g] = mk(w, h), st = new Stage(w, h), tee = await model('man', 'summer');
  return { step: L.step, draw(G, f) {
    const kick = f < 3 ? 3 - f : 0; g.drawImage(L.back, -54, -60);
    g.drawImage(st.draw([{ model: tee, pose: add(P.hug, shiver(f, 1.5)), x: 54, y: 302 + kick, face: face('man', { eyes: f % 14 < 9 ? 'squeeze' : 'wide', mouth: 'chatter' + (f >> 1 & 1), brows: 'worry' }), cold: 1, snow: 0.82 }]), 0, 0);
    g.globalAlpha = 0.8; g.drawImage(L.front, -54, -60); g.globalAlpha = 1; G.drawImage(cv, 0, 0, W, H); caption(G, [['ბრრრ!', 0, '#c8ecff']], { y: 468, size: 230, t: f + 2, shake: 9 });
  } };
}
// 3გ. უკან გარბის
async function runHome() {
  const L = world({ ...SNOWY, wind: 18 }), [cv, g] = mk(216, 384), st = new Stage(216, 384), tee = await model('man', 'summer');
  return { step: L.step, draw(G, f) {
    const go = f - 6, x = CX - (go > 0 ? 0.62 * go ** 2 + 3 * go : 0) + (go <= 0 ? 4 * Math.sin(ramp(f, 0, 6) * Math.PI) : 0); g.drawImage(L.back, 0, 0); shadow(g, x, 355, 28, 0.26);
    for (const [i, t] of [[0, 0], [1, 5], [2, 10], [3, 14]]) puff(g, CX - [0, 34, 92, 170][i] + 12, 353, go - t, { dir: 1, n: 11, size: 8, seed: i });
    const pose = go < 0 ? add(P.hug, shiver(f, 1.2)) : go < 3 ? blend(P.hug, run(0.02, -1), (go + 1) / 3) : run(0.02 + (go - 2) * 0.115, -1);
    if (x > -70) g.drawImage(st.draw([{ model: tee, pose, x, y: 355, face: face('man', { eyes: 'wide', mouth: go < 0 ? 'chatter' + (f >> 1 & 1) : 'shout', brows: 'worry' }), cold: 1, snow: 0.8 }]), 0, 0);
    g.drawImage(L.front, 0, 0); G.drawImage(cv, 0, 0, W, H);
  } };
}

// 4ა. სახლში: თოვლიანი, კანკალებს, ტელეფონს იღებს
async function askPhone() {
  const S = await roomSet(), tee = await model('man', 'summer', true), keys = [[0, P.hug], [8, P.phone, 7]];
  return { step: S.L.step, draw(G, f, F) {
    const k = EASE.out(ramp(f, 0, 8)), x = CX + 95 * (1 - k); S.begin(F, { look: 1 }); shadow(S.g, x, FY, 30);
    const pose = f < 6 ? blend(run(0.1 + f * 0.1, -1), { ...P.hug, yaw: 0 }, EASE.io(ramp(f, 1, 7))) : add(play(keys, f), shiver(f, 1.1));
    S.g.drawImage(S.st.draw([{ model: tee, pose, x, y: FY, face: face('man', { eyes: f < 9 ? 'squeeze' : 'down', mouth: 'chatter' + (f >> 1 & 1), brows: 'worry' }), cold: 1, snow: 0.78, hide: f < 9 ? part => part === 14 : null }]), 0, 0);
    puff(S.g, CX + 10, FY - 2, f - 2, { dir: -1, n: 12, size: 7 }); for (let i = 0; i < 7; i++) { const t = (f + i * 5) % 17, a = hash(i, 5) * 56 - 28; if (f > 6) { S.g.fillStyle = '#eef6ff'; S.g.fillRect(Math.round(CX + a), Math.round(180 + t * t * 0.55), 2, 2); } } // თოვლი სცვივა
    S.end(G, F, f < 3 ? 1 : 0, 'tee'); caption(G, [['ჰკითხე', 7], '\n', ['გარდარს', 10, PAL.sun]], { y: 332, size: 122, t: f });
  } };
}
const pics = (name, n) => memo('pics-' + name, () => Promise.all(Array.from({ length: n }, async (_, i) => { const im = new Image(); im.src = `/cap/${name}-${String(i).padStart(2, '0')}.png`; await im.decode(); return im; })));
// 4ბ. ტელეფონი: ეკრანზე საიტის ნამდვილი გვერდია
async function phoneShot() {
  const w = 180, h = 320, ui = await pics('a', 36), room = buildRoom(), body = phoneBody(w, h, 1);
  return { step() {}, draw(G, f) {
    G.imageSmoothingEnabled = false; const jit = f % 4 < 2 ? 0 : 1, up = (q, dx = 0, dy = 0) => G.drawImage(q, dx * 6, dy * 6, W, H), rise = Math.round(26 * (1 - EASE.back(ramp(f, -2, 7))));
    G.drawImage(room.cv, 40 + jit, 150, 90, 160, 0, 0, W, H); G.fillStyle = 'rgba(18,16,34,.55)'; G.fillRect(0, 0, W, H);
    up(body.back, jit, rise); up(body.body, jit, rise); G.drawImage(ui[Math.min(35, f)], (SCREEN.x + jit) * 6, (SCREEN.y + rise) * 6); up(body.front, jit, rise);
    const a = ramp(f, 11, 17), b = ramp(f, 19, 29), fx = 158 - 50 * EASE.out(a) - 4 * EASE.io(b), fy = 330 - 70 * EASE.out(a) - 74 * EASE.io(b) + 40 * ss(f, 30, 36); if (a > 0) up(finger(w, h, { x: fx, y: fy, k: 1.15, cold: 1, press: b > 0 && b < 1 ? 1 : 0 }), f % 3 ? 0 : 1);
    caption(G, [['ჰკითხე', -20], ['გარდარს', -20, PAL.sun]], { y: 366, size: 94, t: f });
  } };
}
// 4გ. ღილაკი ახლოდან: ერთი დაჭერა
async function tap() {
  const w = 135, h = 240, ui = await pics('b', 38), [cv, g] = mk(w, h), T = 12;
  return { step() {}, draw(G, f) {
    G.fillStyle = '#f6f1ea'; G.fillRect(0, 0, W, H); G.drawImage(ui[Math.min(37, f)], 0, -133 + Math.round(133 * ss(f, T + 5, T + 13))); g.clearRect(0, 0, w, h);
    const bx = 100, by = 173, t = f - T, k = EASE.out(ramp(f, -3, 7)), y = t < -2 ? 198 - 6 * k : t < 1 ? 192 - 15 * ((t + 3) / 3) : t < 5 ? 177 : 177 + 5 * (t - 4) ** 1.5, x = 104 + (y - 177) * 0.28;
    if (t >= 0 && t < 10) for (let r = 0; r < 2; r++) { const R = 9 + (t - r * 2.5) * 4.2; if (t < r * 2.5) continue; g.fillStyle = `rgba(255,${r ? 255 : 216},${r ? 255 : 77},${(1 - t / 10) * 0.95})`; for (let a = 0; a < 200; a++) g.fillRect(Math.round(bx + Math.cos(a / 200 * 6.283) * R), Math.round(by + Math.sin(a / 200 * 6.283) * R * 0.8), 2, 2); }
    G.drawImage(cv, 0, 0, W, H); if (y < 262) G.drawImage(finger(w, h, { x: x + (t < 0 && f % 3 === 0 ? 1 : 0), y, k: 1.9, cold: 1, press: t >= 0 && t < 5 ? 1 : 0 }), 0, 0, W, H);
    caption(G, [['ერთი', T], ['დაჭერა', T + 2, PAL.sun]], { y: 366, size: 116, t: f });
  } };
}

// 5. ტანსაცმელი პიქსელებად ცვივა, როგორც საიტზე, და კაცუნა თბილად არის
async function dressed() {
  const S = await roomSet(), it = (await clothes()).winter, tee = await model('man', 'summer'), red = await model('man', 'winter'), w = 216, h = 384;
  const pose = { ...P.rest, head: { nod: -9 }, armL: { to: [-38, 74, 6], pole: [-0.6, 0.3, -0.8] }, armR: { to: [-38, 74, 6], pole: [-0.6, 0.3, -0.8] }, legL: { lift: 2 }, legR: { lift: 2 } };
  const shot = (m, o = {}) => { S.st.draw([{ model: m, pose, x: CX, y: FY, face: face('man', { eyes: 'wide', mouth: 'o', brows: 'up' }), ...o }]); return S.st.out.slice(); };
  const base = shot(tee, { cold: 1, snow: 0.78 }), parts = []; let prev = base; const list = [[it[3]], [it[3], it[2]], [it[3], it[2], it[1]], it];
  for (const [n, items] of list.entries()) {
    const m = items === it ? red : await makeModel('man', items), now = shot(m, { cold: 1, snow: 0 }), start = n * 4.6;
    for (let i = 0; i < now.length; i++) if (now[i] !== prev[i]) { const y = i / w | 0, up = 1 - (y - 100) / 260; if (now[i] && (n === 3 || prev[i] !== now[i])) parts.push({ i, x: i % w, y, c: now[i], n, d: start + up * 5 + hash(i, 1) * 3.2, T: 6 + hash(i, 2) * 3.5, dx: (hash(i, 3) - 0.5) * 34, y0: -8 - hash(i, 4) * 150 }); else if (!now[i]) parts.push({ i, x: i % w, y, c: 0, n, d: start + up * 5 + 6, T: 1 }); }
    prev = now;
  }
  const warm = shot(red), buf = new ImageData(w, h), out = new Uint32Array(buf.data.buffer), [pc, pg] = mk(w, h), DONE = 24, keys = [[0, pose], [DONE, P.open, 6], [DONE + 15, P.hips, 8]];
  return { step: S.L.step, draw(G, f, F) {
    S.begin(F, { look: 1, blink: f >= DONE + 4 && f < DONE + 16 }); shadow(S.g, CX, FY, 30);
    if (f < DONE) {
      out.set(base); const warmK = ramp(f, 15, DONE);
      for (const p of parts) { const t = f + 1 - p.d; if (t >= p.T) out[p.i] = p.c; }
      if (warmK > 0) for (let i = 0; i < out.length; i++) if (out[i] && prev[i] && warm[i] !== prev[i] && out[i] === prev[i] && hash(i, 9) < warmK * 1.1) out[i] = warm[i];
      for (const p of parts) { const t = f + 1 - p.d; if (t <= 0 || t >= p.T || !p.c) continue; const k = t / p.T, y = Math.round(p.y0 + (p.y - p.y0) * k * k), x = Math.round(p.x + p.dx * (1 - k) ** 2); if (y >= 0 && x >= 0 && x < w) { out[y * w + x] = p.c; if (y > 0) out[(y - 1) * w + x] ||= p.c; } }
      pg.putImageData(buf, 0, 0); S.g.drawImage(pc, 0, 0);
    } else {
      const t = f - DONE; if (t < 12) { S.g.fillStyle = `rgba(255,236,180,${0.42 * (1 - t / 12)})`; S.g.fillRect(0, 0, w, h); }
      S.g.drawImage(S.st.draw([{ model: red, pose: add(add(play(keys, f), hop(t, 9, 8)), breathe(F)), x: CX, y: FY, face: face('man', t < 14 ? { eyes: 'happy', mouth: 'grin' } : { mouth: 'grin' }) }]), 0, 0);
      [[46, 210], [170, 196], [58, 128], [160, 122], [40, 290], [176, 286], [108, 92]].forEach(([a, b], i) => star(S.g, a + Math.round((a - CX) * 0.1 * EASE.out(ramp(t, 0, 14))), b - Math.round(t * 0.3), 7 + (i % 3) * 3, (t - (i % 4)) / 14, i % 2 ? '#ffd84d' : '#fff6cf'));
    }
    S.end(G, F, f === DONE ? 2 : f === DONE + 1 ? -1 : 0, f < 14 ? 'tee' : 'red'); caption(G, [['და', DONE - 2], ['მზად', DONE - 1], '\n', ['ხარ!', DONE + 2, PAL.sun]], { y: 308, size: 120, t: f });
    if (f < 5) caption(G, [['ერთი', -20], ['დაჭერა', -20, PAL.sun]], { y: 366, size: 116, t: f });
  } };
}

// 6. ნებისმიერ ამინდში: გმირი თავის ადგილზე დგას, იცვლება ამინდი და ტანსაცმელი
const DAYS = [ // [კადრები, ვინ, ტანსაცმელი, ამინდი, ხატულა, ტემპერატურა, პოზა, სახე]
  [24, 'man', 'winter', SNOWY, 'snow', '−7°', P.hips, { eyes: 'happy', mouth: 'grin' }],
  [24, 'man', 'rain', { kind: 'rain', season: 'autumn', wind: 16, temp: 9 }, 'rain', '+9°', P.catch, { mouth: 'grin' }],
  [12, 'man', 'autumn', { kind: 'partly', season: 'autumn', wind: 34, temp: 13 }, 'wind', '+13°', P.pockets, { mouth: 'smile' }],
  [12, 'man', 'summer', { kind: 'clear', season: 'summer', wind: 6, temp: 29 }, 'sun', '+29°', P.tada, { eyes: 'happy', mouth: 'grin' }],
  [12, 'woman', 'wSpring', { kind: 'partly', season: 'spring', wind: 8, temp: 20 }, 'bloom', '+20°', P.waveR, { mouth: 'grin' }],
  [12, 'woman', 'wWinter', { kind: 'snow', season: 'winter', phase: 'night', wind: 6, temp: -4 }, 'moon', '−4°', P.waveL, { eyes: 'happy', mouth: 'grin' }],
];
async function anyWeather() {
  const [cv, g] = mk(216, 384), st = new Stage(216, 384); let at = 0; const list = [];
  for (const [n, who, look, sky, icon, temp, pose, fc] of DAYS) { list.push({ at, n, who, L: world(sky), m: await model(who, look), icon, temp, pose, fc, sky }); at += n; }
  const cur = f => list.findLast(q => f >= q.at);
  return { step(f) { cur(f).L.step(); }, draw(G, f, F) {
    const q = cur(f), t = f - q.at, sway = Math.sin(F * Math.PI / 12), kick = t === 0 ? 2 : t === 1 ? -1 : 0; g.drawImage(q.L.back, 0, 0);
    const jump = add(hop(t + 3, 8, 9), hop(t - 12, 8, 7)); shadow(g, CX, 355, 30 + (jump.y || 0) * 0.6, 0.28);
    const lean = q.sky.wind > 30 ? { roll: 3 + Math.sin(F * 0.9), head: { tilt: -4 } } : { spine: { lean: sway * 2 }, head: { tilt: -sway * 3 } }, wave = q.pose === P.waveR ? { armR: { to: [sway * -9, 0, 0] } } : q.pose === P.waveL ? { armL: { to: [sway * -9, 0, 0] } } : {};
    g.drawImage(st.draw([{ model: q.m, pose: add(add(add(play([[0, blend(P.rest, q.pose, 0.55, q.who)], [0, q.pose, 6]], t, q.who), lean), wave), jump), x: CX, y: 355, face: face(q.who, q.fc), light: q.sky.phase === 'night' ? [24, 34, 84, 0.24] : null }]), 0, 0);
    puff(g, CX, 354, t - 5, { n: 8, size: 4, life: 9, seed: q.at, c: q.sky.season === 'winter' ? undefined : q.sky.kind === 'rain' ? ['#d6ecfb', '#9cc4e2', '#6d9cc4'] : ['#f1e6cc', '#d8c7a0', '#b49f78'] });
    g.drawImage(q.L.front, 0, 0); G.drawImage(cv, 0, kick * 5, W, H); if (kick > 0) G.drawImage(cv, 0, 0, 216, 1, 0, 0, W, kick * 5);
    caption(G, [['ნებისმიერ', 0], ['ამინდში', 2, PAL.sun]], { y: 302, size: 86, t: F - 384 + 2 }); chip(G, { x: 540, y: 338, kind: q.icon, temp: q.temp, t });
  } };
}

// 7. საღამო ორივესთან ერთად, კამერა გარდერობის ფანჯრიდან გამოდის და ლოგო ჩნდება
async function ending() {
  const BW = 460, BH = 460, Z = 5, L = world({ kind: 'clear', season: 'summer', phase: 'dusk', wind: 6, temp: 22, W: BW, H: BH }), st = new Stage(BW, BH), man = await model('man', 'evening'), wom = await model('woman', 'wSpring'), red = await model('man', 'winter'), logo = await loadLogo();
  const gy = Math.round(BH * 0.925), EX = 60, [cells, g] = mk(BW, BH + EX), [big, bg] = mk(BW * Z, (BH + EX) * Z), small = new Stage(120, 262), [cc, cg] = mk(64, 60), ZOOM = 26, SET = 48, WARM = [255, 150, 90, 0.1];
  const scene = { cv: big, x: BW * Z / 2, y: (gy - 355 + 192) * Z }, waveArm = s => ({ to: [s * -9, 0, 0] });
  return { step: L.step, draw(G, f, F) {
    const sway = Math.sin(F * Math.PI / 12), k = EASE.io(ramp(f, ZOOM, SET)) ** 0.92, t = f - SET;
    if (k < 1) {
      const j = hop(f + 3, 8, 9); g.drawImage(L.back, 0, 0); shadow(g, BW / 2 - 37, gy, 28, 0.3); shadow(g, BW / 2 + 37, gy, 24, 0.3);
      const pm = add(add(add(play([[0, blend(P.rest, P.waveL, 0.5)], [0, P.waveL, 6]], f), { armL: waveArm(sway), spine: { lean: sway * 1.5 }, head: { tilt: sway * 2 } }), j), breathe(F)), pw = add(add(play([[0, blend(P.rest, P.waveR, 0.5, 'woman')], [0, P.waveR, 6]], f, 'woman'), { armR: waveArm(-sway), spine: { lean: sway * 1.5 }, head: { tilt: sway * 2 } }), hop(f + 1, 8, 8));
      g.drawImage(st.draw([{ model: man, pose: { ...pm, armR: { to: [-12, 74, -12], pole: [-1, 0.2, -0.4] } }, x: BW / 2 - 37, y: gy, face: face('man', { eyes: f % 40 > 30 ? 'happy' : 'open', mouth: 'grin' }), light: WARM }, { model: wom, pose: { ...pw, armL: { to: [-12, 72, -12], pole: [-1, 0.2, -0.4] } }, x: BW / 2 + 37, y: gy, face: face('woman', { mouth: 'grin' }), light: WARM }]), 0, 0); g.drawImage(L.front, 0, 0);
      g.save(); g.translate(0, BH * 2); g.scale(1, -1); g.drawImage(cells, 0, BH - EX, BW, EX, 0, BH - EX, BW, EX); g.restore(); // მიწა ქვემოთ სარკისებურად გრძელდება, რომ მრგვალი ფანჯარა ბოლომდე შეივსოს
      bg.drawImage(cells, 0, 0, big.width, big.height);
      if (k <= 0) { G.drawImage(big, W / 2 - scene.x, H / 2 - scene.y); return; }
    }
    const up = SITE ? 70 : 0, bounce = t >= 0 && t < 8 ? Math.sin(t / 8 * Math.PI) * 10 * (1 - t / 8) : 0; logoZoom(G, logo, k < 1 ? scene : null, k, { cy: 700 - up + bounce });
    const pop = (at, x, who, m, pose) => { const q = f - at; if (q < 0) return; G.imageSmoothingEnabled = false; const c = small.draw([{ model: m, pose: add(add(play([[0, blend(P.rest, pose, 0.3, who)], [2, pose, 8]], q, who), pose === P.waveL ? { armL: waveArm(sway) } : { armR: waveArm(-sway) }), { spine: { lean: sway }, head: { tilt: sway * 2 } }), x: 60, y: 256, face: face(who, { eyes: q > 6 && q < 18 ? 'happy' : 'open', mouth: 'grin' }) }]), e = EASE.back(ramp(q, 0, 8)); G.drawImage(c, x - 180 + Math.round((1 - e) * (x < 540 ? -420 : 420)), 1030 - up - 768 - Math.round(60 * Math.sin(clamp(q / 8) * Math.PI) / 3) * 3, 360, 786); };
    if (t >= 0) {
      pop(SET + 12, 186, 'man', red, P.waveL); pop(SET + 15, 894, 'woman', wom, P.waveR);
      if (t >= 20) { cg.clearRect(0, 0, 64, 60); drawCat(cg, 30, 40, F / FPS, { look: 1, blink: t % 26 < 3 }); G.imageSmoothingEnabled = false; G.drawImage(cc, 480 - 120, 392 - up - 164 + Math.round(44 * (1 - EASE.back(ramp(t, 20, 28))) / 4) * 4, 256, 240); }
      G.fillStyle = PAL.bg; caption(G, [['გარდარი', 0]], { y: 1210 - up, size: 157, t: t + 1, flat: true }); caption(G, [['შენი', 9, '#ffd98a'], ['გარდერობი,', 11, '#ffd98a'], '\n', ['დღევანდელი', 14, '#ffd98a'], ['ამინდით', 16, '#ffd98a']], { y: 1318 - up, size: 64, lead: 1.24, t, weight: 700, flat: true });
      if (SITE && t >= 24) caption(G, [[SITE, 24, '#ffffff']], { y: 1490, size: 84, t, flat: true });
    }
  } };
}

// [პირველი კადრი, ფუნქცია]
export const SHOTS = [[0, closeUp], [48, whatToWear], [96, justTee], [144, outside], [192, brrr], [216, runHome], [240, askPhone], [264, phoneShot], [300, tap], [336, dressed], [384, anyWeather], [480, ending]];

const made = new Map(); let pos = {};
// F კადრის დახატვა G ტილოზე. კადრები რიგრიგობით უნდა მოდიოდეს; გამოტოვებულზე მხოლოდ დრო გადის
export async function frame(G, F) {
  const n = SHOTS.findLastIndex(s => F >= s[0]), f = F - SHOTS[n][0];
  if (!made.has(n) || pos[n] > f) { made.delete(n - 1); made.set(n, await SHOTS[n][1]()); pos[n] = 0; }
  const s = made.get(n); while (pos[n] <= f) { s.step(pos[n]); pos[n]++; }
  G.setTransform(1, 0, 0, 1, 0, 0); G.globalAlpha = 1; G.imageSmoothingEnabled = false; G.fillStyle = '#000'; G.fillRect(0, 0, W, H); s.draw(G, f, F);
}
export const ready = loadFonts;
