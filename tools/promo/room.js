// კაცუნას ოთახი: კედელი, ფანჯარა (გარეთ საიტის ნამდვილი პეიზაჟია), საწოლი, საათი, რადიატორი, ხალიჩა და კატა.
// ყველაფერი კოდითაა დახატული, იგივე პიქსელური წესით, რაც პეიზაჟი (public/landscape-art.js).
import { Bmp, hex, mix, clamp, fbm, tone as dither, bay, hash } from '/landscape-art.js';

const pal = a => a.map(hex);
// ფერებს შორის შუალედური ტონებიც ჩაერთვება, ამიტომ გადასვლა რბილია და წერტილები თითქმის არ ჩანს
const fine = new WeakMap(), finer = r => { if (!fine.has(r)) fine.set(r, r.flatMap((c, i) => (i ? [mix(r[i - 1], c, 1 / 3), mix(r[i - 1], c, 2 / 3), c] : [c]))); return fine.get(r); };
const tone = (r, t, x, y, d = 0.8) => dither(finer(r), t, x, y, d);
export { pal, tone, smooth };
const WALL_HIS = pal(['#24414b', '#2f525d', '#3d6872', '#4d7d86', '#62949a', '#7fabae']);
const WALL_HER = pal(['#6a3f55', '#855068', '#a0657c', '#b97e92', '#cd9aa8', '#e2bcc4']); // გოგოს ოთახი (film3.js): ვარდისფერი
const WOOD = pal(['#3f2617', '#5a3822', '#7a4f30', '#97683f', '#b58352', '#d2a36c']);
const CREAM = pal(['#8d8372', '#b3a78f', '#d3c7ad', '#ece2cb', '#faf4e6']);
const CURT = pal(['#4a1720', '#66222c', '#87303b', '#a5434b', '#c05c60']);
const QUILT = pal(['#7d4c18', '#a86f24', '#d0963a', '#eab85a', '#f8d78c']);
const LINEN = pal(['#7f95ab', '#a9bccd', '#d0dde7', '#eef4f8', '#ffffff']);
const METAL = pal(['#8b969c', '#b0babe', '#d0d8da', '#e9eeef', '#ffffff']);
const INK = hex('#1a1625');
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

// ოთახის პერსპექტივა: ჰორიზონტი yh, კედელი და იატაკი ხვდება wallY-ზე, კაცუნა დგას footY-ზე (კაცუნა 250 უჯრა = 1.75 მ)
// clock: საათზე რომელი საათია; sun: 0 = ღრუბლიანი დილა, 1 = ფანჯრიდან მზე ანათებს
export function buildRoom(W = 216, H = 384, { k = 1, cx = W / 2, footY = 356, clock = 8, sun = 0, her = false } = {}) {
  const WALL = her ? WALL_HER : WALL_HIS;
  const yh = footY - 172 * k, wallY = Math.round(footY - 64 * k), b = new Bmp(W, H), X = v => cx + v * k, Y = v => footY + (v - 356) * k; // v: 216x384 კადრის კოორდინატი (შუა x = 0)
  const box = (x0, y0, x1, y1, f) => { for (let y = Math.round(y0); y < Math.round(y1); y++) for (let x = Math.round(x0); x < Math.round(x1); x++) { const c = f(x, y, (x - x0) / (x1 - x0), (y - y0) / (y1 - y0)); if (c) b.set(x, y, c); } };
  const line = (x0, y0, x1, y1, c, w = 1) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) for (let j = 0; j < w; j++) b.set(Math.round(x0 + (x1 - x0) * i / n) + j, Math.round(y0 + (y1 - y0) * i / n), c); };
  const win = { x0: Math.round(X(16)), x1: Math.round(X(96)), y0: Math.round(Y(76)), y1: Math.round(Y(190)) }, wcx = (win.x0 + win.x1) / 2, wcy = (win.y0 + win.y1) / 2;

  // კედელი: ზოლიანი შპალერი, ფანჯრიდან ცივი შუქი, კუთხეებში ჩრდილი
  box(0, 0, W, wallY, (x, y) => {
    const u = (x - cx) / k, d = Math.hypot((x - wcx) / 1.1, y - wcy) / k, l = 0.42 + 0.42 * Math.exp(-(((d - 40) / 70) ** 2)) - 0.22 * smooth(60, 150, -u) - 0.16 * smooth(150, 10, Y(y) / 1) * 0 - 0.2 * smooth(120, 0, (y - 0) / k) * 0.6;
    const s = ((Math.floor(u) % 20) + 20) % 20, stripe = s < 10 ? 0.045 : 0, thread = s === 0 || s === 10 ? -0.09 : 0;
    const v = ((Math.floor(y / k) % 16) + 16) % 16, motif = (s === 4 || s === 5) && (v === 7 || v === 8) ? 0.13 : (s === 3 || s === 6) && v === 7.5 ? 0.1 : 0;
    return tone(WALL, l + stripe + thread + motif + (fbm(x / 9, y / 9, 3, 2) - 0.5) * 0.05, x, y, 0.7);
  });
  // პლინტუსი
  box(0, wallY - 9 * k, W, wallY, (x, y, u, v) => tone(CREAM, (v < 0.14 ? 0.95 : v < 0.3 ? 0.55 : 0.72) - 0.35 * smooth(10, 120, -(x - cx) / k) - (v > 0.9 ? 0.4 : 0), x, y));

  // შუქის ლაქა ფანჯრიდან: იატაკზე და ხალიჩაზე
  const GLOW = sun ? [255, 232, 176] : [214, 232, 246], patch = (wx, z) => { const lx = wx * 100, q = 1.42 - z, w = 72 - q * 6, u = (lx - 6 + q * 40) / w; return z > 0.72 && z < 1.42 && u > 0 && u < 1 && Math.abs(u - 0.5) > 0.03 && Math.abs(z - 1.2) > 0.014 ? 1 : 0; };
  // იატაკი: ფიცრები პერსპექტივაში
  for (let y = wallY; y < H; y++) for (let x = 0; x < W; x++) {
    const p = (y - yh) / k, wx = (x - cx) / k / p, z = 172 / p, q = wx * 7.4 + 40, i = Math.floor(q), f = q - i, off = hash(i, 5) * 3, zz = z * 2.1 + off, seam = f < 0.012 * 172 / p + 0.012 || Math.abs(zz - Math.round(zz)) < 0.008 * z;
    const grain = fbm(wx * 60, z * 5 + i * 9, 12, 3) - 0.5, t = 0.52 + (hash(i, Math.round(zz + 0.5), 9) - 0.5) * 0.2 + grain * 0.4 - 0.12 * smooth(0, 14, wallY + 14 - y) + 0.1 * smooth(wallY, H, y);
    const lit = patch(wx, z);
    let c = seam ? mix(WOOD[0], WOOD[1], 0.4) : tone(WOOD, t + lit * 0.17, x, y, 0.6); if (lit) c = mix(c, GLOW, 0.2 + 0.16 * sun);
    b.set(x, y, c);
  }
  // კედლის ძირას ჩრდილი
  box(0, wallY, W, wallY + 5 * k, (x, y, u, v) => (bay(x, y) > v * 1.1 ? mix([b.d[(y * W + x) * 4], b.d[(y * W + x) * 4 + 1], b.d[(y * W + x) * 4 + 2]], INK, 0.45) : null));

  // ხალიჩა: ქართული ფარდაგის ნახჭი
  const RUG = { m: pal(['#6d1f2a', '#8f2d36', '#ad4046']), c: pal(['#c9b48c', '#e6d5ae', '#f7ecd0']), n: pal(['#1f2f47', '#2c4362', '#3f5b80']), g: pal(['#a8701f', '#d49a36', '#efc15c']) };
  for (let y = Math.round(yh + 128 * k); y < Math.min(H, yh + 202 * k); y++) {
    const p = (y - yh) / k, z = 172 / p, v = (z - 172 / 202) / (172 / 128 - 172 / 202) * 2 - 1; // v: -1 ახლოს, 1 შორს
    for (let x = 0; x < W; x++) {
      const u = (x - cx) / k / p / 0.47; if (Math.abs(u) > 1.0) { if (Math.abs(u) < 1.05 && hash(Math.floor((v + 1) * 26), u > 0 ? 1 : 2) > 0.35) b.set(x, y, RUG.c[1]); continue; }
      const au = Math.abs(u), av = Math.abs(v), e = Math.min(1 - au, (1 - av) * 0.8), n = (hash(x, y, 7) - 0.5) * 0.7; let r = RUG.m;
      const U = u * 6, V = v * 3.4, dia = Math.abs(((U + 60) % 2) - 1) + Math.abs(((V + 60) % 2) - 1), zig = Math.abs((((au > av ? v * 9 : u * 13) + 60) % 1) - 0.5) * 2;
      if (e < 0.05) r = RUG.n; else if (e < 0.08) r = RUG.c; else if (e < 0.19) r = (e - 0.08) / 0.11 < zig ? RUG.g : RUG.n; else if (e < 0.22) r = RUG.c;
      else if (dia < 0.34) r = RUG.c; else if (dia < 0.55) r = RUG.n; else if (dia < 0.72) r = RUG.g;
      const c = r[clamp(Math.round(1 + n - (v > 0.8 ? 0.4 : 0)), 0, 2)]; b.set(x, y, patch((x - cx) / k / p, z) ? mix(c, GLOW, 0.14 + 0.2 * sun) : c);
    }
  }

  // საწოლი მარცხნივ: თავი კედელთან, საბანი გვერდზე ჩამოშლილი
  const P = (m, sc, h) => [cx + m * sc * k, yh + (1.2 - h) * sc * k * (172 / 1.2 / 143.3)]; // m: მეტრი შუიდან, sc: მასშტაბი (უჯრა/მეტრი), h: სიმაღლე
  { const far = 92, near = 150, R0 = -0.66, top = 0.52;
    const [hx, hy] = P(R0 + 0.05, far - 1, 0.98); box(0, hy, hx, P(0, far, 0.4)[1], (x, y, u, v) => (x > hx - 2 || y < hy + 2 ? WOOD[4] : x > hx - 3 || y < hy + 3 ? WOOD[1] : tone(WOOD, 0.46 + (fbm(x / 14, y / 3, 5, 2) - 0.5) * 0.5, x, y))); // საწოლის თავი
    const y0 = P(0, far, top)[1], y1 = P(0, near, top)[1];
    for (let y = Math.round(y0); y < H; y++) {
      const s = clamp((y - y0) / (y1 - y0), 0, 1), sc = far + (near - far) * s, ex = P(R0, sc, 0)[0]; // ზედაპირის მარჯვენა კიდე
      if (y <= y1) for (let x = 0; x < ex; x++) { // ლეიბი და საბანი ზემოდან
        const pillow = s < 0.44, f = fbm(x / 7, y / 5, 21, 3), cr = fbm((x + 2) / 7, (y + 1) / 5, 21, 3), wave = ex - 3 * Math.sin(y * 0.6) ;
        if (pillow) { const px = (x - ex * 0.34) / (ex * 0.52), py = (s - 0.21) / 0.24, e = Math.abs(px) ** 3.2 + Math.abs(py) ** 2.6; b.set(x, y, e < 1 ? tone(LINEN, 0.8 - py * 0.3 + (f - cr) * 2.4 - (e > 0.8 ? 0.22 : 0), x, y) : tone(LINEN, 0.42 + (f - cr) * 2, x, y)); }
        else b.set(x, y, tone(QUILT, 0.62 + (f - cr) * 3.4 + (s < 0.52 ? 0.24 : 0), x, y));
        void wave;
      }
      // გვერდი: კიდიდან იატაკამდე
    }
    for (let x = 0; x < P(R0, far, 0)[0] + 1; x++) { // გვერდითი და წინა კალთა
      let s; { const xn = P(R0, near, 0)[0]; s = x < xn ? 1 : 1 - (x - xn) / (P(R0, far, 0)[0] - xn); }
      const sc = far + (near - far) * s, yt = P(0, sc, top)[1], yb = P(0, sc, 0)[1], fold = Math.sin(x * 0.55 + Math.sin(x * 0.17) * 2), drop = yt + (yb - yt) * (s > 0.5 ? 0.78 + fold * 0.05 : 0.5 + s * 0.5);
      for (let y = Math.round(yt); y < Math.min(H, yb); y++) { const v = (y - yt) / (yb - yt);
        b.set(x, y, y < drop && s > 0.3 ? tone(QUILT, (x < P(R0, near, 0)[0] ? 0.46 : 0.3) + fold * 0.17 - v * 0.12 + (y > drop - 2 ? -0.25 : 0), x, y) : y < drop ? tone(LINEN, 0.3 + fold * 0.12, x, y) : v > 0.94 ? INK : tone(WOOD, 0.24 + (hash(x >> 2, y) - 0.5) * 0.1, x, y)); }
    }
  }

  // საათი
  { const cX = X(-74), cY = Y(112), r = 14 * k; for (let y = -Math.ceil(r); y <= r; y++) for (let x = -Math.ceil(r); x <= r; x++) { const d = Math.hypot(x, y) / r; if (d > 1.02) continue; b.set(cX + x, cY + y, d > 0.9 ? INK : d > 0.76 ? tone(WOOD, 0.75 - (x + y) / r * 0.25, x + 40, y + 40) : tone(CREAM, 0.95 - (x + y) / r * 0.12, x + 40, y + 40)); }
    for (let i = 0; i < 12; i++) { const a = i / 6 * Math.PI, q = r * 0.62; b.set(Math.round(cX + Math.sin(a) * q), Math.round(cY - Math.cos(a) * q), i % 3 ? CREAM[0] : INK); }
    const hand = (a, l, w) => line(cX, cY, cX + Math.sin(a) * l * r, cY - Math.cos(a) * l * r, INK, w); hand(clock / 6 * Math.PI, 0.36, k > 1.4 ? 2 : 1); hand((clock % 1) * 2 * Math.PI, 0.55, 1); b.set(cX, cY, CURT[3]); }
  // ჩარჩო: პატარა მთები
  { const x0 = X(-92), y0 = Y(140), w = 30 * k, h = 38 * k; box(x0 - 1, y0 - 1, x0 + w + 1, y0 + h + 1, () => INK); box(x0, y0, x0 + w, y0 + h, (x, y, u, v) => tone(WOOD, v < 0.06 || u < 0.08 ? 0.85 : 0.5, x, y));
    box(x0 + 3 * k, y0 + 3 * k, x0 + w - 3 * k, y0 + h - 3 * k, (x, y, u, v) => { const m = 0.42 + 0.28 * Math.abs(u - 0.62) * 1.6 + (fbm(u * 6, 1, 3, 2) - 0.5) * 0.12, m2 = 0.66 + 0.1 * Math.sin(u * 7); return v > m2 ? tone(pal(['#2f5d46', '#4b8060', '#77a878']), 0.6 - (v - m2), x, y) : v > m ? (v < m + 0.13 ? hex('#f4f7fa') : tone(pal(['#5f7490', '#8195ad', '#a9b9cb']), 0.7 - (u - 0.6), x, y)) : tone(pal(['#f0a077', '#f7c68c', '#fde6b4']), v * 1.9, x, y); }); }

  // რადიატორი ფანჯრის ქვეშ
  { const x0 = X(24), x1 = X(90), y0 = Y(214), y1 = Y(270); box(x0 + 3 * k, y1, x0 + 6 * k, wallY, () => METAL[0]); box(x1 - 6 * k, y1, x1 - 3 * k, wallY, () => METAL[0]);
    const n = 9; for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * i / n, z = (x1 - x0) / n; box(a, y0, a + z, y1, (x, y, u, v) => { const e = Math.abs(u - 0.45) * 2; if (u > 0.86 || (v < 0.03 && e > 0.6)) return mix(METAL[0], INK, 0.45); return tone(METAL, 0.86 - Math.max(0, u - 0.3) * 0.9 - (v < 0.05 ? -0.1 : v > 0.94 ? 0.3 : 0) - (Math.abs(v - 0.14) < 0.02 || Math.abs(v - 0.86) < 0.02 ? 0.25 : 0), x, y); }); } }

  // ფანჯარა: ღიობი გამჭვირვალეა (უკან პეიზაჟი იხატება), ჩარჩო, რაფა
  { const { x0, x1, y0, y1 } = win, f = Math.round(4 * k), mid = Math.round((x0 + x1) / 2);
    box(x0 - f - 1, y0 - f - 1, x1 + f + 1, y1 + f, () => INK);
    box(x0 - f, y0 - f, x1 + f, y1 + f, (x, y) => tone(CREAM, x < x0 - f + 2 || y < y0 - f + 2 ? 1 : x >= x1 + f - 1 ? 0.35 : 0.78, x, y));
    const clear = (a, c, d, e) => { for (let y = c; y < e; y++) for (let x = a; x < d; x++) b.d[(y * W + x) * 4 + 3] = 0; };
    const bar = Math.max(2, Math.round(3 * k)), my = Math.round(y0 + (y1 - y0) * 0.3);
    for (const [a, d] of [[x0, mid - bar / 2 | 0], [mid + bar / 2 | 0, x1]]) for (const [c, e] of [[y0, my], [my + bar - 1, y1]]) { clear(a, c, d, e); line(a, c, d - 1, c, CREAM[0]); line(a, c, a, e - 1, CREAM[0]); }
    box(x0 - f - 5 * k, y1 + f - 1, x1 + f + 5 * k, y1 + f + 6 * k, (x, y, u, v) => (v > 0.86 ? mix(WALL[0], INK, 0.4) : v < 0.2 ? CREAM[4] : tone(CREAM, 0.7 - v * 0.3, x, y))); }

  const front = new Bmp(W, H); // ფარდები კატის და თოვლის წინ
  { const { x0, x1, y0, y1 } = win, rodY = y0 - 13 * k;
    for (let x = Math.round(x0 - 18 * k); x < x1 + 18 * k; x++) for (let j = 0; j < 3 * k; j++) front.set(x, rodY + j, j < 1 ? hex('#ffe09a') : j < 2 * k ? hex('#d49a36') : hex('#8a5a1c'));
    for (const s of [-1, 1]) for (let y = Math.round(rodY + 1); y < y1 + 20 * k; y++) { // ფარდა: ზემოთ ფართო, თასმასთან ვიწრო
      const v = (y - rodY) / (y1 + 20 * k - rodY), tie = 0.62, w = (v < tie ? 27 - 15 * smooth(0.1, tie, v) : 12 + 7 * smooth(tie, 1, v)) * k, e0 = s < 0 ? x0 - 17 * k : x1 + 17 * k - w, e1 = e0 + w;
      for (let x = Math.round(e0); x < e1; x++) { const u = (x - e0) / w, f = Math.sin((s < 0 ? u : 1 - u) * 17 + 0.6), band = Math.abs(v - tie) < 0.016;
        front.set(x, y, band ? tone(pal(['#a8701f', '#d49a36', '#ffe09a']), 0.9 - u * 0.5, x, y) : x === Math.round(e0) || x >= e1 - 1 ? mix(CURT[0], INK, 0.5) : tone(CURT, 0.5 + f * 0.3 - (v > tie ? 0.05 : 0) - Math.abs(u - 0.5) * 0.2, x, y)); } } }
  return { cv: b.canvas(), front: front.canvas(), win, yh, wallY, footY, W, H, k, sill: Math.round(win.y1 + 3 * k), X, Y };
}

// ---------- კატა რაფაზე ----------
// ზურგიდან (თოვლს უყურებს) და სახით (look = 1); კუდი რაფიდან ჩამოკიდულია და ირხევა
const CAT = { back: [
  '.....o..........o.....', '....oao........oao....', '....oaao.oooo.oaao....', '....oaaaoaddaoaaao....', '...oaaaaaaddaaaaaao...', '...oaaaaaaddaaaaaao...', '...oaaaaaaaaaaaaaao...', '...oaaaaaaaaaaaaaao...', '....oaaaaaaaaaaaao....', '....oaaaaaaaaaaaao....', '...oaaaaaaaaaaaaaao...',
  '..oaaaaaaaddaaaaaaao..', '..oaaaaaaaddaaaaaaao..', '.oaaadaaaaaaaaaadaaao.', '.oaaaddaaaddaaaddaaao.', '.oaaaaaaaaddaaaaaaaao.', 'oaaaadaaaaaaaaaadaaaao', 'oaaaaddaaaddaaaddaaaao', 'oaaaaaaaaaddaaaaaaaaao', 'oaaaaaaaaaaaaaaaaaaaao', 'oaaaaaaaaaaaaaaaaaaaao', '.oaaaaaaaaaaaaaaaaaao.', '..oooooooooooooooooo..'],
face: [
  '.....o..........o.....', '....oao........oao....', '....oapo.oooo.opao....', '....oappoaddaoppao....', '...oaaaaadaadaaaaao...', '...oaaaaaaddaaaaaao...', '...oaakkaaaaaakkaao...', '...oakgkaaaaaakgkao...', '...oaakkawwwwakkaao...', '....oaaawwnnwwaaao....', '...o.oaaawkkwaaao.o...',
  '..oaaaoaawwwwaaoaaao..', '..oaaaaaawwwwaaaaaao..', '.oaaadaaawwwwaaadaaao.', '.oaaaddaaawwaaaddaaao.', '.oaaaaaaaawwaaaaaaaao.', 'oaaaadaaaaaaaaaadaaaao', 'oaaaaddaaaaaaaaddaaaao', 'oaaaaaaawwaawwaaaaaaao', 'oaaaaaaowwoowwoaaaaaao', 'oaaaaaaowwoowwoaaaaaao', '.oaaaaaooooooooaaaaao.', '..oooooooooooooooooo..'] };
const CATC = { o: '#2a1a22', a: '#e08a3c', d: '#b85f22', w: '#fff3e0', p: '#f2a7a0', n: '#d8626a', k: '#2a1a22', g: '#8fd16a' };
export function drawCat(g, x, y, t, { look = 0, blink = false } = {}) { // (x, y): რაფის წერტილი კატის შუაში
  const rows = look ? CAT.face : CAT.back, w = rows[0].length, x0 = Math.round(x - w / 2), y0 = Math.round(y - rows.length + 1);
  // კუდი
  const s = Math.sin(t * 2.2) * 4 + Math.sin(t * 5.1) * 1.2;
  for (let i = 0; i < 17; i++) { const q = i / 16, tx = x0 + w - 5 + Math.round(s * q * q + q * 1.5), ty = y + i - 1, tw = i > 14 ? 2 : 4; g.fillStyle = CATC.o; g.fillRect(tx - 1, ty, tw + 2, 1); g.fillStyle = i % 5 > 2 ? CATC.d : CATC.a; g.fillRect(tx, ty, tw, 1); if (i === 16) { g.fillStyle = CATC.o; g.fillRect(tx, ty + 1, tw, 1); } }
  rows.forEach((r, j) => [...r].forEach((c, i) => { if (c === '.') return; const k = blink && (c === 'g' || (c === 'k' && j < 8 && j !== 7)) ? 'a' : c; g.fillStyle = CATC[k]; g.fillRect(x0 + i, y0 + j, 1, 1); }));
}
