// ძველი ქალაქის ქუჩა სახინკლესთან, დღისით და საღამოს. ერთი და იგივე ნახატი ორჯერ ნათდება: დღის შუქით და საღამოს ფარნებით.
// ცა ღიაა: უკან საიტის პეიზაჟი (მთები, მთვარე, ვარსკვლავები) ჩანს. ყველაფერი უჯრებშია, კაცუნა 250 უჯრაა (1.75 მ).
import { Bmp, hex, mix, clamp, fbm, bay, hash } from '/landscape-art.js';
import { pal, tone, smooth } from './room.js';

const INK = hex('#1a1625'), PLASTER = pal(['#a5704a', '#c08a5a', '#d6a570', '#e6bf8c', '#f3d8ac']), BRICK = pal(['#6e3426', '#8c4732', '#a85c40', '#c07552']), STONE = pal(['#5c5a62', '#7a7880', '#98969c', '#b6b4b6', '#d2d0cd']);
const WOOD = pal(['#3a2216', '#553420', '#75492c', '#96633c', '#b88150', '#d8a86e']), PAINT = pal(['#143f46', '#1e5a60', '#2d7678', '#469490', '#6fb4aa']), WINE = pal(['#3a0f1c', '#5c1828', '#842638', '#ad3f4c', '#d47a78']), CREAM = pal(['#8d8372', '#b3a78f', '#d3c7ad', '#ece2cb', '#faf4e6']), TILE = pal(['#6d2c22', '#8f3d2c', '#b0523a', '#cc6d4c']), LEAF = pal(['#1f4a2c', '#2f6b38', '#4b8f45', '#7cb85a', '#aad878']);
const WARM = [255, 196, 108], HOT = [255, 236, 178];

// ნახატი -> განათებული ნახატი. em: რა ანათებს თავისით (0..1), lamps: [[x, y, რადიუსი, ძალა], ...]
export function relight(b, em, lamps, amb = [0.25, 0.31, 0.54], add = [7, 9, 26]) {
  const o = new Bmp(b.w, b.h);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const i = (y * b.w + x) * 4; if (!b.d[i + 3]) continue; let l = 0; for (const [lx, ly, r, p, sq = 1] of lamps) l += p / (1 + ((x - lx) ** 2 + ((y - ly) * sq) ** 2) / (r * r)) ** 1.5;
    l = Math.round((Math.min(1.25, l) + (bay(x, y) - 0.5) * 0.035) * 20) / 20; const e = em[y * b.w + x], c = [b.d[i], b.d[i + 1], b.d[i + 2]], n = c.map((v, k) => v * (amb[k] + l * [1.02, 0.72, 0.4][k]) + add[k]);
    o.set(x, y, e ? mix(n, c, e) : n.map(v => Math.min(255, v)));
  }
  return o;
}

// კინოს ვიტრინა: ორი აფიშა (მთვარიანი მთა და გული)
const NIGHT = pal(['#141a44', '#24306c', '#3b4c98', '#6a7cc4']), BLUSH = pal(['#8c2246', '#c23a5e', '#ea6a80', '#ffb0b0']);
function poster(u, v, x, y) {
  const left = u < 0.5, a = left ? u * 2 : u * 2 - 1; if (a < 0.1 || a > 0.9 || v < 0.07 || v > 0.9) return tone(pal(['#8a4a22', '#e09a42', '#ffe49a']), 0.75 - Math.abs(v - 0.4) * 0.5, x, y); const p = (a - 0.1) / 0.8, q = (v - 0.07) / 0.83;
  if (p < 0.05 || p > 0.95 || q < 0.03 || q > 0.97) return [250, 240, 220];
  if (q > 0.8) return q > 0.85 && q < 0.92 && p > 0.2 && p < 0.8 ? [255, 236, 178] : left ? NIGHT[0] : BLUSH[0];
  if (left) { const m = Math.hypot((p - 0.6) * 0.3, q - 0.2); return m < 0.075 ? [255, 236, 168] : q > 0.55 + 0.5 * Math.abs(p - 0.45) - 0.12 * Math.abs(p - 0.75) ? (q < 0.64 + 0.3 * Math.abs(p - 0.45) ? [236, 242, 252] : NIGHT[1]) : hash(x, y, 7) > 0.96 ? [255, 255, 255] : tone(NIGHT, 0.35 + q * 0.7, x, y); }
  const hx = (p - 0.5) * 2.9, hy = -(q - 0.4) * 9, h = (hx * hx + hy * hy - 1) ** 3 - hx * hx * hy ** 3; return h < 0 ? (Math.hypot(hx + 0.55, hy - 0.55) < 0.24 ? [255, 214, 214] : [214, 32, 62]) : tone(BLUSH, 0.95 - q * 0.5, x, y);
}
export const FACADE = 69; // რამდენი უჯრით უკანაა კედლის ძირი
export function buildStreet(W = 256, H = 384, { cx = 128, footY = 356, cinema = false } = {}) { // cinema: იგივე ქუჩა, სახინკლეს ნაცვლად კინო (film3.js)
  const TEAL = cinema ? WINE : PAINT;
  const b = new Bmp(W, H), em = new Float32Array(W * H), yh = footY - 172, wallY = footY - FACADE, X = v => cx + v, Y = v => footY + v - 356, edge = Math.round(X(46));
  const box = (x0, y0, x1, y1, f, e = 0) => { for (let y = Math.max(0, Math.round(y0)); y < Math.min(H, Math.round(y1)); y++) for (let x = Math.max(0, Math.round(x0)); x < Math.min(W, Math.round(x1)); x++) { const c = f(x, y, (x - x0) / (x1 - x0), (y - y0) / (y1 - y0)); if (c) { b.set(x, y, c); em[y * W + x] = typeof e === 'function' ? e(x, y) : e; } } };
  const wood = (x, y, t = 0.5, v = false) => tone(WOOD, t + (fbm(v ? x / 2.4 : x / 22, v ? y / 22 : y / 2.4, 5, 3) - 0.5) * 0.55, x, y, 0.6);
  const lamps = [], air = []; // air: ნათება ჰაერში [x, y, რადიუსი]

  // შორს: ბორცვი, ძველი სახლები აივნებით, ეკლესიის გუმბათი, კვიპაროსები
  { const base = yh + 58; for (let x = edge - 4; x < W; x++) { const u = x - X(46), top = yh - 6 - 22 * smooth(0, 70, u) + 7 * (fbm(x / 24, 2, 7, 3) - 0.5); for (let y = Math.round(top); y < base; y++) b.set(x, y, tone(LEAF, 0.36 + (fbm(x / 5, y / 4, 11, 3) - 0.5) * 0.9 - (y - top) / 260, x, y)); }
    const cyp = (x, y, h) => { for (let j = 0; j < h; j++) { const w = 4.2 * Math.sin(Math.PI * clamp(j / h, 0.04, 0.93) ** 0.75); for (let i = -w; i <= w; i++) b.set(x + i, y - h + j, tone(LEAF, 0.34 - i / 14 + (hash(x + i, j) - 0.5) * 0.3, x + i | 0, j)); } };
    { const ex = X(88), ey = yh - 26; box(ex - 12, ey, ex + 12, ey + 24, (x, y, u) => tone(CREAM, 0.72 - u * 0.42, x, y)); box(ex - 6, ey - 15, ex + 6, ey, (x, y, u) => (x - ex | 0) % 4 === 1 ? tone(CREAM, 0.12, x, y) : tone(CREAM, 0.8 - u * 0.45, x, y)); for (let j = 0; j < 15; j++) for (let i = -j * 0.52; i <= j * 0.52; i++) b.set(ex + i, ey - 30 + j, tone(TILE, 0.62 - i / 13, ex + i | 0, j)); b.set(ex, ey - 31, HOT); b.set(ex, ey - 32, HOT); b.set(ex, ey - 33, HOT); b.set(ex - 1, ey - 32, HOT); b.set(ex + 1, ey - 32, HOT); for (let j = 0; j < 7; j++) for (let i = -13; i < 13; i++) if (Math.abs(i) < 14 - (6 - j) * 1.2) b.set(ex + i, ey - 3 + j, tone(TILE, 0.55 - i / 40, i, j)); lamps.push([ex, ey - 4, 16, 0.55]); }
    cyp(X(70), yh + 14, 40); cyp(X(106), yh + 20, 46); cyp(X(150), yh + 14, 40);
    const house = (x0, w, y0, y1, P, seed) => { // სახლი: სახურავი, აივანი, ფანჯრები
      box(x0, y0, x0 + w, y1, (x, y, u) => tone(P, 0.62 - u * 0.25 + (fbm(x / 6, y / 6, seed, 2) - 0.5) * 0.25, x, y)); box(x0 - 2, y0 - 7, x0 + w + 2, y0, (x, y, u, v) => (v > 0.86 ? INK : tone(TILE, 0.7 - v * 0.4 - ((x + (y & 1)) % 3 === 0 ? 0.25 : 0), x, y)));
      const n = Math.max(1, Math.round(w / 15)); for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const wx = x0 + (i + 0.5) * w / n, wy = y0 + 7 + r * 27, on = hash(i, r, seed) > 0.3; if (wy + 13 > y1) continue; box(wx - 4, wy - 1, wx + 4, wy + 13, () => mix(WOOD[1], INK, 0.3)); box(wx - 3, wy, wx + 3, wy + 12, (x, y, u, v) => (Math.abs(u - 0.5) < 0.1 ? WOOD[1] : on ? mix(HOT, WARM, v) : TEAL[1]), on ? 1 : 0); if (on) lamps.push([wx, wy + 8, 9, 0.35]); }
      const by = y0 + 23; box(x0 - 3, by, x0 + w + 3, by + 2, (x, y) => wood(x, y, 0.45)); box(x0 - 3, by - 9, x0 + w + 3, by - 7, (x, y) => wood(x, y, 0.7)); for (let x = Math.round(x0 - 2); x < x0 + w + 3; x += 3) box(x, by - 8, x + 1, by, () => WOOD[2]); };
    house(X(98), 58, yh + 2, base + 4, pal(['#8a5a68', '#ab7480', '#c9929a', '#e2b3b4']), 5); house(X(160), 60, yh - 12, base + 10, pal(['#4f7280', '#6b909b', '#8badb4', '#b2cdcf']), 8); house(X(43), 40, yh + 12, base - 2, pal(['#6f7a55', '#8f9a6c', '#b0b988', '#d2d8ae']), 9);
  }
  // ქვაფენილი
  for (let y = Math.min(wallY, yh + 54); y < H; y++) for (let x = 0; x < W; x++) {
    if (y < wallY && x < edge) continue; const p = y - yh, z = 172 / p, wx = (x - cx) / p, r = Math.floor(z * 15), fr = z * 15 - r, q = wx * 13 + (r & 1) * 0.5 + (hash(r, 3) - 0.5) * 0.3, i = Math.floor(q), f = q - i, e = Math.min(f, 1 - f) * 2.1, g = Math.min(fr, 1 - fr) * 2;
    const seam = e < 0.12 + 5 / p || g < 0.16 + 5 / p, lit = (fr > 0.5 ? 0.14 : -0.06) + (f < 0.5 ? 0.07 : -0.05); b.set(x, y, seam ? mix(STONE[0], INK, 0.35 + 0.2 * hash(x, y)) : tone(STONE, 0.44 + (hash(i, r) - 0.5) * 0.5 + lit + (fbm(x / 5, y / 3, 6, 2) - 0.5) * 0.22, x, y, 0.7));
  }
  // სახინკლეს კედელი: ბათქაში, ალაგ-ალაგ აგური მოჩანს, ძირში ქვა
  box(0, 0, edge, wallY, (x, y) => {
    const h = wallY - y, u = x - X(0); if (h < 34) { const r = Math.floor(h / 11), q = (u + (r & 1) * 9 + 400) / 19, i = Math.floor(q), f = q - i; return f < 0.07 || h % 11 < 1 ? STONE[0] : tone(STONE, 0.5 + (hash(i, r, 4) - 0.5) * 0.36 + (h % 11 > 8 ? 0.15 : 0) + (fbm(x / 4, y / 4, 3, 2) - 0.5) * 0.3, x, y); }
    const hole = fbm(x / 26, y / 20, 31, 3); if (hole > 0.655 || (edge - x < 8 && (Math.floor(y / 12) & 1 || edge - x < 5))) { const r = Math.floor(y / 5), q = (x + (r & 1) * 5) / 10, f = q - Math.floor(q); return y % 5 === 0 || f < 0.1 ? PLASTER[0] : tone(BRICK, 0.5 + (hash(Math.floor(q), r, 2) - 0.5) * 0.6, x, y); }
    return tone(PLASTER, 0.63 + (fbm(x / 30, y / 34, 8, 4) - 0.5) * 0.7 - (hole > 0.635 ? 0.3 : 0) - 0.16 * smooth(edge - 40, edge, x), x, y);
  });
  for (let y = 0; y < wallY; y++) b.set(edge - 1, y, INK); box(0, wallY - 1, edge, wallY + 4, (x, y, u, v) => (v < 0.3 ? INK : mix(STONE[0], INK, 0.55 - v * 0.4)));
  // ფანჯარა: თბილი შუქი, ფარდა, ჭურჭელი რაფაზე
  const win = { x0: Math.round(X(-26)), x1: Math.round(X(36)), y0: Math.round(Y(133)), y1: Math.round(Y(224)) };
  { const { x0, x1, y0, y1 } = win, mid = (x0 + x1) / 2; box(x0 - 7, y0 - 9, x1 + 7, y1 + 6, (x, y, u, v) => (x < x0 - 6 || x > x1 + 5 || y < y0 - 8 || y > y1 + 4 ? INK : tone(TEAL, 0.62 - u * 0.2 + (y < y0 - 5 ? 0.25 : 0) + (fbm(x / 3, y / 20, 2, 2) - 0.5) * 0.3, x, y)));
    box(x0, y0, x1, y1, (x, y, u, v) => { let c = tone(pal(['#8a4a22', '#b9702e', '#e09a42', '#f7c766', '#ffe49a']), 0.92 - Math.hypot((u - 0.5) * 1.1, (v - 0.22) * 0.9) * 0.85, x, y, 0.9); const sw = (0.26 - 0.17 * smooth(0, 0.7, v)) * (1 + 0.12 * Math.sin(v * 9)), a = Math.min(u, 1 - u); if (a < sw) c = tone(pal(['#a8433a', '#c9604e', '#e58a6a', '#f6b48c']), 0.6 + 0.4 * Math.sin(a * 60), x, y); if (v > 0.8) c = tone(WOOD, 0.4, x, y); return cinema ? poster(u, v, x, y) : c; }, 0.94);
    if (!cinema) for (const [q, h, w, c] of [[0.34, 15, 5, '#a8552e'], [0.48, 20, 6, '#7a3a22'], [0.62, 12, 4, '#c98a3c'], [0.72, 17, 5, '#8c4428']]) { const jx = x0 + q * (x1 - x0); for (let j = 0; j < h; j++) { const v = j / h, ww = w * (v < 0.25 ? 0.4 + 0.1 * (v < 0.08) * 4 : 0.45 + 0.6 * Math.sin((v - 0.25) / 0.75 * 2.6 + 0.4)); for (let i = -ww; i < ww; i++) b.set(jx + i, y1 - 18 - h + j, mix(hex(c), INK, 0.1 + 0.4 * (i / ww * 0.5 + 0.5))); } }
    for (const m of [mid - 1, x0, x1 - 2]) box(m, y0, m + 2, y1, () => TEAL[1]); if (!cinema) box(x0, y0 + 25, x1, y0 + 27, () => TEAL[1]);
    box(x0 - 9, y1 + 5, x1 + 9, y1 + 9, (x, y, u, v) => (v > 0.7 ? INK : tone(CREAM, 0.85 - v * 0.6, x, y))); // რაფა და ყვავილები
    for (let i = 0; i < 260; i++) { const fx = x0 - 6 + hash(i, 1) * (x1 - x0 + 12), d = hash(i, 2), fy = y1 + 4 - 11 * d * (0.6 + 0.4 * Math.sin(fx * 0.4)); for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) b.set(fx + a, fy + c, i % 7 === 0 ? hex('#ff6a78') : i % 11 === 0 ? hex('#ffd0d4') : tone(LEAF, 0.3 + d * 0.6, a, c)); }
    lamps.push([mid, (y0 + y1) / 2, 46, 0.62], [mid - 6, wallY + 26, 50, 0.62, 2.2]); air.push([mid, y0 + 34, 66]); }
  // კარის ღიობი: შიგნით თბილი დარბაზი
  const door = { x0: Math.round(X(-96)), x1: Math.round(X(-42)), y0: Math.round(Y(112)), y1: wallY + 1 };
  { const { x0, x1, y0, y1 } = door; box(x0 - 7, y0 - 7, x1 + 7, y1, (x, y, u) => (x < x0 - 6 || x > x1 + 5 || y < y0 - 6 ? INK : tone(TEAL, 0.55 - u * 0.2 + (y < y0 - 3 ? 0.25 : 0) + (fbm(x / 3, y / 20, 4, 2) - 0.5) * 0.3, x, y)));
    box(x0, y0, x1, y1, (x, y, u, v) => { let c = tone(pal(['#7a3e1e', '#a86228', '#d48f3c', '#f3bf62', '#ffe49a']), 0.95 - Math.hypot((u - 0.55) * 0.9, (v - 0.2) * 0.75) * 0.95, x, y, 0.9); if (v > 0.86) c = tone(WOOD, 0.75 - (1 - v) * 2, x, y); else if (v > 0.55 && u > 0.55) c = tone(WOOD, 0.35 + (v < 0.58 ? 0.4 : 0), x, y); return c; }, 0.95);
    lamps.push([(x0 + x1) / 2, y1 - 60, 34, 0.35], [(x0 + x1) / 2, wallY + 20, 34, 0.4, 2]); }
  box(door.x0 - 12, wallY - 3, door.x1 + 12, wallY + 5, (x, y, u, v) => (v < 0.3 ? STONE[4] : v > 0.86 ? INK : tone(STONE, 0.6 - v * 0.4, x, y))); // საფეხური
  // ფარანი კარსა და ფანჯარას შორის
  const lantern = [Math.round(X(-34)), Math.round(Y(124))];
  { const [lx, ly] = lantern; box(lx - 1, ly - 14, lx + 1, ly - 7, () => INK); box(lx - 5, ly - 8, lx + 5, ly - 6, () => INK); for (let j = 0; j < 14; j++) { const w = 4.6 - j * 0.13; box(lx - w, ly - 6 + j, lx + w, ly - 5 + j, (x) => (x === Math.round(lx - w) || x >= Math.round(lx + w) - 1 || x === lx ? INK : mix(HOT, WARM, j / 14)), 1); } box(lx - 3, ly + 8, lx + 3, ly + 10, () => INK); lamps.push([lx, ly, 30, 1]); air.push([lx, ly, 46]); }
  // ხის აივანი ზემოთ: ჩუქურთმიანი მოაჯირი, კოჭები
  { const y0 = Y(58), x1 = edge + 16; box(0, y0 - 5, x1, y0, (x, y, u, v) => (v > 0.8 ? INK : wood(x, y, 0.66 - v * 0.3))); for (let i = 0; i < 24; i++) { const bx = x1 - 14 - i * 27; box(bx, y0, bx + 6, y0 + 8, (x, y, u, v) => (v > 0.85 || u > 0.86 ? INK : wood(x, y, 0.4))); }
    box(0, y0, edge, y0 + 16, (x, y, u, v) => { const i = (y * W + x) * 4; return bay(x, y) > v ? mix([b.d[i], b.d[i + 1], b.d[i + 2]], INK, 0.42) : null; });
    for (let x = 0; x < x1; x++) for (let y = Math.max(0, Math.round(y0 - 46)); y < y0 - 5; y++) { const v = (y0 - 5 - y) / 41, u = ((x1 - x) % 14) / 14, post = (x1 - x) % 56 < 5, w = 0.16 + 0.2 * Math.abs(Math.sin(v * Math.PI * 2.5)) , hit = post || v > 0.92 || v < 0.07 || Math.abs(u - 0.5) < w || (v > 0.72 && Math.hypot(u - 0.5, (v - 0.82) * 1.4) > 0.3 && Math.hypot(u - 0.5, (v - 0.82) * 1.4) < 0.46); b.set(x, y, hit ? wood(x, y, post ? 0.6 : v > 0.92 ? 0.8 : 0.52 - (Math.abs(u - 0.5) > w - 0.08 ? 0.25 : 0), true) : tone(BRICK, 0.05 + 0.12 * v, x, y)); } }
  // აბრის ფიცარი (წარწერა ცალკე, გლუვი შრიფტით იწერება)
  const board = { x0: Math.round(X(-30)), x1: Math.round(X(40)), y0: Math.round(Y(95)), y1: Math.round(Y(119)) };
  box(board.x0, board.y0, board.x1, board.y1, (x, y, u, v) => (x === board.x0 || x === board.x1 - 1 || y === board.y0 || y === board.y1 - 1 ? INK : Math.min(x - board.x0, board.x1 - 1 - x, y - board.y0, board.y1 - 1 - y) < 3 ? tone(WOOD, 0.85 - v * 0.2, x, y) : tone(WOOD, 0.18 + (fbm(x / 18, y / 2, 9, 3) - 0.5) * 0.3, x, y))); lamps.push([(board.x0 + board.x1) / 2, board.y0 - 4, 30, 0.75]);
  if (cinema) { const { x0, x1, y0, y1 } = board, n = 13; for (let i = 0; i <= n; i++) for (const y of [y0 - 1, y1 - 2]) box(x0 + (x1 - x0 - 3) * i / n, y, x0 + (x1 - x0 - 3) * i / n + 3, y + 3, (px, py, u, v) => (u > 0.6 && v > 0.6 ? WARM : HOT), 1); lamps.push([(x0 + x1) / 2, (y0 + y1) / 2, 34, 0.5]); air.push([(x0 + x1) / 2, (y0 + y1) / 2, 60]); } // აბრის გარშემო ნათურები

  const day = b, sun = new Bmp(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (!b.d[i + 3]) continue; const wall = y < wallY && x < edge, shade = wall ? y < Y(58) + 74 - (x - X(-120)) * 0.24 : false, c = [b.d[i], b.d[i + 1], b.d[i + 2]], e = em[y * W + x]; sun.set(x, y, e > 0.5 ? mix(mix(c, INK, 0.5), [120, 160, 190], 0.32) : shade ? c.map((v, k) => v * [0.76, 0.74, 0.86][k]) : c.map((v, k) => Math.min(255, v * [1.08, 1.05, 0.98][k]))); } // დღისით მინაში ცა ირეკლება, აივანი კედელს ჩრდილავს
  void day; return { day: sun.canvas(), night: relight(b, em, lamps).canvas(), W, H, win, door, lantern, board, air, yh, wallY, edge, X, Y };
}

// ნათურების გირლანდა: (x0, y0) -> (x1, y1), sag: რამდენად ჩამოკიდული; on: ანთია თუ არა. აბრუნებს ნათურების ადგილებს
export function garland(g, x0, y0, x1, y1, sag, t, on = 1) {
  const n = Math.ceil(Math.abs(x1 - x0)), at = k => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + sag * 4 * k * (1 - k) * (1 + 0.04 * Math.sin(t * 1.3 + k * 3))], spots = []; g.fillStyle = '#1a1625'; for (let i = 0; i <= n; i++) { const [x, y] = at(i / n); g.fillRect(Math.round(x), Math.round(y), 1, 1); }
  const m = Math.round(Math.abs(x1 - x0) / 19); for (let i = 0; i < m; i++) { const [x, y] = at((i + 0.5) / m), X = Math.round(x), Y = Math.round(y), tw = on * (0.86 + 0.14 * Math.sin(t * 2 + i * 2.1)); g.fillStyle = '#1a1625'; g.fillRect(X - 1, Y, 3, 2); g.fillStyle = on ? '#ffe9a8' : '#e9e4d6'; g.fillRect(X - 1, Y + 2, 3, 3); g.fillRect(X, Y + 5, 1, 1); if (on) { g.fillStyle = '#ffffff'; g.fillRect(X, Y + 3, 1, 1); } spots.push([X, Y + 3, tw]); }
  return spots;
}
// რბილი ნათება ჰაერში ეკრანის წერტილთან
export function glow(G, x, y, r, a, c = '255,190,100') { if (a <= 0) return; G.save(); G.setTransform(1, 0, 0, 1, 0, 0); G.globalCompositeOperation = 'screen'; const q = G.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(0.35, `rgba(${c},${a * 0.36})`); q.addColorStop(1, `rgba(${c},0)`); G.fillStyle = q; G.fillRect(x - r, y - r, 2 * r, 2 * r); G.restore(); }
