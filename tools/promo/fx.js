// პატარა ეფექტები უჯრებში: ჩრდილი, ვარსკვლავები, მტვერი, ორთქლი, ოფლი. დრო კადრებია (30 წამში), წილადიც შეიძლება.
import { EASE } from './poses.js';
import { clamp, hash } from './cam.js';

export function shadow(g, x, y, rx, a = 0.34) { g.fillStyle = `rgba(22,16,38,${a})`; for (let j = -4; j <= 4; j++) { const w = Math.round(rx * Math.sqrt(1 - (j / 4.6) ** 2)); g.fillRect(Math.round(x - w), Math.round(y + j), w * 2, 1); } }
// ფიგურის ნამდვილი ჩრდილი მიწაზე: სილუეტი დაწოლილია; sx: გვერდზე გადახრა, sy: სიგრძე (წინ > 0, უკან < 0). stage: ბოლოს დახატული ფიგურა
export function cast(g, stage, x, y, { sx = -0.5, sy = 0.12, a = 0.3, c = [22, 16, 38], max = 250 } = {}) {
  const { w, h, out } = stage, W = g.canvas.width, H = g.canvas.height, n = Math.ceil(Math.abs(sy) * max) + 3, y0 = Math.round(y) - (sy < 0 ? n : 2), im = (stage.sh ||= {}), key = n * 1000 + 1;
  if (im.key !== key || im.W !== W) { im.key = key; im.W = W; im.d = new ImageData(W, n + 3); im.cv = document.createElement('canvas'); im.cv.width = W; im.cv.height = n + 3; im.g = im.cv.getContext('2d'); im.o = new Uint32Array(im.d.data.buffer); }
  im.o.fill(0); const col = ((c[2] << 16) | (c[1] << 8) | c[0]) >>> 0, step = Math.max(1, Math.floor(0.7 / Math.max(0.05, Math.abs(sy))));
  const row = v => { const hgt = y - v; return [hgt * sx, y + hgt * sy - y0]; };
  for (let v = Math.max(0, Math.floor(y - max)); v < Math.min(h, y + 1); v += Math.min(step, 2)) {
    const [dx, yy] = row(v), Y = Math.round(yy); if (Y < 0 || Y >= n + 3) continue; const al = Math.round(255 * a * (1 - 0.55 * clamp((y - v) / max))) << 24 >>> 0;
    for (let u = 0; u < w; u++) if (out[v * w + u]) { const X = Math.round(u + dx + x - w / 2); if (X >= 0 && X < W) im.o[Y * W + X] = (col | al) >>> 0; }
  }
  im.g.putImageData(im.d, 0, 0); g.drawImage(im.cv, 0, y0); void H;
}
// ოთხქიმიანი ვარსკვლავი; k 0..1: ჩნდება და ქრება
export function star(g, x, y, r, k, c = '#fff6cf') { const s = Math.round(r * Math.sin(clamp(k) * Math.PI)); if (s <= 0) return; g.fillStyle = c; g.fillRect(x - s, y, s * 2 + 1, 1); g.fillRect(x, y - s, 1, s * 2 + 1); const q = Math.floor(s / 2.4); if (q) g.fillRect(x - q, y - q, q * 2 + 1, q * 2 + 1); g.fillStyle = '#ffffff'; if (q > 1) g.fillRect(x - q + 1, y - q + 1, q * 2 - 1, q * 2 - 1); }
const ball = (g, x, y, r, c) => { for (let j = Math.ceil(-r); j <= r; j++) { const w = Math.round(Math.sqrt(Math.max(0, r * r - j * j))); if (!w) continue; g.fillStyle = c[j < -r * 0.2 ? 0 : j < r * 0.45 ? 1 : 2]; g.fillRect(Math.round(x - w), Math.round(y + j), w * 2, 1); } };
// თოვლის ან მტვრის ღრუბელი: t კადრი
export const DUST = ['#efe3cf', '#d8c6a8', '#b29c7c'], SNOWY = ['#ffffff', '#dce8f4', '#b4c8de'];
export function puff(g, x, y, t, { n = 9, dir = 0, c = SNOWY, size = 6, life = 14, seed = 0, up = 1 } = {}) {
  if (t < 0 || t > life) return; const k = t / life;
  for (let i = 0; i < n; i++) { const a = hash(i, seed) * 6.28, d = (4 + hash(i, seed, 2) * 13) * EASE.out(k); ball(g, x + Math.cos(a) * d + dir * 16 * EASE.out(k), y - (Math.abs(Math.sin(a)) * d * 0.75 + 3 * k) * up, size * (0.5 + hash(i, seed, 3) * 0.6) * (1 - k ** 2), c); }
}
// ორთქლი: რბილი ბურთულები, რომლებიც ზემოთ მიდის და იშლება. dx, dy: საით; t: კადრი დაწყებიდან
export function steam(g, x, y, t, { n = 7, life = 30, dx = 10, dy = -16, size = 6, a = 0.75, seed = 0, spread = 6, c = '255,255,255' } = {}) {
  for (let i = 0; i < n; i++) {
    const q = t - i * 1.6 - hash(i, seed) * 2; if (q < 0 || q > life) continue; const k = q / life, r = size * (0.35 + 0.9 * EASE.out(k)) * (0.7 + 0.5 * hash(i, seed, 1)), al = a * Math.min(1, k * 7) * (1 - k) ** 1.3;
    const X = x + dx * EASE.out(k) + (hash(i, seed, 2) - 0.5) * spread * (0.4 + k), Y = y + dy * k + (hash(i, seed, 3) - 0.5) * spread * 0.6; g.fillStyle = `rgba(${c},${al})`;
    for (let j = Math.ceil(-r); j <= r; j++) { const w = Math.round(Math.sqrt(Math.max(0, r * r - j * j))); if (w) g.fillRect(Math.round(X - w), Math.round(Y + j), w * 2, 1); }
  }
}
// ოფლის წვეთი: s = 0 პატარა, 1 დიდი
const DROP = [['.o.', 'obo', 'owb', '.o.'], ['..o..', '.obo.', '.obbo', 'obbbo', 'owbbo', 'owbbo', '.ooo.']], DC = { o: '#2f6da8', b: '#8fd4f8', w: '#ffffff' };
export function drop(g, x, y, s = 0) { const q = DROP[s], X = Math.round(x - q[0].length / 2), Y = Math.round(y - q.length / 2); q.forEach((r, j) => [...r].forEach((c, i) => { if (DC[c]) { g.fillStyle = DC[c]; g.fillRect(X + i, Y + j, 1, 1); } })); }
// ტრიალის ზოლები სხეულის გარშემო; half: -1 უკანა ნახევარი, 1 წინა
export function whirl(g, x, y, k, half, cols, h = 200) {
  if (k <= 0 || k >= 1) return; const a = Math.sin(k * Math.PI);
  for (let i = 0; i < 16; i++) { const yy = y - 12 - i * h / 15.4, rx = 34 + 14 * Math.sin(i * 1.7) + 8 * a, ph = i * 1.9 + k * 13; g.fillStyle = cols[i % cols.length]; for (let q = 0; q < 34; q++) { const t = ph + q * 0.05, s = Math.sin(t); if ((s > 0 ? 1 : -1) !== half || hash(i, q) > a * 1.15) continue; g.fillRect(Math.round(x + Math.cos(t) * rx), Math.round(yy + s * 7), 3, q > 24 ? 1 : 2); } }
}
