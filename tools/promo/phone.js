// ტელეფონის კადრი: პიქსელური ტელეფონი და თითები, ეკრანზე კი საიტის ნამდვილი გვერდი (capture.mjs-ის სურათები).
import { Bmp, hex, mix, clamp, tone, hash } from '/landscape-art.js';
import { skinRamp } from './rig.js';

const INK = hex('#1a1625'), L = [-0.42, -0.58, 0.7];
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

// თითი ან ხელი: ჯაჭვი [[x, y, რადიუსი], ...] წვერიდან ძირისკენ; nail: ფრჩხილი წვერზე, fold: სახსრის ნაკეცები (მანძილი წვერიდან რადიუსებში)
function limb(b, chain, R, { nail = 0, folds = [], line = true, seed = 1 } = {}) {
  const at = [0]; for (let i = 1; i < chain.length; i++) at[i] = at[i - 1] + Math.hypot(chain[i][0] - chain[i - 1][0], chain[i][1] - chain[i - 1][1]);
  const [tx, ty, r0] = chain[0], ax = (chain[1][0] - tx) / at[1], ay = (chain[1][1] - ty) / at[1];
  const nailC = mix(R[4], [255, 226, 224], 0.55), nailT = mix(R[5], [255, 252, 246], 0.8);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    let best = 9e9, nx = 0, ny = 0, s = 0, rr = 1;
    for (let i = 0; i + 1 < chain.length; i++) {
      const [x0, y0, a] = chain[i], [x1, y1, c] = chain[i + 1], dx = x1 - x0, dy = y1 - y0, q = clamp(((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / (dx * dx + dy * dy), 0, 1), r = a + (c - a) * q, ex = x + 0.5 - x0 - dx * q, ey = y + 0.5 - y0 - dy * q, d = Math.hypot(ex, ey) - r;
      if (d < best) { best = d; nx = ex / r; ny = ey / r; s = at[i] + (at[i + 1] - at[i]) * q; rr = r; }
    }
    if (best > (line ? 1 : 0)) continue;
    if (best > 0) { b.set(x, y, INK); continue; }
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), dot = nx * L[0] + ny * L[1] + nz * L[2];
    let t = 0.2 + 0.72 * dot; const u = (x + 0.5 - tx) * -ay + (y + 0.5 - ty) * ax, w = (x + 0.5 - tx) * ax + (y + 0.5 - ty) * ay; // u: განივად, w: სიგრძეზე (წვერიდან)
    for (const f of folds) { const c = w - f * r0 - (u / rr) ** 2 * r0 * 0.16; if (Math.abs(c) < 0.6 && Math.abs(u) < rr * 0.72) t -= 0.22; else if (c > 0.6 && c < 1.8 && Math.abs(u) < rr * 0.6) t += 0.08; }
    let c = tone(R, clamp(t, 0, 1), x, y, 0.75);
    if (nail) { // ფრჩხილი: ოვალი წვერთან
      const nw = u / (r0 * 0.62), nl = (w - r0 * 0.12) / (r0 * 0.86), e = Math.abs(nw) ** 2.6 + Math.abs(nl) ** 2.6;
      if (e < 1) { const lit = 0.5 - nw * 0.35 + (nl < -0.62 ? 0.4 : 0); c = nl < -0.66 ? nailT : e > 0.86 ? mix(R[2], nailC, 0.35) : mix(mix(R[3], nailC, 0.8), [255, 255, 255], clamp(lit - 0.45, 0, 0.55) * (hash(x, y, seed) > 0.15 ? 1 : 0.6)); if (nw < -0.25 && nw > -0.5 && nl > -0.45 && nl < 0.35) c = mix(c, [255, 255, 255], 0.6); }
      else if (e < 1.32) c = mix(c, R[1], 0.45);
    }
    b.set(x, y, c);
  }
}

// საჩვენებელი თითი: წვერი (x, y), მოდის ქვემოდან მარჯვნიდან. k: ზომა
export function finger(W, H, { x, y, k = 1, cold = 0, press = 0, bend = 0 }) {
  const b = new Bmp(W, H), r = 11 * k * (1 + press * 0.05);
  limb(b, [[x, y, r], [x + 11 * k, y + 27 * k, r * 0.98], [x + (24 + bend) * k, y + 58 * k, r * 1.13], [x + (52 + bend * 2) * k, y + 112 * k, r * 1.26], [x + (96 + bend * 3) * k, y + 210 * k, r * 1.5]], skinRamp(cold), { nail: 1, folds: [2.35, 2.62, 5.3, 5.62], seed: 4 });
  return b.canvas();
}

const S = 6; // ერთი უჯრა = 6 პიქსელი
export const SCREEN = { x: 31, y: 84, w: 117, h: 216 }; // ეკრანი უჯრებში: 702x1296 პიქსელი
// ტელეფონის კორპუსი და მარცხენა ხელი (უჯრებში), ეკრანის ადგილი ღიაა
export function phoneBody(W, H, cold) {
  const { x, y, w, h } = SCREEN, back = new Bmp(W, H), b = new Bmp(W, H), front = new Bmp(W, H), R = skinRamp(cold), x0 = x - 5, x1 = x + w + 5, y0 = y - 14, y1 = y + h + 9, rad = 13;
  limb(back, [[96, 236, 40], [70, 300, 40], [44, 360, 38]], R); // ხელისგული და მაჯა ტელეფონის უკან
  const M = ['#0f1016', '#20222c', '#3a3e4c', '#7b8494', '#c6ced8'].map(hex);
  for (let j = y0 - 1; j <= y1; j++) for (let i = x0 - 1; i <= x1; i++) {
    const qx = Math.max(x0 + rad - i - 0.5, i + 0.5 - (x1 - rad), 0), qy = Math.max(y0 + rad - j - 0.5, j + 0.5 - (y1 - rad), 0), d = Math.hypot(qx, qy) - rad;
    if (d > 1) continue;
    const e = Math.min(i - x0, x1 - 1 - i, j - y0, y1 - 1 - j, -d);
    if (i >= x && i < x + w && j >= y && j < y + h) continue;
    b.set(i, j, d > 0 ? INK : e < 1 ? (i + j < (x0 + y0 + x1 + y1) / 2 - 40 ? M[4] : M[3]) : e < 2 ? M[2] : M[0]);
  }
  for (let i = -6; i <= 6; i++) for (let j = 0; j < 3; j++) if (Math.abs(i) < 6 || j === 1) b.set(x + w / 2 + i, y0 + 5 + j, M[2]); // დინამიკი
  b.set(x + w / 2 + 14, y0 + 6, hex('#2f5f9a')); b.set(x + w / 2 + 15, y0 + 6, hex('#7fb4e8'));
  for (let j = 0; j < 22; j++) { b.set(x1, y + 40 + j, M[3]); b.set(x1 + 1, y + 40 + j, INK); } // ღილაკი გვერდზე
  [[158, 0], [184, 1.5], [209, 1], [232, -2]].forEach(([fy, dx], i) => limb(front, [[x1 + dx - (i === 3 ? 0 : 1), fy, i === 3 ? 8.5 : 10], [x1 + 13 + dx, fy + 3, i === 3 ? 9 : 10.8], [x1 + 30, fy + 10, 11.5]], R, { nail: 1, folds: [1.9, 2.15], seed: i + 2 })); // თითები მარჯვენა კიდეზე
  limb(front, [[x0 - 1, 206, 11.5], [x0 - 6, 234, 12], [x0 - 13, 266, 15.5], [x0 - 14, 330, 24]], R, { nail: 1, folds: [2.3, 2.6], seed: 9 }); // მარცხენა ცერი
  return { back: back.canvas(), body: b.canvas(), front: front.canvas() };
}
