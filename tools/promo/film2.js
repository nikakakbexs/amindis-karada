// გარდარის მეორე სარეკლამო ვიდეო: „მეგობრებთან“. 46 წამი, 1080x1920, 60 კადრი წამში; დროის ბადე: timeline2.js.
// ამბავი: შუადღეა, +25°, კაცუნა მარტო გრძელმკლავიანით მიდის სახინკლეში; საღამოს +10°-ია და ნანობს. შემდეგ შეხვედრამდე გარდარს ეკითხება,
// ის მოსაცმელს ურჩევს და საღამოს კაცუნა მშვენივრადაა. ოთახი, ტელეფონი, ლოგო და ფიგურები პირველი ვიდეოდანაა (film.js).
import { face, Stage } from './rig.js';
import { palFace, pal2Face, BEARD, RAVEN } from './faces.js';
import { MAT } from '/body3d.js';
import { B, GRIP } from './bones.js';
import { P, play, add, blend, breathe, shiver, hop, walk, EASE } from './poses.js';
import { buildRoom, drawCat } from './room.js';
import { Closet, sprite } from './closet.js';
import { finger } from './phone.js';
import { PAL, caption, chip, spring } from './card.js';
import { W, H, Cam, clamp, ramp, hash, mk, bloom, vignette, grade, flash, beam, motes, rays } from './cam.js';
import { shadow, star, puff, steam, DUST } from './fx.js';
import { ready, ss, soft, lerp, bump, memo, clothes, build, model, world, put, drawPhone, fingers, mark, phoneSet, appIcon, icon, pics, tap, ending } from './film.js';
import { buildStreet, garland, glow } from './street.js';
import { buildTavern, khinkali, tail, plate, boat, glass, jug, herbs } from './tavern.js';
import { player } from './player.js';
import { FPS, BEAT, LEN, START, MSG, LOOK, NO, DAY_END, GUST, COLD, THINK, ICON, OPEN, HOUR, CARD, WEAR, PALS, PAL2, SAID } from './timeline2.js';

export { W, H, LEN, ready };
const ST = 256, C = ST / 2, FY = 356, INK = PAL.ink, cells = () => { const [cv, g] = mk(ST, 384); return { cv, g, clear() { g.clearRect(0, 0, ST, 384); return g; } }; };
const wide = { n: 5, x: W / 2 - C * 5 }; // 256 უჯრიანი ფენა ეკრანის შუაში
const blink = (F, eyes = 'open', s = 0) => { if (eyes !== 'open') return eyes; const t = (F + s * 37) % (74 + s * 9); return t < 4 ? (t >= 1 && t < 3 ? 'shut' : 'half') : 'open'; };

// ---------- პერსონაჟები ----------
const he = (look = 'light', extra) => model('man', look, extra);
// მეგობრები: ერთი წითური, წვერით და სათვალით (palFace), მეორე შავთმიანი, ულვაშით (pal2Face)
const pal = (look = 'pal', hair = BEARD) => memo('pal' + look, async () => { const m = await build('man', (await clothes())[look], {}); m.ramps = m.ramps.slice(); m.ramps[MAT.HAIR] = hair.map(c => ((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0); return m; }), pal2 = () => pal('pal2', RAVEN);
const texting = { to: [-15, 47, 26], pole: [-0.6, 1, -0.4], aim: { dir: [0.35, -0.9, 0.1], palm: [0.75, 0.1, -0.6] }, k: 1, f: [0.5, 0.52, 0.54, 0.56, 1, 0.15] };
const POSE = {
  text: { head: { nod: 11 }, spine: { bend: 3 }, armL: texting, armR: texting, phone: { at: [13, -10, -4], rot: [-16, 0, 0] } }, // ტელეფონი ორივე ხელით, მკერდის წინ
  sit: { armL: { to: [-23, 63, 35], pole: [-1, 0.5, -0.3], f: GRIP.relax }, armR: { to: [-23, 63, 35], pole: [-1, 0.5, -0.3], f: GRIP.relax } },
  bite: { to: [-9, 7, 23], pole: [-0.8, 0.9, -0.1], aim: { dir: [0.45, -0.85, 0.1], palm: [0.4, 0.1, -0.9] }, k: 1, f: GRIP.hold },
  dip: { to: [-20, 50, 32], pole: [-1, 0.6, -0.2], aim: { dir: [0.4, 0.75, 0.5], palm: [0.5, 0.3, -0.6] }, k: 1, f: GRIP.hold },
  toast: { to: [-33, 2, 24], pole: [-0.9, 0.9, -0.1], aim: { dir: [0.1, -0.7, 0.6], palm: [0.7, 0, -0.5] }, k: 1, f: GRIP.hold },
  rub: { to: [7, 28, 21], pole: [-0.8, 0.9, -0.1], aim: { dir: [0.75, -0.6, 0], palm: [0.4, 0.1, -0.9] }, k: 1, f: GRIP.flat },
};
const no = { armL: { to: [-34, 14, 30], pole: [-0.8, 0.9, -0.1], aim: { dir: [-0.05, -1, 0.1], palm: [0.05, 0, 1] }, k: 1, f: GRIP.open } }; // „არა, არ მინდა“

// ---------- საერთო ხერხები ----------
// სწრაფი გადასვლა ერთი კადრიდან მეორეზე: სურათი გვერდზე იწელება. v: რამდენი პიქსელით
const [wc, wg] = mk(W, H);
function whip(G, v) { if (Math.abs(v) < 4) return; wg.globalCompositeOperation = 'copy'; wg.drawImage(G.canvas, 0, 0); G.save(); G.setTransform(1, 0, 0, 1, 0, 0); for (let i = 1; i < 9; i++) { G.globalAlpha = 1 / (i + 1); G.drawImage(wc, v * i / 8, 0); } G.restore(); }
const cut = (G, f, len, dir = 1) => whip(G, f < 5 ? dir * 420 * (1 - f / 5) ** 2 : f > len - 5 ? -dir * 420 * ((f - len + 5) / 5) ** 2 : 0);
// მესიჯის ღრუბელი: გლუვი შრიფტით. side: -1 კუდი მარცხნივ, 1 მარჯვნივ; im: პატარა ნახატი ტექსტის ბოლოს
function bubble(G, { x, y, text, t, out = 1e9, side = -1, c = '#fffaf0', ink = INK, size = 58, im }) {
  if (t < 0 || t > out) return; const k = spring(t, 10, 2.2), gone = clamp((t - out + 5) / 5); G.save(); G.font = `900 ${size}px Gardari`; const lines = [].concat(text), w = Math.max(...lines.map(s => G.measureText(s).width)) + size * 1.1 + (im ? size * 1.5 : 0), h = size * (0.95 + 1.16 * lines.length);
  G.translate(x + side * w * 0.36, y + h / 2); G.scale(0.4 + 0.6 * k, 0.4 + 0.6 * k); G.rotate((1 - k) * side * 0.2); G.translate(-side * w * 0.36, -h / 2 - gone * 30); G.globalAlpha = clamp(t / 3) * (1 - gone); const shape = d => { G.beginPath(); G.roundRect(-w / 2 - d, -h / 2 - d, w + 2 * d, h + 2 * d, size * 0.6 + d); G.fill(); G.beginPath(); G.moveTo(side * (w * 0.2 - d), h / 2 - 8); G.lineTo(side * (w * 0.4 + d * 0.8), h / 2 + 44 + d * 1.6); G.lineTo(side * (w * 0.4 + d * 1.1), h / 2 - 8); G.fill(); };
  G.fillStyle = INK; G.translate(0, 7); shape(11); G.translate(0, -7); shape(11); G.fillStyle = c; shape(0); G.fillStyle = ink; G.textAlign = 'center'; G.textBaseline = 'alphabetic'; lines.forEach((s, i) => G.fillText(s, im ? -size * 0.72 : 0, -h / 2 + size * (1.36 + i * 1.16))); if (im) { const s = size * 1.6 / im.height; G.imageSmoothingEnabled = false; G.drawImage(im, w / 2 - im.width * s - size * 0.4, -size * 0.86, im.width * s, im.height * s); } G.restore();
}
const press = (G, x, y, r, q = 124) => { if (r < 0 || r >= 9) return; const s = q + 11 * r; G.save(); G.globalAlpha = 0.85 * (1 - r / 9); G.lineWidth = 12 - r; G.strokeStyle = '#fff6cf'; G.beginPath(); G.roundRect(x - s, y - s, 2 * s, 2 * s, s * 0.5); G.stroke(); G.restore(); };

// ---------- ოთახი შუადღეს: გარდერობში მოსაცმელი ჰკიდია ----------
const ROOM = { clock: 13.05 }; // film3.js სხვა საათს აყენებს
const chamber = () => memo('chamber', async () => {
  const room = buildRoom(256, 384, { cx: 128, clock: ROOM.clock, sun: 1 }), it = await clothes(), st = new Stage(ST, 384), [bg, g] = mk(256, 384), sh = cells(), fx = cells();
  const cl = await Closet.make({ hang: [{ it: it.summer[0], x: -62, z: 8.5, phi: 50, side: -1, d: 1.7, blur: 3.5, id: 'tee' }, { it: it.cosy[0], x: 92, z: 7.2, phi: 34, side: -1, d: 1.4, blur: 0.6, dark: 0.1, id: 'zip' }, { it: it.autumn[0], x: 1096, z: 7, phi: 58, side: 1, d: 1.4, dark: 0.32, id: 'coat' }, { it: it.winter[0], x: 1166, z: 8.5, phi: 46, side: 1, d: 1.7, blur: 3.5, id: 'red' }] });
  return { st, room, sh, fx, cl, begin(cam, L, F, cat = {}) { g.drawImage(L.back, room.win.x0 - 6, room.win.y0 - 20); g.drawImage(L.front, room.win.x0 - 6, room.win.y0 - 20); g.drawImage(room.cv, 0, 0); drawCat(g, room.X(78), room.sill, F / FPS, cat); g.drawImage(room.front, 0, 0); cam.put(bg, { x: -100, d: 0.72 }); grade(cam.G, '#ffb84d', 0.17); beam(cam.G, 'n', [[640, 380], [1010, 380], [740, 1900], [60, 1900]], '255,226,150', 0.4, F / FPS); },
    end(cam, F, o = {}) { motes(cam.G, F / FPS, [260, 420, 960, 1800], 30, '255,240,190', 1); cl.draw(cam, F / FPS, o); bloom(cam.G, 0.34); vignette(cam.G, 0.46); }, rim: { d: [0.8, -0.45], c: [255, 236, 180], k: 0.55 } };
});
const SUNNY = { kind: 'clear', temp: 25, wind: 6 }, roomSky = () => world({ ...SUNNY, W: 92, H: 160 });

// 1. მეგობრები ხინკალზე ეპატიჟებიან; მოსაცმელს უარს ეუბნება
async function invite() {
  const S = await chamber(), L = roomSky(), m = await he('light', { phone: true }), kh = khinkali(1), zipLook = { head: { turn: -30, tilt: -3, nod: 1 }, spine: { twist: -9 } }, keys = [[0, POSE.text], [LOOK - 4, add(P.hips, zipLook), 10, 'io'], [NO, { ...P.hips, ...no, head: { turn: -6, nod: -4 } }, 9]];
  return { step: L.step, draw(G, f, F) {
    const look = ss(f, LOOK - 4, LOOK + 6), away = ss(f, NO, NO + 9), cam = new Cam(G, { z: 1.1 + 0.05 * soft(f, 0, 44) - 0.06 * look + 0.05 * away, x: -46 * look * (1 - 0.7 * away), cx: 540, cy: 860 }), thumb = f > MSG[1] - 12 && f < MSG[1] ? Math.abs(Math.sin(f * 1.1)) : 0;
    S.begin(cam, L, F, { look: 1, blink: f > 40 && f < 44 }); shadow(S.sh.clear(), C, FY, 32, 0.42); cam.put(S.sh.cv, wide);
    const wag = Math.sin((f - NO - 5) * 0.62) * ss(f, NO + 4, NO + 8), joy = add(hop(f - MSG[0] - 8, 8, 7), hop(f - MSG[1] - 2, 9, 8)), p = add(add(add(play(keys, f), breathe(F)), joy), { armR: { to: [0, -1.5 * thumb, 0] }, ...(f > NO ? { armL: { to: [7 * wag, 0, 0] }, head: { turn: -9 * wag, tilt: 2 * wag } } : {}) });
    const fc = f < MSG[0] + 6 ? { eyes: 'down', mouth: 'smile' } : f < MSG[1] - 12 ? { eyes: f < MSG[0] + 18 ? 'happy' : 'down', mouth: 'laugh', brows: 'up' } : f < MSG[1] ? { eyes: 'down', mouth: 'grin' } : f < LOOK - 3 ? { eyes: 'happy', mouth: 'grin' } : f < NO ? { eyes: 'left', mouth: 'flat', brows: 'up' } : { eyes: f < NO + 16 ? 'shut' : blink(F), mouth: f < NO + 10 ? 'flat' : 'grin' };
    put(cam, S.st, [{ model: m, pose: p, x: C, y: FY, face: face('man', fc), rim: S.rim, hide: f > LOOK ? q => q === 14 : null }]); const g = S.fx.clear(); if (f > MSG[1] + 8) puff(g, C, FY - 1, f - MSG[1] - 11, { n: 8, size: 4, life: 10, c: DUST }); cam.put(S.fx.cv, wide);
    S.end(cam, F, { kicks: [[(START.invite * BEAT + LOOK) / FPS, 0.07, -1], [(START.invite * BEAT + NO) / FPS, 0.09, -1]] });
    const z = cam.at(210, 960, 1.4); if (f > LOOK) glow(G, z[0], z[1], 420, 0.3 * ss(f, LOOK, LOOK + 8) * (1 - ss(f, NO + 4, NO + 14)));
    bubble(G, { x: 600, y: 300, text: ['წამო, ხინკალი', 'ვჭამოთ!'], im: kh, t: f - MSG[0], out: LOOK - 8 - MSG[0] }); bubble(G, { x: 824, y: 570, text: 'მოვდივარ!', t: f - MSG[1], out: LOOK - 8 - MSG[1], side: 1, c: '#ffd24a', size: 54 });
    chip(G, { x: 540, y: 226, kind: 'sun', temp: '+25°', cell: 5.4, t: f - LOOK }); caption(G, [['მოსაცმელი?', LOOK + 2, PAL.sun]], { y: 402, size: 122, t: f, out: NO + 2 }); caption(G, [['არ', NO + 2], ['მინდა,', NO + 5], ['ცხელა!', NO + 9, '#ffb12e']], { y: 402, size: 112, t: f }); cut(G, f + 5, 124);
  } };
}

// ---------- ქუჩა ----------
const streets = cinema => memo('street' + (cinema ? 3 : ''), () => ({ ...buildStreet(256, 384, { cx: 128, cinema }), word: cinema ? 'კინო' : 'სახინკლე', paint: cinema ? [[84, 24, 40], [150, 48, 64], [110, 34, 50]] : [[20, 63, 70], [45, 118, 120], [30, 90, 96]] }));
const outside = night => world({ kind: night ? 'partly' : 'clear', temp: night ? 11 : 25, wind: night ? 12 : 6, W: 283, H: 503, phase: night ? 'night' : 'day', sunAt: { x: 172, y: 86 } });
// აბრა: გლუვი შრიფტით
function sign(cam, s, d, night) { const G = cam.G, { x0, x1, y0, y1 } = s.board, X = v => wide.x + v * 5; cam.set(d); G.font = '900 60px Gardari'; G.textAlign = 'center'; G.textBaseline = 'alphabetic'; G.fillStyle = night ? '#ffe2a0' : '#fbeecb'; if (night) { G.shadowColor = 'rgba(255,190,90,.9)'; G.shadowBlur = 26; } G.fillText(s.word, X((x0 + x1) / 2), (y0 + y1) / 2 * 5 + 19); G.shadowBlur = 0; cam.reset(); }
// კარი: open 0..1; ფრთა გარეთ იღება
function leaf(g, s, open, night) { const { x0, x1, y0, y1 } = s.door, w = x1 - x0, k = Math.cos(open * 1.75), lw = Math.max(1, Math.round(Math.abs(k) * w)), dir = k < 0 ? -1 : 1; for (let i = 0; i < lw; i++) { const u = i / lw, x = x0 + dir * i, ext = Math.round((1 - Math.abs(k)) * 7 * u), pane = u > 0.2 && u < 0.8, l = (night ? 0.62 : 0.95) * (0.65 + 0.35 * Math.abs(k)); const C1 = u < 0.06 || u > 0.94 ? s.paint[0] : s.paint[1]; g.fillStyle = `rgb(${C1.map(v => v * l | 0)})`; g.fillRect(x, y0 - ext, 1, y1 - y0 + ext * 2); if (pane) { g.fillStyle = night ? (Math.abs(k) > 0.05 && dir > 0 ? '#e9a94e' : '#5b4a3c') : '#a9c6cc'; g.fillRect(x, y0 + 14, 1, 62); g.fillStyle = `rgb(${s.paint[2].map(v => v * l | 0)})`; g.fillRect(x, y0 + 44, 1, 3); g.fillRect(x, y0 + 100, 1, 2); g.fillRect(x, y0 + 156, 1, 2); } if (u > 0.86 && u < 0.92) { g.fillStyle = '#e8b64a'; g.fillRect(x, y0 + 90, 1, 9); } } }
const wind = (g, f, k) => { if (k <= 0) return; for (let i = 0; i < 26; i++) { const T = 30 + hash(i, 2) * 26, t = (f * 1.25 + hash(i, 1) * T) % T, x = 270 - t * (7 + hash(i, 3) * 4), y = 90 + hash(i, 4) * 250 + Math.sin(t * 0.32 + i) * 10; if (hash(i, 5) > k) continue; g.fillStyle = ['#d98a3a', '#b85a2a', '#e6b84a', '#7e9a4a'][i % 4]; const a = Math.sin(t * 0.8 + i); g.fillRect(Math.round(x), Math.round(y), Math.abs(a) > 0.4 ? 3 : 2, Math.abs(a) > 0.4 ? 2 : 3); } g.fillStyle = `rgba(226,238,255,${0.3 * k})`; for (let i = 0; i < 7; i++) { const t = (f * 1.6 + i * 9) % 40, x = 270 - t * 9; for (let j = 0; j < 26; j++) g.fillRect(Math.round(x + j), Math.round(110 + i * 36 + Math.sin(j * 0.16 + i) * 3), 1, 1); } };
const sceneOf = async (night, cinema) => { const s = await streets(cinema), L = outside(night), [bg, g] = mk(256, 384), fr = cells(), sh = cells(), fx = cells(), st = new Stage(ST, 384);
  return { s, L, sh, fx, st, step: L.step, back(cam, F, { open = 0, breeze = 0 } = {}) { const G = cam.G; g.clearRect(0, 0, 256, 384); cam.put(L.back, { x: wide.x + 48 * 5, y: -34 * 5, d: 0.4 }); g.drawImage(night ? s.night : s.day, 0, 0); if (open < 1) leaf(g, s, open, night); else leaf(g, s, 1, night); cam.put(bg, { ...wide, d: 0.86 }); sign(cam, s, 0.86, night);
      const q = fr.clear(), spots = garland(q, s.edge + 6, 60, 262, 34, 18 + 3 * breeze * Math.sin(F * 0.3), F / FPS * (1 + breeze), night ? 1 : 0); cam.put(fr.cv, { ...wide, d: 0.9 });
      if (night) { const X = v => wide.x + v * 5; for (const [x, y, r] of s.air) { const a = cam.at(X(x), y * 5, 0.86); glow(G, a[0], a[1], r * 6.4, 0.42 + 0.03 * Math.sin(F * 0.21 + x)); } for (const [x, y, a] of spots) { const p = cam.at(X(x), y * 5, 0.9); glow(G, p[0], p[1], 96, 0.5 * a, '255,214,130'); } if (open > 0) { const d = s.door, a = cam.at(X((d.x0 + d.x1) / 2), d.y0 * 5 + 380, 0.86); glow(G, a[0], a[1], 620, 0.4 * Math.min(1, open)); } } } }; };
const NRIM = { d: [-0.85, -0.35], c: [255, 190, 110], k: 0.55 }, NLIGHT = [54, 74, 150, 0.17], DRIM = { d: [0.62, -0.78], c: [255, 240, 190], k: 0.5 };

// 2. სახინკლესთან: მზე, მეგობრები კართან ელოდებიან
async function stroll() {
  const S = await sceneOf(0), m = await he(), w = await pal2(), p2 = await pal(), STOP = 40;
  return { step: S.step, draw(G, f, F) {
    const cam = new Cam(G, { z: 1.05 + 0.05 * soft(f, 0, 68), x: 60 * (1 - soft(f, 0, 44)), cx: 540, cy: 1000 }); S.back(cam, F, { open: 1 }); rays(G, 860, 330, F / FPS, 0.6, 1500);
    const v = 0.5 / BEAT, go = f < STOP - 10 ? f : STOP - 10 + 10 * (1 - (1 - ramp(f, STOP - 10, STOP + 4)) ** 2) / 1.6, x = 52 + 116 * v * Math.max(0, STOP - 4 - go), sway = Math.sin(F * Math.PI / BEAT * 2), wave = { armR: { to: [sway * 7, 0, 0] } };
    const step = walk(go * v, { dir: -1, yaw: 52 }), pm = f < STOP + 3 ? blend(add(step, { armR: { to: [0, 0, 0] } }), add(P.waveR, { yaw: -22 }), ss(f, STOP - 9, STOP + 3)) : add(P.waveR, { yaw: -22, armR: { to: [sway * 7, 0, 0] } });
    const g0 = S.sh.clear(); for (const [q, r] of [[C + x, 30], [C - 82, 28], [C - 24, 24]]) shadow(g0, q, q === C + x ? FY : FY - 12, r, 0.3); cam.put(S.sh.cv, wide);
    const pw = add(add(play([[0, blend(P.rest, P.waveR, 0.5)], [2, P.waveR, 9], [30, P.rest, 9]], f), f < 30 ? wave : {}), hop(f - 8, 9, 6)), pp = add(add(P.hips, hop(f - 18, 9, 8)), { yaw: 14 });
    const y2 = pp.y || 0, y3 = pw.y || 0; cam.put(S.st.draw([{ model: p2, pose: { ...pp, y: 0 }, k: 0.95, x: C - 82, y: FY - 12 + y2, z: -70, face: palFace({ eyes: f > 14 && f < 34 ? 'happy' : blink(F, 'open', 1), mouth: 'laugh' }), rim: DRIM }, { model: w, pose: { ...pw, y: 0 }, k: 0.95, x: C - 24, y: FY - 12 + y3, z: -60, face: pal2Face({ eyes: f > 20 && f < 40 ? 'happy' : blink(F, 'open', 2), mouth: 'grin' }), rim: DRIM }, { model: m, pose: add(pm, breathe(F)), x: C + x, y: FY, face: face('man', { eyes: f > STOP ? 'happy' : blink(F), mouth: f > STOP - 12 ? 'laugh' : 'grin' }), rim: DRIM }]), wide);
    grade(G, '#ffb84d', 0.2); bloom(G, 0.4); vignette(G, 0.32); chip(G, { x: 540, y: 226, kind: 'sun', temp: '+25°', time: '13:00', cell: 5.2, t: f - 3 }); caption(G, [['გრძელმკლავიანი', 6, '#bfe6ff'], ['მეყოფა!', 13]], { y: 402, size: 100, t: f }); cut(G, f, 200);
  } };
}

// 3. სუფრასთან: ხინკალი ილევა, ფანჯარაში კი დღე საღამოვდება
async function feast() {
  const T = await memo('tavern', () => buildTavern()), sky = o => world({ temp: 22, wind: 6, W: 200, H: 230, ...o }), A = sky({ kind: 'clear', phase: 'day' }), D = sky({ kind: 'partly', phase: 'dusk' }), N = sky({ kind: 'partly', phase: 'night' });
  const st = new Stage(ST, 384), [bg, g] = mk(256, 384), [tb, tg] = mk(256, 384), hand = cells(), m = await he(), w = await pal2(), p2 = await pal(), KH = khinkali(), one = khinkali(0.8), TL = tail(), PL = plate(104, 30), JUG = jug(), HB = herbs(), boats = [0, 0.3, 0.55, 0.8].map(boat), gl = [1, 0.75, 0.5, 0.25, 0].map(k => glass(k)), lem = [1, 0.6, 0.2].map(k => glass(k, ['#b9701a', '#e39a2c', '#f6c34e', '#fde59a']));
  const pile = [[0, -2], [18, -4], [36, -4], [54, -2], [6, 5], [26, 6], [46, 5], [12, -13], [32, -14], [22, -23]], ORDER = [9, 8, 7, 3, 0, 6, 4, 1, 2, 5];
  const drops = Array.from({ length: 10 }, (_, i) => 14 + i * 9.6); // როდის იღებენ მორიგ ხინკალს
  return { step() { A.step(); D.step(); N.step(); }, draw(G, f, F) {
    const day = ramp(f, 8, DAY_END), dusk = ss(day, 0.3, 0.55), night = ss(day, 0.66, 0.9), lamp = ss(day, 0.55, 0.68), z = 1.04 + 0.1 * soft(f, 0, 136), cam = new Cam(G, { z, cx: 540, cy: 1180, x: 14 * Math.sin(f * 0.03) });
    g.clearRect(0, 0, 256, 384); const wx = T.win.x0 - 14, wy = T.win.y0 - 8; g.drawImage(A.back, wx, wy); g.globalAlpha = dusk; g.drawImage(D.back, wx, wy); g.globalAlpha = night; g.drawImage(N.back, wx, wy); g.globalAlpha = 1; g.drawImage(T.day, 0, 0); g.globalAlpha = lamp; g.drawImage(T.night, 0, 0); g.globalAlpha = 1; cam.put(bg, { ...wide, d: 0.7 });
    const X = v => wide.x + v * 5; for (const [x, y] of T.lamps) { const p = cam.at(X(x), (y + 5) * 5, 0.7); glow(G, p[0], p[1], 330, 0.62 * lamp); }
    const lap = Math.sin(F * 0.5), L0 = { rim: lamp > 0.5 ? { d: [0, -1], c: [255, 200, 120], k: 0.6 } : { d: [0.1, -0.95], c: [226, 240, 250], k: 0.5 }, light: [255, 150, 70, 0.1 * lamp] }, Y = 398;
    // ვინ ჭამს: თითო თავის რიგზე პირთან მიაქვს
    const turn = i => { let best = -99; drops.forEach((d, k) => { if (k % 3 === i && f >= d - 2) best = d; }); return f - best; }, eat = i => { const t = turn(i); return t < 0 || t > 20 ? 0 : ss(t, 0, 7) * (1 - ss(t, 13, 20)); }, biteNow = i => turn(i) >= 7 && turn(i) < 12, chew = i => turn(i) >= 12 && turn(i) < 26;
    const cheers = ss(f, 98, 106) * (1 - ss(f, 126, 133)), arm = (i, side) => { const e = eat(i), base = blend({ [side]: POSE.dip }, { [side]: POSE.bite }, e); return blend(base, { [side]: i ? POSE.toast : { ...POSE.toast, to: [-15, 3, 31] } }, cheers); }, laugh = (i, k = 1) => ({ spine: { bend: 1.6 * k * Math.sin(F * 0.62 + i), lean: 2 * Math.sin(F * 0.11 + i * 2) }, head: { nod: 3 * k * Math.sin(F * 0.62 + i - 0.6), tilt: 4 * Math.sin(F * 0.09 + i) } });
    const fcOf = (i, turnTo) => biteNow(i) ? { eyes: 'shut', mouth: 'o' } : chew(i) ? { eyes: 'happy', mouth: Math.floor(f / 3) & 1 ? 'smile' : 'flat' } : { eyes: cheers > 0.3 || (F + i * 23) % 70 > 46 ? 'happy' : turnTo, mouth: (F + i * 31) % 60 > 24 || cheers > 0.3 ? 'laugh' : 'grin' };
    const figs = [{ model: p2, x: C - 66, y: Y + 2, z: -20, pose: add(add(add(POSE.sit, {}), laugh(0)), { yaw: 22 }), i: 0, side: 'armR' }, { model: w, x: C + 68, y: Y + 2, z: -20, pose: add(add(POSE.sit, laugh(1)), { yaw: -22 }), i: 1, side: 'armL' }, { model: m, x: C, y: Y, z: 0, pose: add(POSE.sit, laugh(2, 0.7)), i: 2, side: 'armR' }].map(q => ({ ...q, ...L0, pose: { ...q.pose, ...arm(q.i, q.side) }, face: q.i === 0 ? palFace(fcOf(0, 'right')) : q.i === 1 ? pal2Face(fcOf(1, 'left')) : face('man', { ...fcOf(2, blink(F)) }) }));
    put(cam, st, figs.map(({ i, side, ...q }) => q)); // ვის რა უჭირავს
    const hg = hand.clear(); figs.forEach((q, n) => { const s = q.side === 'armR' ? 1 : -1, bone = s > 0 ? B.HAR : B.HAL, a = st.at(n, bone, [s * 31, 92, 5]), t = turn(q.i); if (cheers > 0.25) hg.drawImage(n === 1 ? lem[1] : gl[2], Math.round(a[0] - 8), Math.round(a[1] - 20)); else if (t >= 0 && t < 12) { const c = t < 9 ? 1 : 0.6; hg.drawImage(one, Math.round(a[0] - 9), Math.round(a[1] - 14), Math.round(19 * c), Math.round(18 * c)); } }); cam.put(hand.cv, wide);
    // მაგიდა
    tg.clearRect(0, 0, 256, 384); tg.drawImage(T.table[0], 0, 0); tg.globalAlpha = lamp; tg.drawImage(T.table[1], 0, 0); tg.globalAlpha = 1; const left = drops.filter(d => f < d).length, eaten = 10 - left, sit = (x, y, r) => { tg.fillStyle = 'rgba(10,14,40,.35)'; tg.beginPath(); tg.ellipse(x, y, r, r * 0.26, 0, 0, 7); tg.fill(); };
    sit(42, 313, 15); tg.drawImage(JUG, 27, 270); if (cheers < 0.25) { sit(76, 306, 8); tg.drawImage(gl[Math.min(4, eaten >> 1)], 68, 279); sit(186, 304, 8); tg.drawImage(lem[Math.min(2, eaten >> 2)], 178, 277); } sit(128, 316, 52); tg.drawImage(PL, 76, 294); tg.drawImage(HB, 214, 288);
    for (let i = 0; i < eaten; i++) tg.drawImage(TL, 92 + Math.round(hash(i, 5) * 62), 298 + Math.round(hash(i, 6) * 10)); const stay = ORDER.slice(eaten); pile.map((q, i) => [q, i]).filter(([, i]) => stay.includes(i)).sort((a, b) => a[0][1] - b[0][1] + (a[0][1] < -10 ? 40 : 0) - (b[0][1] < -10 ? 40 : 0)).forEach(([q]) => tg.drawImage(KH, 89 + q[0], 291 + q[1]));
    sit(208, 326, 30); tg.drawImage(boats[Math.min(3, Math.floor(eaten / 2.8))], 178, 306); const sg = tg; if (f < 70) for (let i = 0; i < 3; i++) steam(sg, 108 + i * 18, 274, (f + i * 9) % 27, { n: 4, life: 25, dx: 4, dy: -34, size: 5, a: 0.4 * (1 - ramp(f, 40, 70)), seed: i + Math.floor((f + i * 9) / 27) * 3 }); cam.put(tb, { ...wide, d: 1.12 });
    void lap; grade(G, '#ff8a4c', 0.2 * bump(day, 0.3, 0.75)); grade(G, '#ffab4a', 0.2 * lamp); bloom(G, 0.34 + 0.12 * lamp); vignette(G, 0.36 + 0.14 * lamp);
    const min = 780 + 540 * day, temp = Math.round(lerp(25, 10, EASE.io(ramp(day, 0.22, 0.95)))), hh = `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(Math.floor(min % 60 / 5) * 5).padStart(2, '0')}`; chip(G, { x: 540, y: 226, kind: day < 0.6 ? 'sun' : 'partly', kind2: day < 0.6 ? 'partly' : 'moon', mix: day < 0.6 ? ss(day, 0.3, 0.45) : ss(day, 0.64, 0.76), temp: `+${temp}°`, time: hh, cell: 5.2, t: f - 2, pulse: bump(f, DAY_END - 4, DAY_END + 6) });
    caption(G, [['ხინკალი,', 5, '#fff3d6'], ['ხუმრობა…', 11]], { y: 402, size: 104, t: f, out: 62 }); caption(G, [['დრო', 66], ['კი', 69], ['გაფრინდა!', 73, PAL.sun]], { y: 402, size: 108, t: f }); cut(G, f + 5, 141, -1);
  } };
}

// ---------- 4 და 11. საღამოს სახინკლედან გამოდიან ----------
// ერთნაირი მოძრაობა ორივეჯერ: კარი იღება, სამივე გამოდის და წინ წამოვა
function comeOut(f, i) { const at = [6, 20, 14][i], t = ramp(f, at, at + 31), e = EASE.soft(t) * 0.35 + t * 0.65, X0 = -69, X1 = [6, 74, -66][i], k = lerp(0.66, [1, 0.95, 0.93][i], e), x = lerp(X0, X1, EASE.io(t)), y = lerp(290, [FY, FY - 9, FY - 13][i], e); return { t, k, x, y, on: f >= at - 1, ph: (f - at) * 0.052, stop: ss(f, at + 24, at + 34), z: [0, -50, -60][i] - 160 * (1 - t) }; }
const stride = (q, pose, who) => (q.t < 1 || q.stop < 1 ? blend(walk(q.ph, { yaw: 34 * (1 - q.stop), k: 0.85 }), pose, q.stop, who) : pose);
// მეგობრებიც მსუბუქად არიან ჩაცმული: ქარი რომ დაუბერავს, ესენიც იყინებიან. i: 0 = წვერიანი (მარცხნივ), 1 = ულვაშიანი (მარჯვნივ)
const freezing = (f, F, i) => { const s = i ? -1 : 1, at = COLD + 1 + i * 4; return add(add(play([[0, i ? P.rest : P.hips], [GUST + 2 + i * 2, add(P.shrug, { head: { turn: -8 * s } }), 7], [at, i ? P.hug : add(P.hug, { spine: { lean: 3 }, head: { nod: 5 } }), 8]], f), shiver(f + 1 + i, 1.1 * ss(f, at, at + 5))), { ...breathe(F), yaw: 10 * s }); };
const coldFace = (f, F, i) => (f < GUST + 1 + i ? { eyes: blink(F, 'open', i + 1), mouth: 'grin' } : f < COLD + i * 4 ? { eyes: 'wide', mouth: 'o', brows: 'up' } : { eyes: (f + 9 * i + 7) % 25 < 7 ? 'squeeze' : 'open', mouth: 'chatter' + (Math.floor(f / 1.5 + i) & 1), brows: 'worry' });
const breaths = (g, t, Q, who) => { for (const i of who) { const u = t - i * 5; if (u > 0) steam(g, C + Q[i].x + 8, Q[i].y - 216 * Q[i].k, u % 15, { n: 5, life: 14, dx: 14, dy: -5, size: 5, a: 0.7, seed: i * 50 + Math.floor(u / 15) }); } };
async function nightExit() {
  const S = await sceneOf(1), m = await he(), w = await pal2(), p2 = await pal();
  return { step: S.step, draw(G, f, F) {
    const gust = ss(f, GUST - 2, GUST + 6) * (1 - 0.35 * ss(f, 70, 100)), cold = ss(f, COLD - 6, COLD + 16), cam = new Cam(G, { z: 1.04 + 0.05 * soft(f, 0, 44) + 0.13 * soft(f, 44, 102), x: 24 * soft(f, 40, 100), cx: 540, cy: 860 }); S.back(cam, F, { open: ss(f, 0, 9), breeze: gust });
    const Q = [0, 1, 2].map(i => comeOut(f, i)), g0 = S.sh.clear(); Q.forEach((q, i) => q.on && shadow(g0, C + q.x, q.y, (i === 0 ? 30 : 26) * q.k, 0.42)); cam.put(S.sh.cv, wide);
    const lean = { roll: -2.5 * bump(f, GUST, GUST + 16), head: { tilt: 5 * bump(f, GUST, GUST + 14) } }, mine = add(add(play([[0, P.rest], [GUST + 1, add(P.shrug, { head: { turn: 12 } }), 7], [COLD + 2, P.hug, 8]], f), shiver(f, 1.15 * ss(f, COLD, COLD + 5))), lean), fc = f < GUST ? { eyes: blink(F), mouth: 'grin' } : f < COLD ? { eyes: 'wide', mouth: 'o', brows: 'up' } : { eyes: f % 21 < 6 ? 'squeeze' : 'open', mouth: 'chatter' + (Math.floor(f / 1.5) & 1), brows: 'worry' };
    const figs = [{ model: m, pose: stride(Q[0], mine, 'man'), face: face('man', fc), cold: 0.34 * cold }, { model: w, pose: stride(Q[1], freezing(f, F, 1), 'man'), cold: 0.34 * cold, face: pal2Face(coldFace(f, F, 1)) }, { model: p2, pose: stride(Q[2], freezing(f, F, 0), 'man'), cold: 0.34 * cold, face: palFace(coldFace(f, F, 0)) }].map((q, i) => ({ ...q, x: C + Q[i].x, y: Q[i].y, k: Q[i].k, z: Q[i].z, on: Q[i].on, rim: NRIM, light: NLIGHT })).filter(q => q.on); if (figs.length) cam.put(S.st.draw(figs), wide);
    const g = S.fx.clear(); wind(g, f, gust); breaths(g, f - COLD, Q, [0, 1, 2]); cam.put(S.fx.cv, wide);
    grade(G, '#5a78d8', 0.16 + 0.12 * cold); bloom(G, 0.42); vignette(G, 0.5, '8,10,34'); chip(G, { x: 540, y: 226, kind: 'moon', temp: '+10°', time: '22:00', cell: 5.2, t: f - GUST }); caption(G, [['უი!', GUST + 1, '#bfe6ff'], ['როგორ', GUST + 8], ['აცივდა!', GUST + 11, '#8fd0ff']], { y: 402, size: 110, t: f }); cut(G, f, 200, -1);
  } };
}

const friends = async () => [{ model: await pal2(), pose: { ...P.hug, yaw: -20 }, x: C + 84, y: FY + 12, cold: 0.3, face: pal2Face({ eyes: 'squeeze', brows: 'worry', mouth: 'chatter0' }), rim: NRIM, light: NLIGHT }, { model: await pal(), pose: { ...P.hug, yaw: 20 }, x: C - 84, y: FY + 12, cold: 0.3, face: palFace({ eyes: 'squeeze', brows: 'worry', mouth: 'chatter0' }), rim: NRIM, light: NLIGHT }];
// 5. ახლოდან: კანკალებს და თავის მოსაცმელზე ოცნებობს
async function regret(o = {}) {
  const n = 8, w = 145, h = 240, st = new Stage(w, h), m = await he(o.look), S = await sceneOf(1, o.cinema), [fx, g] = mk(w, h), zip = (await sprite(o.dream || (await clothes()).cosy[0], { hook: true })), pals = new Stage(ST, 384), RUB = 52, SIGH = o.sigh || 84;
  const [far, fg] = mk(W, H); { const G = fg, c = new Cam(G, {}); for (let i = 0; i < 6; i++) S.step(); G.save(); S.back(c, 0, { open: 1 }); G.restore(); c.put(pals.draw(o.back ? o.back({ rim: NRIM, light: NLIGHT }) : await friends()), wide); }
  const [blur, bg] = mk(W, H); bg.imageSmoothingEnabled = true; bg.filter = 'blur(13px)'; bg.drawImage(far, -W * 0.2, -H * 0.1, W * 1.4, H * 1.4); bg.filter = 'none';
  const hugUp = add(P.hug, { armL: { to: [1, -5, 0] }, armR: { to: [1, -5, 0] }, head: { nod: 2 } }), keys = [[0, hugUp], [RUB, { ...hugUp, armL: POSE.rub, armR: { ...POSE.rub, to: [-2, 24, 24] } }, 9], [SIGH, add(P.hug, { head: { nod: -12, tilt: 5 }, spine: { bend: 3 } }), 9]];
  return { step() {}, draw(G, f, F) {
    const cam = new Cam(G, { z: 1 + 0.08 * soft(f, 0, 102), cy: 1000 }); cam.set(0.4); G.imageSmoothingEnabled = true; G.drawImage(blur, 0, 0); cam.reset(); for (let i = 0; i < 9; i++) glow(G, 90 + hash(i, 1) * 900, 180 + hash(i, 2) * 900 + 8 * Math.sin(F * 0.05 + i), 60 + hash(i, 3) * 70, 0.2 + 0.12 * Math.sin(F * 0.07 + i * 2), '255,200,120'); grade(G, '#3558c8', 0.24);
    const k = 1.05 * (1 - 0.35 * ss(f, SIGH, SIGH + 8)), rub = Math.sin(f * 1.15) * ss(f, RUB + 5, RUB + 9) * (1 - ss(f, SIGH - 3, SIGH)), dream = ss(f, THINK, THINK + 6) * (1 - ss(f, SIGH, SIGH + 5));
    const p = add(add(add(play(keys, f), shiver(f, k)), breathe(F, 1.4)), { armL: { to: [2.5 * rub, 3 * rub, 0] }, armR: { to: [-2.5 * rub, 3 * rub, 0] }, head: { turn: 12 * dream * (f < RUB + 14 ? 1 : 0.6), nod: -5 * dream } }), fc = f < 12 ? { eyes: 'squeeze', mouth: 'chatter' + (Math.floor(f / 1.5) & 1) } : dream > 0.5 ? { eyes: f < RUB ? 'up' : f % 24 < 5 ? 'shut' : 'right', mouth: f < RUB + 8 ? 'wavy' : 'chatter' + (Math.floor(f / 1.5) & 1) } : { eyes: f > SIGH + 4 && f < SIGH + 14 ? 'shut' : f % 24 < 5 ? 'squeeze' : 'open', mouth: f > SIGH ? 'sad' : 'chatter' + (Math.floor(f / 1.5) & 1) }; fc.brows = 'worry';
    put(cam, st, [{ model: m, pose: p, x: 62, y: 352, face: face('man', fc), cold: 0.44, rim: { d: [-0.9, -0.3], c: [255, 186, 104], k: 0.8 }, light: [54, 74, 150, 0.05] }], { n });
    g.clearRect(0, 0, w, h); for (let q = 0; q < 2; q++) { const t = (f + q * 9) % 19; steam(g, 68, 134, t, { n: 7, life: 18, dx: 30, dy: -10, size: 8, a: 0.8, seed: q + Math.floor((f + q * 9) / 19) * 2 }); } if (f > SIGH) steam(g, 66, 134, f - SIGH, { n: 12, life: 22, dx: 34, dy: 4, size: 10, a: 0.9, seed: 40 }); cam.put(fx, { n });
    // ფიქრის ღრუბელი მოსაცმლით
    const t = f - THINK, e = t < 0 ? 0 : EASE.back(ramp(t, 0, 10)) * (1 - ss(f, SIGH, SIGH + 5)); if (e > 0.02) { const cx = 806, cy = 768 + 8 * Math.sin(F * 0.12), puffs = [[0, 0, 128], [-104, 22, 84], [104, 14, 88], [-62, -82, 86], [58, -88, 92], [-54, 92, 80], [62, 88, 84]], dots = [[-150, 190, 34], [-196, 246, 21]]; G.save(); G.translate(cx, cy); G.scale(e, e); for (const [d, c] of [[13, INK], [0, '#f4f8ff']]) { G.fillStyle = c; for (const [x, y, r] of [...puffs, ...dots]) { G.beginPath(); G.arc(x, y + (d ? 4 : 0), r + d, 0, 7); G.fill(); } } G.imageSmoothingEnabled = false; G.rotate(0.06 * Math.sin(F * 0.1)); const s = 2.75; G.drawImage(zip.cv, -zip.cv.width * s / 2, -zip.cv.height * s / 2 - 6, zip.cv.width * s, zip.cv.height * s); G.restore(); glow(G, cx, cy, 300, 0.22 * e, '255,220,140'); }
    if (f > SIGH && f < SIGH + 12) { const q = f - SIGH; G.fillStyle = '#f4f8ff'; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; G.beginPath(); G.arc(806 + Math.cos(a) * (70 + q * 15), 768 + Math.sin(a) * (70 + q * 13), Math.max(0, 26 - q * 2.3), 0, 7); G.fill(); } }
    bloom(G, 0.4); vignette(G, 0.55, '8,10,40'); caption(G, o.words || [['ნეტა', 8], ['თბილად', 12, PAL.sun], '\n', ['ჩამეცვა!', 17]], { y: 316, size: o.size || 124, t: f, lead: 1.14, shake: f < SIGH ? 2.4 : 0 }); cut(G, f + 5, (o.len || 102) + 5);
  } };
}

// 6. შემდეგ შეხვედრამდე: „ჰკითხე გარდარს“
async function askAgain(o = {}) {
  const S = await chamber(), L = roomSky(), m = await he(o.look || 'light', { phone: true }), im = await icon(), keys = [[0, P.hips], [9, add(P.idea, { head: { turn: -4 } }), 8], [23, POSE.text, 9]];
  return { step: L.step, draw(G, f, F) {
    const zoom = EASE.in(ramp(f, 91, 102)), cam = new Cam(G, { z: 1.04 + 0.05 * soft(f, 8, 50) + 0.19 * soft(f, 36, 92) + 0.75 * zoom, x: 80 * soft(f, 26, 50) * (1 - zoom) - 69 * zoom, y: -46 * zoom, cx: 560, cy: 624 }); S.begin(cam, L, F, { look: 1, blink: f > 20 && f < 24 }); shadow(S.sh.clear(), C, FY, 32, 0.42); cam.put(S.sh.cv, wide);
    const side = ss(f, 34, 40) * (1 - ss(f, 61, 68)), us = ss(f, 61, 68) * (1 - ss(f, 76, 82)), down = ss(f, 76, 82), lift = ss(f, 74, 81) * (1 - ss(f, OPEN - 3, OPEN)), tapK = bump(f, OPEN - 1, OPEN + 6);
    const p = add(add(add(play(keys, f), breathe(F)), hop(f - 11, 8, 6)), f > 34 ? { head: { nod: -5 * ss(f, 34, 40) + 10 * bump(f, 47, 55) + 7 * bump(f, 54, 62) + 9 * down, turn: 9 * side - 3 * down, tilt: 5 * us }, armR: { to: [-1.5 * lift + tapK, -2 * lift + tapK, 0] } } : {});
    const fc = f < 9 ? { eyes: 'up', mouth: 'flat', brows: 'up' } : f < 23 ? { eyes: f < 13 ? 'wide' : 'open', mouth: 'grin', brows: 'up' } : f < 34 ? { eyes: 'down', mouth: 'smile' } : { eyes: f < 41 ? 'wide' : f < 62 ? blink(F, 'right') : f < 66 ? 'open' : f < 75 ? 'happy' : f < 79 ? 'open' : 'down', mouth: f < 41 ? 'o' : f < 79 ? 'grin' : 'smile', brows: f < 80 ? 'up' : 'normal' };
    put(cam, S.st, [{ model: m, pose: p, x: C, y: FY, face: face('man', fc), rim: S.rim, hide: f < 23 ? q => q === 14 : null }]); S.end(cam, F, {}); const t = f - ICON, e = EASE.back(ramp(t, 0, 9)), beat = t > BEAT ? Math.exp(-(t % BEAT) * 0.3) : 0, a = cam.at(lerp(585, 846, e), lerp(900, 726, e));
    if (t > -1 && zoom < 0.6) { appIcon(G, im, a[0], a[1], 236 * (1 + 0.05 * beat - 0.2 * bump(f, OPEN - 2, OPEN + 5)), t); press(G, a[0], a[1], f - OPEN); caption(G, [['გარდარი', ICON + 9]], { x: a[0], y: a[1] + 206, size: 60, t: f, max: 330 }); const [c, sg] = memo('st2', () => mk(216, 384)); sg.clearRect(0, 0, 216, 384); [[128, 128], [196, 132], [132, 196], [200, 190], [164, 116]].forEach(([x, y], i) => star(sg, x, y, 8, (t - 4 - i * 2) / 12, i % 2 ? '#ffd84d' : '#fff6cf')); G.imageSmoothingEnabled = false; G.drawImage(c, 0, 0, W, H); }
    caption(G, [['შემდეგ', 1], [o.when || 'შეხვედრაზე…', 5, '#bfe6ff']], { y: 400, size: 104, t: f, out: 32 }); caption(G, [['ჰკითხე', 35], ['გარდარს', 38, PAL.sun]], { y: 388, size: 99, t: f, out: 97 }); cut(G, f, 200);
  } };
}

// ---------- ტელეფონი: საიტის ნამდვილი გვერდი (capture2.mjs) ----------
const rects = () => memo('rects', async () => (await fetch('/cap/rects.json')).json());
const grown = ([x, y, w, h], d) => [x - d, y - d, w + 2 * d, h + 2 * d];
// 7. ახლა +25°, 22 საათზე კი +10°
async function forecast(o = {}) {
  const now = o.now || '+25°,';
  const S = await phoneSet(), ui = await pics('a', 60), R = await rects();
  return { step() {}, draw(G, f, F) {
    const on = soft(f, 8, 26), cam = new Cam(G, { z: 1 + 0.34 * on + 0.05 * soft(f, HOUR, 100), x: 26 * soft(f, HOUR - 4, HOUR + 14), cx: 520, cy: 700 }), lift = 900 * (1 - EASE.back(ramp(f, -3, 10))) + 3 * Math.sin(f * 0.16), tilt = 0.09 * (1 - EASE.out(ramp(f, -2, 12))); drawPhone(cam, S, ui[clamp(Math.floor(f * 0.55), 0, 59)], { lift, tilt });
    if (f < HOUR - 2) mark(cam, grown(R.now, 6), f - 14); mark(cam, grown(R.hour, 5), f - HOUR, { c: '#3f8fe0' }); const a = ramp(f, HOUR - 10, HOUR + 1), tp = bump(f, HOUR - 1, HOUR + 6), away = EASE.in(ramp(f, HOUR + 12, HOUR + 26)); if (a > 0 && away < 1) { const q = 117 / 390, x = 31 + (R.hour[0] + R.hour[2] / 2) * q, y = 84 + (R.hour[1] + R.hour[3]) * q; cam.put(finger(S.w, S.h, { x: x + 4 + 50 * (1 - EASE.out(a)) + 60 * away, y: y + 5 + 130 * (1 - EASE.out(a)) - 3 * tp + 170 * away, k: 0.95, hot: 0.2, press: tp }), { n: 6 }); }
    fingers(cam, S); bloom(G, 0.18); vignette(G, 0.4); caption(G, [['ახლა', 8], [now, 12, '#ffb12e']], { y: 300, size: 128, t: f, out: HOUR - 2 }); caption(G, [['საღამოს', HOUR], ['კი', HOUR + 3], ['+10°!', HOUR + 7, '#8fd0ff']], { y: 300, size: 122, t: f });
  } };
}
// 9. საიტი კაცუნას აცმევს და ხსნის, რატომ სჭირდება მოსაცმელი
async function advice(o = {}) {
  const S = await phoneSet(), ui = await pics('r', 150), R = await rects(), DROP = 48, at = f => (f < DROP ? lerp(18, R.card, f / DROP) : R.card + (f - DROP) * 1.05);
  return { step() {}, draw(G, f, F) {
    const see = soft(f, CARD - 8, CARD + 12), read = soft(f, CARD + 14, CARD + 34), cam = new Cam(G, { z: 1.02 + 0.1 * soft(f, 0, 44) - 0.1 * soft(f, 46, 64) + 0.24 * see, x: -40 * see * (1 - read), y: 40 * see + 80 * read, cx: 530, cy: 1000 }), lift = 3 * Math.sin(F * 0.16); drawPhone(cam, S, ui[clamp(Math.floor(at(f)), 0, 149)], { lift });
    mark(cam, grown(R.items[o.item || 0], 2), f - CARD, { tick: 1 }); mark(cam, grown(R.reason, 7), f - CARD - 17); fingers(cam, S); flash(G, 0.3 * Math.exp(-f * 0.5), '#fff6d8'); bloom(G, 0.18 + 0.2 * bump(f, 30, 58)); vignette(G, 0.4);
    caption(G, [['გარდარი', 4, PAL.sun], ['გირჩევს:', 8]], { y: 300, size: 112, t: f, out: CARD - 3 }); caption(G, o.words || [['მოსაცმელიც', CARD, PAL.sun], ['წაიღე!', CARD + 5]], { y: 300, size: 110, t: f, out: o.then ? o.then[0][1] - 2 : 1e9 }); if (o.then) caption(G, o.then, { y: 236, size: 92, t: f });
  } };
}

// 10. მოსაცმელი გარდერობიდან პირდაპირ მხრებზე მოფრინავს
async function wearIt(o = {}) {
  const S = await chamber(), L = roomSky(), bare = await he(o.bare), full = await he(o.full || 'cosy'), s = await sprite((await clothes()).cosy[0], { hook: false }), [big, bg] = mk(s.cv.width * 6, s.cv.height * 6); bg.drawImage(s.cv, 0, 0, big.width, big.height); const ox = (C + s.art.x - 39.5 - s.pad[0] + s.cv.width / 2), oy = FY - 206 + s.art.y - s.pad[1] + s.cv.height / 2;
  return { step: L.step, draw(G, f, F) {
    const t = f - WEAR, hit = t >= 0 ? Math.exp(-t * 0.4) : 0, cam = new Cam(G, { z: 1.07 + 0.03 * hit + 0.04 * soft(f, 20, 68), cx: 540, cy: 900 }); S.begin(cam, L, F, { look: 1, blink: f > 30 && f < 34 }); shadow(S.sh.clear(), C, FY, 32, 0.42); cam.put(S.sh.cv, wide); if (t >= 0) rays(G, 540, 1000, F / FPS * 4, 0.55 * (1 - ramp(t, 0, 18)), 1300);
    const sq = t >= 0 && t < 6 ? Math.sin(t / 6 * Math.PI) * 0.03 : 0, pose = add(add(add(play([[0, P.dress], [WEAR + 9, P.thumb, 9]], f), breathe(F)), hop(t - 12, 9, 9)), { sy: 1 - sq, sx: 1 + sq * 0.8, spine: { lean: 4 * hit } });
    put(cam, S.st, [{ model: t >= 0 ? full : bare, pose, x: C, y: FY, face: face('man', t < 0 ? { eyes: 'left', mouth: 'smile', brows: 'up' } : t < 24 ? { eyes: 'happy', mouth: 'laugh' } : { eyes: t > 30 && t < 38 ? 'wink' : 'open', mouth: 'grin' }), rim: S.rim }]);
    const g = S.fx.clear(); if (t >= 0) { [[66, 210], [190, 196], [78, 128], [180, 122], [60, 290], [196, 286]].forEach(([a, b], i) => star(g, a, Math.round(b - t * 0.35), 9 + (i % 3) * 4, (t - (i % 4) * 1.5) / 17, i % 2 ? '#ffd84d' : '#fff6cf')); puff(g, C, FY - 1, t - 21, { n: 9, size: 4, life: 10, c: DUST }); } cam.put(S.fx.cv, wide);
    S.end(cam, F, { gone: f >= WEAR - 11 ? ['zip'] : [], kicks: [[(F - f + WEAR - 11) / FPS, 0.12, -1]] });
    for (const [lag, al] of [[2.2, 0.16], [1.1, 0.3], [0, 1]]) { const k = (f - lag - WEAR + 11) / 11; if (k <= 0 || k >= 1) continue; const e = k * k * (1.6 - 0.6 * k), x = lerp(120, wide.x + ox * 5, e), y = lerp(720, oy * 5, e) - Math.sin(k * Math.PI) * 170, z = lerp(1.5, 1, e) * 5 / 6; cam.set(1); G.imageSmoothingEnabled = true; G.globalAlpha = al; G.translate(x, y); G.rotate((1 - e) * 0.8); G.scale(z, z); G.drawImage(big, -big.width / 2, -big.height / 2); } cam.reset();
    flash(G, t >= 0 ? 0.45 * Math.exp(-t * 0.45) : 0, '#fff6d8'); chip(G, { x: 540, y: 226, kind: 'sun', temp: o.temp || '+25°', time: o.time || '13:00', cell: 5.2, t: f - 2 }); caption(G, o.words || [['ახლა', WEAR], ['მზად', WEAR + 3], ['ვარ!', WEAR + 7, PAL.sun]], { y: 402, size: o.size || 116, t: f }); cut(G, f + 5, 73, -1);
  } };
}

// 11. ისევ საღამო, ისევ +10°: კაცუნა მოსაცმლითაა, მეგობრებს კი ისევ სცივათ და ეკითხებიან
async function cosyExit() {
  const S = await sceneOf(1), m = await he('cosy'), w = await pal2(), p2 = await pal();
  return { step: S.step, draw(G, f, F) {
    const gust = ss(f, GUST - 2, GUST + 6) * (1 - 0.6 * ss(f, 80, 110)), cam = new Cam(G, { z: 1.04 + 0.05 * soft(f, 0, 44) + 0.07 * soft(f, 44, 150), x: 10 * soft(f, 40, 70) - 34 * soft(f, PALS - 6, PALS + 14) * (1 - soft(f, PAL2 - 8, PAL2 + 8)) + 30 * soft(f, PAL2 - 8, PAL2 + 8) * (1 - soft(f, SAID - 6, SAID + 10)), cx: 540, cy: 860 }); S.back(cam, F, { open: ss(f, 0, 9), breeze: gust });
    const Q = [0, 1, 2].map(i => comeOut(f, i)), g0 = S.sh.clear(); Q.forEach((q, i) => q.on && shadow(g0, C + q.x, q.y, (i === 0 ? 30 : 26) * q.k, 0.42)); cam.put(S.sh.cv, wide); const T = SAID;
    const mine = add(add(play([[0, P.rest], [GUST + 2, P.hips, 9], [PALS + 4, add(P.hips, { head: { turn: -22 }, spine: { twist: -6 } }), 9], [PAL2 + 2, add(P.hips, { head: { turn: 22 }, spine: { twist: 6 } }), 10], [T, add(P.idea, { head: { turn: -4 } }), 9]], f), breathe(F)), hop(f - T - 2, 9, 6)), fc = f < GUST ? { eyes: blink(F), mouth: 'grin' } : f < PALS ? { eyes: f < GUST + 20 ? 'happy' : 'open', mouth: 'grin' } : f < T ? { eyes: f < PAL2 + 3 ? 'left' : 'right', mouth: 'smile', brows: 'up' } : { eyes: f > T + 26 && f < T + 34 ? 'wink' : 'open', mouth: 'grin' };
    const look = ss(f, PALS, PALS + 8), wow = ss(f, T + 6, T + 14), chum = i => { const p = freezing(f, F, i); return add(p, { head: { turn: (i ? -22 : 24) * look, nod: -5 * wow + (i ? 5 * bump(f, PAL2 + 3, PAL2 + 12) : 5 * bump(f, PALS + 3, PALS + 12)) } }); };
    const chumFace = i => { const ask = i ? PAL2 : PALS, to = i ? 'left' : 'right'; return f < PALS ? coldFace(f, F, i) : f > ask + 2 && f < ask + 28 ? { eyes: to, mouth: Math.floor(f / 4) & 1 ? 'o' : 'wavy', brows: 'worry' } : f > T + 6 ? { eyes: f < T + 22 ? 'wide' : f % 30 > 22 ? 'happy' : to, mouth: f < T + 22 ? 'o' : 'grin', brows: 'up' } : { eyes: (f + i * 9) % 23 < 6 ? 'squeeze' : to, mouth: 'chatter' + (Math.floor(f / 1.5 + i) & 1), brows: 'worry' }; };
    const figs = [{ model: m, pose: stride(Q[0], mine, 'man'), face: face('man', fc) }, { model: w, pose: stride(Q[1], chum(1), 'man'), cold: 0.3 * ss(f, COLD, COLD + 12), face: pal2Face(chumFace(1)) }, { model: p2, pose: stride(Q[2], chum(0), 'man'), cold: 0.3 * ss(f, COLD, COLD + 12), face: palFace(chumFace(0)) }].map((q, i) => ({ ...q, x: C + Q[i].x, y: Q[i].y, k: Q[i].k, z: Q[i].z, on: Q[i].on, rim: NRIM, light: i ? NLIGHT : [54, 74, 150, 0.08] })).filter(q => q.on); if (figs.length) cam.put(S.st.draw(figs), wide);
    const g = S.fx.clear(); wind(g, f, gust); breaths(g, f - COLD, Q, [1, 2]); if (f > GUST + 4 && f < GUST + 24) [[C - 32, 150], [C + 44, 132], [C + 48, 220]].forEach(([x, y], i) => star(g, x, y, 9, (f - GUST - 5 - i * 3) / 14, i % 2 ? '#ffd84d' : '#fff6cf')); cam.put(S.fx.cv, wide);
    grade(G, '#5a78d8', 0.14); grade(G, '#ffb04d', 0.1 * ss(f, GUST, GUST + 20)); bloom(G, 0.44); vignette(G, 0.44, '8,10,34'); chip(G, { x: 540, y: 226, kind: 'moon', temp: '+10°', time: '22:00', cell: 5.2, t: f - 12 });
    caption(G, [['მე', GUST + 1], ['კი', GUST + 4], ['მშვენივრად', GUST + 7, PAL.sun], ['ვარ!', GUST + 12]], { y: 402, size: 104, t: f, out: PALS + 3 }); const at = x => cam.at(wide.x + (C + x) * 5, 600)[0]; bubble(G, { x: at(-66) + 250, y: 410, text: 'შენ არ გცივა?', t: f - PALS - 3, out: PAL2 - PALS - 3, side: -1, size: 58 }); bubble(G, { x: at(74) - 250, y: 410, text: 'საიდან იცოდი?', t: f - PAL2 - 3, out: SAID - PAL2 - 3, side: 1, size: 58 }); caption(G, [['გარდარმა', T + 2, PAL.sun], ['მითხრა!', T + 8]], { y: 402, size: 112, t: f });
  } };
}

// 12. ლოგოს ფანჯარაში: სამივე ხელს გვიქნევს ღამის ქუჩაში
// cast: [{ model, x, y, pose, more (რას აქნევს), face, who, r (ჩრდილი) }], ვინ დგას ქუჩაში
const nightView = (cast, cinema) => async (BW, BH, gy) => { const s = buildStreet(BW, BH, { cx: BW / 2, footY: gy, cinema }), L = outside(1), st = new Stage(BW, BH), M = BW / 2; return { step: L.step, over(big, z) { // აბრის წარწერა გლუვია; ვინც წინ დგას, მას ფარავს
    const { x0, x1, y0, y1 } = s.board, w = (x1 - x0) * z, h = (y1 - y0) * z, [c, q] = memo('sign', () => mk(w, h)); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, w, h); q.font = '900 60px Gardari'; q.textAlign = 'center'; q.fillStyle = '#ffe2a0'; q.shadowColor = 'rgba(255,190,90,.9)'; q.shadowBlur = 26; q.fillText(cinema ? 'კინო' : 'სახინკლე', w / 2, h / 2 + 19); q.shadowBlur = 0; q.shadowColor = 'transparent'; q.globalCompositeOperation = 'destination-out'; q.imageSmoothingEnabled = false; q.drawImage(st.cv, -x0 * z, -y0 * z, BW * z, BH * z); big.drawImage(c, x0 * z, y0 * z);
  }, draw(g, f, F) {
    const sway = Math.sin(F * Math.PI / BEAT), wv = q => ({ to: [q * 9, 0, 0] }), figs = cast.map(({ model, who = 'man', x, y, pose, arms, face: fcOf }, i) => { const more = Object.fromEntries(Object.entries(arms).map(([q, d]) => [q, wv(d * sway)])); const p = add(add(add(play([[0, blend(P.rest, pose, 0.5, who)], [0, pose, 9]], f, who), { ...more, spine: { lean: sway * 1.5 }, head: { tilt: sway * 2 } }), hop(f - 1 - i * 2, 10, 9)), breathe(F)), lift = p.y || 0; const fc = { eyes: (f + i * 13) % 40 > 24 ? 'happy' : 'open', mouth: 'laugh' }; return { model, pose: { ...p, y: 0 }, x: M + x, y: gy + y + lift, z: -i * 50, k: i && !cinema ? 0.95 : 1, face: fcOf(fc), rim: NRIM, light: [54, 74, 150, 0.1] }; });
    g.fillStyle = '#0c1840'; g.fillRect(0, 0, BW, BH + 60); g.drawImage(L.back, M - 80, gy - 390, 566, 503); g.drawImage(L.back, M - 80, gy - 390); g.drawImage(s.night, 0, 0); const spots = garland(g, s.edge + 6, s.Y(60), BW - 40, s.Y(24), 26, F / FPS, 1); g.save(); g.globalCompositeOperation = 'screen'; for (const [x, y, r] of [...s.air, ...spots.map(q => [q[0], q[1], 14])]) { const q = g.createRadialGradient(x, y, 0, x, y, r * 1.3); q.addColorStop(0, 'rgba(255,190,100,.45)'); q.addColorStop(1, 'rgba(255,190,100,0)'); g.fillStyle = q; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); } g.restore(); for (const q of cast) shadow(g, M + q.x, gy + q.y, q.r, 0.42); g.drawImage(st.draw(figs), 0, 0);
  } }; };
async function finale() {
  const warm = await pal('palWarm'), scene = nightView([{ model: await he('cosy'), x: 2, y: 0, r: 30, pose: P.tada, arms: { armL: -1, armR: 1 }, face: q => face('man', q) }, { model: await pal2(), x: 76, y: -9, r: 25, pose: P.waveR, arms: { armR: -1 }, face: pal2Face }, { model: await pal(), x: -72, y: -12, r: 27, pose: P.waveL, arms: { armL: 1 }, face: palFace }]);
  return ending({ scene, guests: [await he('cosy'), warm, 'man', palFace] }); // ლოგოსთან მეგობარიც უკვე თბილად აცვია: გარდარმა ისიც ჩააცვა
}

export const SHOTS = Object.entries({ invite, stroll, feast, exit: nightExit, regret, ask: askAgain, forecast, tap, advice, ready: wearIt, evening: cosyExit, end: finale }).map(([name, shot]) => [START[name] * BEAT, shot]);
export const frame = player(SHOTS);

// მესამე ვიდეოსთვის (film3.js)
export { rects, grown, ROOM, nightView, cells, ST, C, FY, wide, blink, he, POSE, whip, cut, bubble, press, chamber, roomSky, sceneOf, wind, stride, breaths, sign, NRIM, NLIGHT, regret, askAgain, forecast, advice, wearIt };
