// კინოდარბაზი ეკრანის მხრიდან (film3.js): წითელი სავარძლები, პროექტორის სარკმელი, მაყურებლები და პოპკორნი.
import { Bmp, hex, mix, fbm, hash } from '/landscape-art.js';
import { pal, tone, smooth } from './room.js';
import { relight } from './street.js';

const INK = hex('#1a1625'), WALL = pal(['#1c1430', '#2a1c42', '#3b2856', '#50386c', '#6c5088']), SEAT = pal(['#4a0f1c', '#741a28', '#a02634', '#c93e46', '#ea6c66', '#f9a08c']), GOLD = pal(['#7a4a18', '#b07a26', '#e0ac40', '#ffdf8a']), HOT = hex('#fff3c8'), SKINS = ['#8a5a44', '#b98262', '#d9a582', '#a06c50'], HAIRS = ['#1d1620', '#3a2218', '#6a3f22', '#28202c'];
// სავარძელი წინიდან: მომრგვალებული ზურგი, ნაკერები და კიდე. cx: შუა, w: სიგანე, y0: ზედა კიდე
function chair(b, cx, y0, w, y1, dim = 1) {
  const h = w / 2; for (let y = Math.round(y0); y < Math.min(b.h ?? 384, y1); y++) for (let x = Math.round(cx - h); x < Math.round(cx + h); x++) {
    const u = (x + 0.5 - cx) / h, v = y - y0, R = w * 0.2, k = v < R ? Math.sqrt(Math.max(0, 1 - ((R - v) / R) ** 2)) : 1, edge = 1 - (1 - k) * 0.4, a = Math.abs(u) / edge; if (a > 1) continue;
    const rim = a > 1 - 2 / h || v < 1.2, pipe = a > 1 - 7 / h || v < 5, seam = !pipe && Math.abs(((x - cx) / (w / 4)) % 1) < 0.05, tuft = !pipe && !seam ? 0.1 * Math.cos((x - cx) / (w / 4) * 2 * Math.PI) : 0, t = pipe ? 0.72 - u * 0.12 : 0.56 - u * 0.16 - v / 190 - tuft + (v < 9 ? -0.16 : 0);
    b.set(x, y, (rim ? INK : seam ? SEAT[0] : tone(SEAT, t + (fbm(x / 5, y / 5, 3, 2) - 0.5) * 0.16, x, y)).map(c => c * dim));
  }
}
// სკამი: ბალიში, მის ქვეშ ჩრდილი. სახელური ცალკეა (წინ იხატება)
function cushion(b, cx, y0, w, dim = 1) {
  const h = w / 2; for (let y = y0; y < y0 + 44; y++) for (let x = Math.round(cx - h); x < Math.round(cx + h); x++) { const u = (x + 0.5 - cx) / h, v = y - y0, k = v < 6 ? Math.sqrt(1 - ((6 - v) / 6) ** 2) : 1, a = Math.abs(u) / (1 - (1 - k) * 0.12); if (a > (v > 27 ? 0.9 : 1)) continue; b.set(x, y, (v > 27 ? mix(SEAT[0], INK, Math.min(1, 0.55 + (v - 27) / 30)) : a > 1 - 2 / h || v < 1 || v === 27 ? INK : tone(SEAT, (v < 9 ? 0.86 : 0.62) - u * 0.14 - v / 90 + (fbm(x / 5, y / 4, 6, 2) - 0.5) * 0.16, x, y)).map(c => c * dim)); }
}
const armrest = (b, cx, y0) => { for (let y = y0; y < 330; y++) for (let x = -7; x < 7; x++) { const v = y - y0, edge = x === -7 || x === 6 || v === 0 || v === 9; if (v > 9 && (x < -5 || x > 4)) continue; b.set(cx + x, y, edge || (v > 9 && (x === -5 || x === 4)) ? INK : v < 9 ? tone(pal(['#241a24', '#3a2a36', '#54404c', '#76606a']), 0.8 - v * 0.05 - x * 0.03, cx + x, y) : tone(SEAT, 0.3 - (v - 9) / 160, cx + x, y)); } };
export const SEATS = 41, REST = 283; // SEATS: სავარძლის შუა ეკრანის შუიდან; REST: სახელურის ზედა კიდე: აქ დგას პოპკორნი
export function buildHall(W = 256, H = 384, cx = 128) {
  const b = new Bmp(W, H), em = new Float32Array(W * H), X = v => cx + v, box = (x0, y0, x1, y1, f, e = 0) => { for (let y = Math.max(0, Math.round(y0)); y < Math.min(H, Math.round(y1)); y++) for (let x = Math.max(0, Math.round(x0)); x < Math.min(W, Math.round(x1)); x++) { const c = f(x, y, (x - x0) / (x1 - x0), (y - y0) / (y1 - y0)); if (c) { b.set(x, y, c); em[y * W + x] = e; } } };
  box(0, 0, W, H, (x, y) => { const s = ((x - cx + 520) % 26) / 26; return tone(WALL, 0.42 + 0.22 * Math.sin(s * Math.PI) - (s < 0.05 ? 0.4 : 0) + (fbm(x / 3, y / 24, 4, 2) - 0.5) * 0.2, x, y); }); // ქსოვილის პანელები
  box(0, 146, W, 151, (x, y, u, v) => (v > 0.8 ? INK : tone(GOLD, 0.6 - v * 0.6, x, y)));
  const lamps = []; for (const v of [-103, 103]) { const lx = X(v); for (let j = 0; j < 26; j++) { const w = 9 - Math.abs(j - 6) * 0.42; box(lx - w, 104 + j, lx + w, 105 + j, (x, y, u) => (u < 0.12 || u > 0.9 ? INK : mix(HOT, hex('#f0a040'), j / 26)), 1); } box(lx - 4, 129, lx + 4, 134, () => GOLD[1]); lamps.push([lx, 112, 46, 0.7]); } // კედლის ლამპები
  const eye = [X(0), 118]; box(X(-22), 106, X(22), 131, (x, y, u, v) => (u < 0.04 || u > 0.95 || v < 0.06 || v > 0.93 ? INK : u < 0.1 || u > 0.9 || v < 0.15 || v > 0.84 ? tone(GOLD, 0.7 - v * 0.4, x, y) : hex('#120c1e'))); // პროექტორის სარკმელი
  for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const d = Math.hypot(x, y); if (d < 6.4) { b.set(eye[0] + x, eye[1] + y, d < 4.6 ? HOT : hex('#c9d8ff')); em[(eye[1] + y) * W + eye[0] + x] = 1; } } lamps.push([...eye, 60, 0.6]);
  for (const [y, w, n, dim, seed] of [[172, 34, 9, 0.5, 1], [192, 42, 7, 0.66, 2]]) for (let i = 0; i < n; i++) { const sx = cx + (i - (n - 1) / 2) * (w + 2); chair(b, sx, y, w, H, dim); // უკანა რიგები და მაყურებლები
    if (hash(i, seed, 5) > 0.42 && Math.abs(sx - cx) > 14) { const r = w * 0.23, hy = y - r * 0.1, sk = hex(SKINS[Math.floor(hash(i, seed, 1) * 4)]), hr = hex(HAIRS[Math.floor(hash(i, seed, 2) * 4)]), tee = hex(['#36506e', '#6a4a7a', '#3f6a58', '#8a6a3a'][Math.floor(hash(i, seed, 3) * 4)]), dk = c => c.map(v => v * dim * 0.95);
      box(sx - r * 1.7, hy + r * 1.2, sx + r * 1.7, hy + r * 5, (x, yy, u, v) => (Math.abs(u - 0.5) > 0.5 - 0.25 * Math.max(0, 0.2 - v) / 0.2 ? null : u < 0.05 || u > 0.94 ? INK : dk(tee))); box(sx - r - 1, hy - r * 1.35, sx + r + 1, hy + r * 1.35, (x, yy, u, v) => { const d = Math.hypot((u - 0.5) * 2, (v - 0.5) * 2); return d > 1 ? null : d > 0.86 ? INK : v < 0.36 + 0.1 * Math.abs(u - 0.5) ? dk(hr) : Math.abs(v - 0.54) < 0.05 && Math.abs(Math.abs(u - 0.5) - 0.2) < 0.06 ? INK : (v > 0.76 && v < 0.82 && Math.abs(u - 0.5) < 0.13) || (v > 0.69 && v < 0.77 && Math.abs(Math.abs(u - 0.5) - 0.17) < 0.045) ? hex('#5a2430') : dk(sk); }); } }
  box(0, 304, W, H, (x, y) => { const p = (y - 280) / 104, u = (x - cx) / (0.5 + p), z = 40 / (p + 0.2), m = Math.abs(((u % 30) + 30) % 30 - 15) / 15 + Math.abs(((z % 12) + 12) % 12 - 6) / 6; return tone(pal(['#170e22', '#25172f', '#38213f', '#5a2f4c', '#8a4a58']), 0.3 + (Math.abs(m - 0.9) < 0.16 ? 0.3 : 0) + 0.12 * p + (fbm(x / 4, y / 3, 9, 2) - 0.5) * 0.15, x, y); }); // ხალიჩა
  for (const v of [-SEATS, SEATS, -3 * SEATS, 3 * SEATS]) { const dim = Math.abs(v) > SEATS ? 0.8 : 0.95; chair(b, X(v), 212, SEATS * 2 - 4, 290, dim * 0.68); cushion(b, X(v), 276, SEATS * 2 - 8, dim); }
  const front = new Bmp(W, H); for (const v of [-2, 0, 2]) armrest(front, X(v * SEATS), REST);
  return { cv: relight(b, em, [...lamps, [cx, 270, 160, 0.6]], [0.62, 0.6, 0.78], [8, 6, 18]).canvas(), front: front.canvas(), eye, lamps, W, H };
}
// ზოლიანი ვედრო პოპკორნით; k: რამდენი დარჩა
export function popcorn(k = 1) {
  const w = 40, h = 48, b = new Bmp(w, h), top = 17; for (let y = top; y < h - 1; y++) { const v = (y - top) / (h - top), r = 16 - v * 4.5; for (let x = Math.ceil(20 - r); x < 20 + r; x++) { const u = (x + 0.5 - 20) / r, s = Math.floor((u + 1) * 3.5) & 1; b.set(x, y, Math.abs(u) > 1 - 1.4 / r || y === h - 2 ? INK : v < 0.08 ? hex('#fff7ea') : (s ? hex('#fff3e4') : hex('#d8323c')).map(c => c * (0.98 - 0.28 * Math.max(0, u)))); } }
  const Q = [[8, 15], [15, 16], [22, 15], [29, 16], [33, 14], [11, 11], [18, 10], [25, 11], [30, 10], [15, 6], [22, 5], [27, 7]]; Q.slice(0, Math.round(5 + 7 * k)).forEach(([x, y], i) => { for (let j = -4; j <= 4; j++) for (let q = -4; q <= 4; q++) { const d = Math.hypot(q, j) + 0.7 * Math.sin(Math.atan2(j, q) * 3 + i); if (d < 4.1) b.set(x + q, y + j, d > 3.3 ? INK : j < -1 || (q < 0 && j < 1) ? hex('#fffdf2') : (i + q) % 3 === 0 ? hex('#f5c95a') : hex('#fbe7b4')); } });
  return b.canvas();
}
