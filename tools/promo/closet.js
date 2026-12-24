// გარდერობის შიგნიდან დანახული კადრი: კარი იღება და იხურება, თავზე ტანსაცმელი ჰკიდია და ოდნავ ირხევა.
import { Bmp, hex, mix, clamp, fbm, tone, bay, hash } from '/landscape-art.js';

const pal = a => a.map(hex), INK = hex('#1a1625');
const WOOD = pal(['#24140d', '#3d2415', '#5a3519', '#7a4b28', '#9a6338', '#b07445']); // ლოგოს კაკლის ფერები (icon.svg)
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const ramp = c => { const b = hex(c); return [mix(b, INK, 0.72), mix(b, INK, 0.5), mix(b, INK, 0.28), mix(b, INK, 0.08), mix(b, [255, 246, 226], 0.2)]; };

// ერთი დაკიდებული ნივთი გვერდიდან: საკიდი, მხარი, ტანი და წინ ჩამოშვებული სახელო. side: -1 = მარცხენა მხარეს (შუქი მარჯვნიდან), 1 = მარჯვენა
function piece(w, h, color, side, seed, kind) {
  const PAD = 6, b = new Bmp(w + PAD * 2, h + 14), R = ramp(color), cx = b.w / 2, top = 12, short = kind === 'tee';
  for (let y = 0; y < 10; y++) { b.set(cx, y, hex(y < 2 ? '#eef2f3' : '#a3afb5')); b.set(cx + 1, y, hex('#5d666e')); }
  for (const [x, y] of [[-1, 0], [1, 0], [2, 1], [2, 2]]) b.set(cx + x, y, hex('#a3afb5'));
  for (let x = -w * 0.3; x <= w * 0.3; x++) b.set(cx + x, 10 + Math.abs(x) * 0.12, hex('#8a5a34')); // ხის საკიდი
  const cloth = (x0f, x1f, y0, y1, o = {}) => { for (let y = y0; y < y1; y++) {
    const v = (y - y0) / (y1 - y0), a = x0f(v, y), e = x1f(v, y);
    for (let x = Math.round(a); x < e; x++) {
      const u = (x - (a + e) / 2) / ((e - a) / 2), f = Math.sin(u * 4.6 + seed + Math.sin(v * 5 + seed) * 0.9) * 0.5 + Math.sin(u * 9 + seed * 2 + v * 2) * 0.24;
      let l = (o.l ?? 0.44) + f * (o.f ?? 0.22) - side * u * 0.32 + (fbm(x / 6, y / 14, seed + (o.s || 0), 2) - 0.5) * 0.14;
      if (kind === 'puffer') { const q = (y + Math.sin(u * 3) * 1.4) % 13; l += q < 1.4 ? -0.34 : q < 4 ? 0.14 : q > 10 ? -0.08 : 0; }
      if (kind === 'knit') l += ((x + y) & 1 ? 0.04 : -0.04) + (y > y1 - 8 ? ((x & 1) ? 0.12 : -0.12) : 0);
      if (kind === 'coat' && !o.sleeve && Math.abs(u + side * 0.55) < 0.06) l -= 0.3; // ლაცკანის ნაკეცი
      if (o.cuff && y > y1 - o.cuff) l += (y === y1 - o.cuff ? -0.4 : 0.05);
      const edge = x === Math.round(a) || x + 1 >= e || y >= y1 - 1 || (y === y0 && !o.sleeve);
      b.set(x, y, edge ? INK : tone(R, l, x, y, 0.7));
    }
  } };
  const hw = w / 2, sl = q => 0.3 + 0.7 * Math.sqrt(smooth(0, 1, q)), wob = (v, k) => 1 + 0.04 * Math.sin(v * 9 + seed + k), flare = kind === 'coat' || kind === 'parka' ? 0.14 : 0;
  cloth((v, y) => cx - hw * sl((y - top) / (h * 0.09)) * wob(v, 0) * (1 + flare * v), (v, y) => cx + hw * sl((y - top) / (h * 0.09)) * wob(v, 2) * (1 + flare * v), top, top + h);
  const s0 = cx + side * hw * 0.1, sw = hw * (short ? 0.74 : 0.6), y1 = top + Math.round(h * (short ? 0.34 : kind === 'coat' ? 0.6 : kind === 'parka' ? 0.66 : 0.8)); // სახელო
  cloth((v, y) => s0 - sw * sl((y - top) / (h * 0.1)) * (1 - 0.16 * v) - side * v * hw * 0.1, (v, y) => s0 + sw * sl((y - top) / (h * 0.1)) * (1 - 0.16 * v) - side * v * hw * 0.1, top + 2, y1, { l: 0.54, f: 0.17, s: 9, sleeve: true, cuff: kind === 'puffer' || kind === 'knit' ? 6 : short ? 3 : 5 });
  if (kind === 'parka') { const r = Math.round(w * 0.52); for (let y = -r; y < r * 1.3; y++) for (let x = -r; x <= r; x++) { const dx = x / r, dy = y / (y < 0 ? r * 0.8 : r * 1.3), d = dx * dx + dy * dy, X = cx - side * w * 0.1 + x, Y = top + r * 0.55 + y; if (d < 1 - hash(x >> 1, y >> 1, seed) * 0.3) b.set(X, Y, d > 0.32 ? tone(pal(['#a08a68', '#cbb691', '#ece0c6', '#fbf6ea']), 0.62 - side * dx * 0.4 - dy * 0.15 + (hash(x, y, 3) - 0.5) * 0.6, x, y) : tone(R, 0.18 - side * dx * 0.2, x, y)); } } // კაპიუშონის ბეწვი
  return { cv: b.canvas(), w: b.w, h: b.h, seed };
}

export class Closet {
  // W, H უჯრებში; z: ტანსაცმლის ზომა (1 = კაცუნას მასშტაბი); left/right: [ფერი, სიგანე, სიგრძე, სახეობა, ადგილი x]
  constructor(W, H, { z = 1, rail = 13, left, right } = {}) {
    Object.assign(this, { W, H, rail, z }); this.cx = W / 2;
    const mk = (l, side) => l.map(([c, w, h, k, at], i) => ({ ...piece(Math.round(w * z), Math.round(h * z), c, side, i * 2.3 + (side > 0 ? 1.1 : 0.4), k), side, at })); // at: ადგილი გაწეულ მდგომარეობაში
    this.left = mk(left, -1); this.right = mk(right, 1);
    this.leaf = this.door();
  }
  door() { // კარის შიდა მხარე: ჩარჩო და ორი ფიცარი
    const w = 64, h = 256, b = new Bmp(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const e = Math.min(x, w - 1 - x, y / 1.4, (h - 1 - y) / 1.4, Math.abs(y - h * 0.42) / 1.2), g = fbm(x / 3, y / 34, 8, 3) - 0.5;
      b.set(x, y, tone(WOOD, e < 1 ? 0.95 : e < 8 ? 0.62 + g * 0.5 : e < 9.4 ? 0.12 : 0.46 + g * 0.6, x, y));
    }
    return b;
  }
  // open: 0 = დაკეტილი, 1 = ბოლომდე ღია; კარი გარეთ იღება, ამიტომ თავისუფალი კიდე შორდება და პატარავდება
  doors(g, open, lit = open) {
    const { W, H, cx } = this, half = W / 2 - 3, Dist = W * 0.72, th = open * 119 * Math.PI / 180, im = g.getImageData(0, 0, W, H), d = im.data, lf = this.leaf;
    for (const s of [-1, 1]) {
      const X = q => -half + half * q * Math.cos(th), Z = q => half * q * Math.sin(th), sx = q => cx + s * -X(q) * (Dist / (Dist + Z(q))) ;
      const a = sx(0), e = sx(1), lo = Math.min(a, e), hi = Math.max(a, e);
      for (let x = Math.max(0, Math.floor(lo)); x < Math.min(W, Math.ceil(hi)); x++) {
        let l = 0, r = 1; for (let i = 0; i < 14; i++) { const m = (l + r) / 2; if ((sx(m) - x - 0.5) * (e - a) < 0) l = m; else r = m; } // ეკრანის სვეტი -> ადგილი კარზე
        const q = (l + r) / 2, f = Dist / (Dist + Z(q)), h2 = (H / 2 + 8) * f, y0 = H / 2 - h2, y1 = H / 2 + h2, tx = Math.min(lf.w - 1, Math.floor(q * lf.w));
        const shade = 0.34 + 0.5 * lit * (0.5 + 0.5 * q);
        for (let y = Math.max(0, Math.round(y0)); y < Math.min(H, y1); y++) { const ty = clamp(Math.floor((y - y0) / (y1 - y0) * lf.h), 0, lf.h - 1), i = (ty * lf.w + tx) * 4, o = (y * W + x) * 4; d[o] = lf.d[i] * shade; d[o + 1] = lf.d[i + 1] * shade; d[o + 2] = lf.d[i + 2] * (shade + 0.04); d[o + 3] = 255; }
      }
    }
    g.putImageData(im, 0, 0);
  }
  // spread: 0 = ტანსაცმელი შუაში ფარავს, 1 = გვერდებზე გაწეულია
  clothes(g, t, spread, dim = 0) {
    const { W, rail, cx } = this;
    g.fillStyle = '#c9d0d3'; g.fillRect(0, rail, W, 1); g.fillStyle = '#8b969c'; g.fillRect(0, rail + 1, W, 1); g.fillStyle = '#3a3f47'; g.fillRect(0, rail + 2, W, 1);
    for (const list of [this.left, this.right]) list.forEach((p, i) => {
      const s = p.side, home = p.at, near = cx + s * (8 + (list.length - 1 - i) * p.w * 0.5), x = near + (home - near) * spread;
      const amp = 1.2 + 5 * (1 - Math.abs(spread * 2 - 1)), sw = Math.sin(t * 2.1 + p.seed) * amp * 0.6 + Math.sin(t * 3.7 + p.seed * 2) * 0.5;
      let from = 0, cur = null; const at = y => Math.round(sw * (y / p.h) ** 1.4), X = Math.round(x - p.w / 2);
      for (let y = 0; y <= p.h; y++) { const q = y < p.h ? at(y) : NaN; if (cur === null) cur = q; else if (q !== cur) { g.drawImage(p.cv, 0, from, p.w, y - from, X + cur, rail - 1 + from, p.w, y - from); from = y; cur = q; } }
    });
    if (dim > 0) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(14,8,14,${dim})`; g.fillRect(0, 0, W, this.H); g.globalCompositeOperation = 'source-over'; }
  }
  posts(g, w = 3) { // კარადის კიდეები
    const { W, H } = this;
    for (const s of [0, 1]) for (let i = 0; i < w; i++) { g.fillStyle = i === w - 1 ? '#7a4b28' : i ? '#3d2415' : '#24140d'; g.fillRect(s ? W - 1 - i : i, 0, 1, H); }
    g.fillStyle = '#24140d'; g.fillRect(0, H - 4, W, 4); g.fillStyle = '#7a4b28'; g.fillRect(0, H - 5, W, 1); g.fillStyle = '#24140d'; g.fillRect(0, 0, W, 3);
  }
}
