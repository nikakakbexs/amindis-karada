// ამინდის პეიზაჟის უძრავი ნაწილი: ცა, მთები, ტბა, მდელო, ხეები, ღრუბლები. ყველაფერი კოდითაა დახატული (პიქსელ-არტი).
// აქ მხოლოდ ერთხელ იხატება (სცენის ზომაზე), მოძრაობა landscape.js-შია.

// ---------- ფერები და შემთხვევითობა ----------
export const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const css = (c, a = 1) => a >= 1 ? `rgb(${c.map(v => Math.round(v)).join(',')})` : `rgba(${c.map(v => Math.round(v)).join(',')},${Math.max(0, a).toFixed(3)})`;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(seed) {
  return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const hash = (x, y, k = 0) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(k | 0, 1274126177) | 0;
  h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 15, 1911520717); return ((h ^ h >>> 16) >>> 0) / 4294967296;
};
// რბილი ხმაური; per: x-ის პერიოდი (რომ სურათი უნაკეროდ გამეორდეს)
function noise(x, y, k = 0, per = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), u = x - ix, v = y - iy, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  const w = per ? i => ((i % per) + per) % per : i => i;
  const a = hash(w(ix), iy, k), b = hash(w(ix + 1), iy, k), c = hash(w(ix), iy + 1, k), d = hash(w(ix + 1), iy + 1, k);
  return a + (b - a) * su + (c - a + (a - b - c + d) * su) * sv;
}
function fbm(x, y, k = 0, oct = 4, per = 0) {
  let s = 0, a = .5, t = 0;
  for (let i = 0; i < oct; i++) { s += noise(x, y, k + i * 17, per) * a; t += a; a *= .5; x *= 2; y *= 2; per *= 2; }
  return s / t;
}
const ridged = (x, y, k) => { let s = 0, a = .55; for (let i = 0; i < 4; i++) { s += (1 - Math.abs(noise(x, y, k + i * 13) * 2 - 1)) * a; a *= .5; x *= 2.1; y *= 2.1; } return s; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
const bay = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
// ტონი 0..1 -> ფერი პალიტრიდან, პიქსელური გადასვლით
const tone = (ramp, t, x, y, d = .8) => ramp[clamp(Math.round(t * (ramp.length - 1) + (bay(x, y) - .5) * d), 0, ramp.length - 1)];

// ---------- პატარა ტილო, რომელზეც პიქსელებს ვხატავთ ----------
export class Bmp {
  constructor(w, h) { this.w = Math.max(1, w | 0); this.h = Math.max(1, h | 0); this.d = new Uint8ClampedArray(this.w * this.h * 4); }
  set(x, y, c, a = 1) {
    x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4, d = this.d;
    if (a >= 1 || d[i + 3] === 0) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = Math.round(255 * Math.min(1, a)); return; }
    d[i] += (c[0] - d[i]) * a; d[i + 1] += (c[1] - d[i + 1]) * a; d[i + 2] += (c[2] - d[i + 2]) * a; d[i + 3] = Math.max(d[i + 3], 255 * a);
  }
  has(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[(y * this.w + x) * 4 + 3] > 0; }
  canvas() {
    const c = document.createElement('canvas'); c.width = this.w; c.height = this.h;
    c.getContext('2d').putImageData(new ImageData(this.d, this.w, this.h), 0, 0); return c;
  }
}

// ---------- ამინდის განწყობა ----------
// ცის ფერები ზენიტიდან ჰორიზონტამდე
const SKY = {
  clear: ['#2f7fd6', '#58a6ea', '#93cbf4', '#d6eefb'], partly: ['#3f8bda', '#6db0ea', '#a5d2f4', '#dcf0fa'],
  frost: ['#3f86cf', '#7db3e2', '#bcd9ee', '#f3e9e6'], heat: ['#3b90d8', '#7cbce4', '#c5dedd', '#f9e4b4'],
  cloudy: ['#7b8fa5', '#9aadbe', '#b9c8d3', '#d9e1e6'], fog: ['#a3b0b9', '#bac5cb', '#d0d8db', '#e4e8e9'],
  drizzle: ['#61768b', '#8093a4', '#a0b0bc', '#c3cdd4'], rain: ['#465a70', '#61758a', '#8294a4', '#a9b6bf'],
  heavy: ['#334253', '#4a5b6d', '#687989', '#8f9ea9'], storm: ['#1b2234', '#30394f', '#4f5a6e', '#8b9088'],
  sleet: ['#677a8e', '#8597a9', '#a5b4c1', '#cbd5dc'], snow: ['#8ba1b7', '#a7bbcd', '#c5d4e1', '#e6edf3'],
  blizzard: ['#9fafbe', '#b4c2ce', '#cad5dd', '#dfe6ea'],
};
const DUSK = ['#2f2f76', '#7a4492', '#dd6480', '#ff9c5e', '#ffdb8e'], DAWN = ['#4f74bd', '#8fa3dc', '#e3adc8', '#ffcfa4', '#fff1c8'];
const NIGHT = ['#050a22', '#0c1840', '#1b2f63', '#3a5488'], NIGHT_CLOUDY = ['#0b111f', '#151e2f', '#222d42', '#354259'];
const OVERCAST = { clear: 0, partly: 0, cloudy: .3, fog: .3, drizzle: .36, rain: .45, heavy: .55, storm: .6, sleet: .4, snow: .2, blizzard: .34 };
const FOG = { fog: .62, blizzard: .5, heavy: .2, storm: .1, sleet: .2, snow: .14, rain: .12, drizzle: .1 };
const LIGHT = { day: [[1, 1, 1], [0, 0, 0]], dusk: [[1, .83, .79], [14, 3, 16]], dawn: [[1.03, .92, .9], [12, 5, 10]], night: [[.27, .37, .6], [4, 9, 24]] };

function resample(stops, n) {
  return Array.from({ length: n }, (_, i) => { const p = i / (n - 1) * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(p)); return mix(stops[k], stops[k + 1], p - k); });
}
function mood(o) {
  let ov = OVERCAST[o.kind] ?? .3, key = SKY[o.kind] ? o.kind : 'cloudy';
  const fair = o.kind === 'clear' || o.kind === 'partly';
  const frost = o.temp <= -1, heat = o.temp >= 32 && fair;
  if (fair && frost) key = 'frost'; if (heat) key = 'heat';
  let stops = resample(SKY[key].map(hex), 5);
  // წვიმა მზეში (ხანმოკლე წვიმა დღისით): ცა ნახევრად ნათელია და ცისარტყელა ჩანს
  const sunny = !!o.showers && ['drizzle', 'rain'].includes(o.kind) && o.phase !== 'night';
  if (sunny) { ov = .12; stops = stops.map((c, i) => mix(c, resample(SKY.partly.map(hex), 5)[i], .35 + i * .13)); }
  const warm = o.phase === 'dusk' ? DUSK : o.phase === 'dawn' ? DAWN : null;
  if (warm) { const w = clamp(1 - ov * 1.35, .14, 1); stops = stops.map((c, i) => mix(c, hex(warm[i]), w)); }
  if (o.phase === 'night') stops = resample((ov < .2 ? NIGHT : NIGHT_CLOUDY).map(hex), 5).map(c => ['snow', 'blizzard', 'sleet'].includes(o.kind) ? mix(c, [96, 104, 130], .3) : c);
  const at = t => { const p = clamp(t, 0, 1) * 4, k = Math.min(3, Math.floor(p)); return mix(stops[k], stops[k + 1], p - k); };
  const fog = (FOG[o.kind] || 0) + (o.phase === 'dawn' ? .06 : 0);
  return { stops, at, ov, fog, frost, heat, sunny, fair, warm: !!warm, haze: at(.86), light: o.phase === 'night' && ['snow', 'blizzard', 'sleet'].includes(o.kind) ? [[.37, .43, .58], [4, 8, 18]] : LIGHT[o.phase] || LIGHT.day };
}
// ფერი -> იგივე ფერი ამ ამინდსა და განათებაში; depth: 0 = ახლოს, 1 = შორს (ჰაერი ამკრთალებს)
function shader(m) {
  const [mul, add] = m.light;
  return (h, depth = 0) => {
    let c = typeof h === 'string' ? hex(h) : h;
    if (m.ov) { const g = c[0] * .3 + c[1] * .59 + c[2] * .11; c = mix(c, [g * .94, g * .98, g * 1.04], m.ov * .6); c = c.map(v => v * (1 - m.ov * .24)); }
    c = c.map((v, i) => v * mul[i] + add[i]);
    const hz = clamp(depth + m.fog * (depth > 0 ? .3 + depth * 1.1 : m.fog > .4 ? .26 : .06), 0, .95);
    return hz ? mix(c, m.haze, hz) : c;
  };
}

// ---------- სეზონები ----------
const SEASONS = {
  spring: { grass: ['#2f6b34', '#4a9040', '#6cb450', '#93d063', '#c3e986'], crowns: [['#2c6a35', '#4b9a40', '#7cc653', '#b6e67c'], ['#b0567f', '#dd86a6', '#f6b6cb', '#ffe4ec'], ['#3a7a35', '#68b048', '#9ad860', '#d2f095']],
    flowers: 1, kinds: [['daisy', '#ffffff'], ['daisy', '#f7d54a'], ['tulip', '#ef5a6a'], ['bell', '#a98ae6'], ['tulip', '#f7a8c4']], leaves: ['#f9c9d8', '#ffe4ec'] },
  summer: { grass: ['#2a6031', '#40843a', '#5fa846', '#86c457', '#bbdd7a'], crowns: [['#1f5630', '#37803a', '#5fa947', '#9ad062'], ['#28603a', '#468c44', '#74b652', '#b0d870'], ['#245a2c', '#3f8638', '#6aae48', '#a4d264']],
    flowers: .85, kinds: [['poppy', '#e8402f'], ['daisy', '#ffffff'], ['bell', '#6d86e8'], ['daisy', '#f7d54a'], ['poppy', '#e8402f']], leaves: ['#6cb64c', '#9ad062'] },
  autumn: { grass: ['#56602c', '#7b7f38', '#a09c48', '#c2b75c', '#e0d480'], crowns: [['#8c3a18', '#c8621f', '#ee9a35', '#ffd06a'], ['#8a6a18', '#c99a24', '#f0c93c', '#fff08a'], ['#6e2420', '#aa3c2a', '#da6a3c', '#f6a35c'], ['#4a6a2c', '#7a9440', '#a8b856', '#d6d880']],
    flowers: .22, kinds: [['bell', '#b48ae0'], ['daisy', '#f7e39a']], leaves: ['#ee9a35', '#f0c93c', '#c8522a'] },
  winter: { grass: ['#4c5e38', '#6b7c47', '#8b9558', '#aaad6c', '#cbc88c'], crowns: [['#1c4a36', '#2f6b47', '#4b8c5a', '#7cb27a']], bare: true, flowers: 0, kinds: [], leaves: ['#a8804a', '#8c6a40'] },
};
const PINE = ['#123528', '#1f4f3a', '#33704c', '#56955f'], ROCK = ['#4d5a78', '#6b7896', '#8d99b2', '#b4bccb', '#d6d9df'];
const SNOW = ['#8ea6c6', '#b3c6de', '#d2dfee', '#eaf1f8', '#ffffff'], RIME = ['#8fa8c4', '#b9cde0', '#dde9f3', '#ffffff'];
const BARK = ['#33231b', '#553a29', '#7b573c', '#a37c56'];

// ---------- ხეები ----------
// ფოთლოვანი ხე: ათობით ფოთლის გროვა, თითოეული ცალკე განათებული (შუქი მარცხნიდან-ზემოდან), ღერო და ტოტები
function leafTree(r, trunkH, crown, bark, { seed = 1, snow = null, cover = 0 } = {}) {
  const R = rng(seed * 7919), pad = 3, w = Math.ceil(r * 2.7) + pad * 2, ch = Math.ceil(r * 2.15), h = ch + trunkH + pad, cx = w / 2, cy = pad + r * 1.05;
  const b = new Bmp(w, h), tw = Math.max(1, r * .15);
  for (let y = Math.round(cy); y < h; y++) {
    const k = (y - cy) / (h - cy), hw = tw * (.75 + .3 * k + Math.max(0, k - .85) * 4) / 2 + .3;
    for (let x = Math.floor(cx - hw); x <= cx + hw; x++) b.set(x, y, tone(bark, .75 - (x - cx + hw) / (hw * 2 + 1) * .75 + (noise(x * .9, y * .22, 4) - .5) * .6, x, y));
  }
  for (const s of [-1, 1]) for (let i = 0; i < r * .8; i++) for (let j = 0; j < Math.max(1, tw * .4); j++) b.set(cx + s * i * .8 + j, cy + r * .75 - i * .9, bark[s < 0 ? 2 : 1]);
  const n = r < 6 ? 7 : r < 16 ? 16 : 40, cl = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, q = Math.sqrt((i + .5) / n) * .86;
    cl.push([Math.cos(a) * q * 1.12 + (R() - .5) * .15, Math.sin(a) * q * .82 + (R() - .5) * .12, (n > 30 ? .27 : n > 10 ? .36 : .5) * (.8 + R() * .4)]);
  }
  cl.sort((p, q) => q[1] - p[1]);
  for (const [px, py, pr] of cl) {
    const X = cx + px * r, Y = cy + py * r, q = Math.max(1.4, pr * r);
    for (let y = Math.floor(Y - q); y <= Y + q; y++) for (let x = Math.floor(X - q); x <= X + q; x++) {
      const nx = (x + .5 - X) / q, ny = (y + .5 - Y) / q, d = nx * nx + ny * ny, tex = hash(x, y, seed);
      if (d > 1 - (q > 3 ? hash(x >> 1, y >> 1, seed + 1) * .38 : 0)) continue;
      const t = .47 - nx * .22 - ny * .36 - px * .16 - py * .3 + (tex - .5) * .34;
      const sn = snow && -ny * .7 - py * .35 + (hash(x >> 1, y, 5) - .5) * .5 > 1.05 - cover;
      b.set(x, y, sn ? tone(snow, .56 - nx * .3 - ny * .25 - py * .12 + (tex - .5) * .2, x, y) : tone(crown, t, x, y));
    }
  }
  return { cv: b.canvas(), w, h, cx };
}
// შიშველი ზამთრის ხე: ტოტები, სურვილისამებრ ჭირხლით ან თოვლით და ხურმის ნაყოფით
function bareTree(hgt, bark, { seed = 1, rime = null, heavy = false, fruit = null } = {}) {
  const R = rng(seed * 104729), w = Math.ceil(hgt * 1.25), h = Math.ceil(hgt * 1.04), cx = w / 2, b = new Bmp(w, h), tips = [];
  const lines = [];
  (function grow(x, y, a, len, th, dep) {
    const n = Math.max(2, Math.round(len)); let ca = a; const pts = [];
    for (let i = 0; i < n; i++) { ca += (R() - .5) * .16 - (Math.sin(ca) > -.25 ? Math.cos(ca) * .07 : 0); x += Math.cos(ca); y += Math.sin(ca); pts.push([x, y, Math.max(.5, th * (1 - i / n * .35))]); }
    lines.push([pts, dep]);
    if (dep >= 6 || len < 3) { tips.push([x, y]); return; }
    const kids = dep < 2 ? 3 : R() > .35 ? 2 : 3;
    for (let i = 0; i < kids; i++) grow(x, y, ca + (kids === 2 ? (i ? 1 : -1) * (.3 + R() * .35) : (i - 1) * (.42 + R() * .22)) + (dep > 2 ? Math.sin(ca + Math.PI / 2) * .06 : 0), len * (.68 + R() * .16), th * .62, dep + 1);
    if (dep > 1 && R() > .4) tips.push([x, y]);
  })(cx, h - 1, -Math.PI / 2, hgt * .25, Math.max(1, hgt * .055), 0);
  for (const [pts] of lines) for (const [x, y, th] of pts) {
    const hw = th / 2; for (let i = -hw; i <= hw; i += .6) b.set(x + i, y, tone(bark, .55 - i / (hw + .6) * .4 + (hash(x, y) - .5) * .3, x | 0, y | 0));
    if (rime) { const c = tone(rime, .55 + R() * .5, x | 0, y | 0); if (th < 1.3) { b.set(x, y, c); if (R() < .4) b.set(x + (R() < .5 ? 1 : -1), y, c); if (heavy) b.set(x, y - 1, rime[3]); } else b.set(x - hw, y - 1, rime[3]); if (heavy && th >= 1.3 && th < 6) b.set(x, y - hw - 1, rime[3]); }
  }
  if (rime) for (const [x, y] of tips) for (let i = 0; i < 5; i++) b.set(x + (R() - .5) * 3.5, y + (R() - .5) * 3.5, rime[1 + Math.floor(R() * 3)]);
  if (fruit) for (const [x, y] of tips) if (R() < .22) {
    const r = clamp(hgt * .008, .6, 2.4);
    for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) if (i * i + j * j <= r * r + .4) b.set(x + i, y + j + r, fruit[i + j < -r * .4 ? 2 : i + j > r * .6 ? 0 : 1]);
    if (rime) b.set(x, y - .5, rime[3]);
  }
  return { cv: b.canvas(), w, h, cx };
}
// ნაძვი: იარუსებად დაშვებული ტოტები
function firTree(hgt, ramp, bark, { seed = 1, snow = null, cover = 0 } = {}) {
  const w = Math.ceil(hgt * .52) | 1, h = Math.ceil(hgt) + 2, b = new Bmp(w, h), cx = (w - 1) / 2, n = clamp(Math.round(hgt / 8), 3, 15), body = hgt * .93;
  for (let y = Math.round(hgt * .8); y < h; y++) for (let x = -Math.ceil(hgt * .018); x <= hgt * .018; x++) b.set(cx + x, y, bark[x < 0 ? 2 : 1]);
  for (let t = n - 1; t >= 0; t--) {
    const y0 = body * Math.pow(t / n, 1.06) - 1, th = body / n * 1.75, hw = Math.max(1, (w / 2 - 1) * Math.pow((t + 1) / n, .85) * (.9 + hash(t, seed) * .16));
    for (let x = Math.ceil(-hw); x <= hw; x++) {
      const u = Math.abs(x) / hw, jag = hash(Math.floor(x / Math.max(1, hgt / 90)), t, seed + 3) * th * .28;
      const ys = y0 + u * th * .72 + (u > .5 ? (u - .5) ** 2 * th * .25 : 0), ye = y0 + th * (.86 + u * .16) + jag * (1 - u * .4);
      for (let y = Math.floor(ys); y <= ye; y++) {
        const v = (y - ys) / Math.max(1, ye - ys), st = noise((y - Math.abs(x) * .75) * .8, x * .35, seed + t) - .5;
        const lt = .62 - v * .5 - x / hw * .24 + st * .7;
        const sn = snow && v < .24 + cover * .22 + st * .5 && hash(x, y, 8) < .4 + cover;
        b.set(cx + x, y, sn ? tone(snow, .8 - x / hw * .25 - v * .5, x & 3, y) : tone(ramp, lt, x & 3, y));
      }
    }
  }
  return { cv: b.canvas(), w, h, cx };
}
function bush(r, crown, o) { const s = leafTree(r, 0, crown, crown, o); return s; }

// ---------- ღრუბლები ----------
// გუნდა ღრუბელი ბრტყელი ძირით; ramp: ჩრდილიდან შუქისკენ
function cumulus(cw, R, ramp) {
  const h = Math.ceil(cw * .46), b = new Bmp(cw, h), base = h * .86, balls = [];
  const n = 5 + Math.round(cw / 9);
  for (let i = 0; i < n; i++) {
    const u = (i + .5) / n, hump = Math.sin(u * Math.PI) ** .8 * (.55 + .45 * Math.sin(u * 9 + R() * 2) ** 2);
    const r = cw * (.05 + .1 * hump) * (.8 + R() * .4);
    for (let k = 0; k <= 2; k++) balls.push([cw * (.1 + .8 * u) + (R() - .5) * cw * .05, base - r * .5 - k * hump * h * .24, r * (1 - k * .16)]);
  }
  balls.sort((p, q) => p[1] - q[1]);
  for (const [bx, by, r] of balls) for (let y = Math.floor(by - r); y <= Math.min(base, by + r); y++) for (let x = Math.floor(bx - r); x <= bx + r; x++) {
    const nx = (x + .5 - bx) / r, ny = (y + .5 - by) / r; if (nx * nx + ny * ny > 1) continue;
    b.set(x, y, tone(ramp, .62 - nx * .2 - ny * .32 - (y / h - .45) * .62 + (hash(x >> 1, y >> 1) - .5) * .1, x, y, 1));
  }
  return { cv: b.canvas(), w: cw, h };
}
// ღრუბლების მთლიანი საბანი (მოღრუბლული, წვიმა, ჭექა): უნაკეროდ მეორდება
function deck(W, H, ramp, k, dens) {
  const w = W * 2, b = new Bmp(w, H), per = Math.max(3, Math.round(w / (H * .62))), s = per / w;
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) {
    const f = fbm(x * s, y * s * 1.9, k, 5, per), v = y / H, d = f + dens * .55 - v * v * .62;
    if (d < .44 + (bay(x, y) - .5) * .07) continue;
    const up = fbm((x - 2.5) * s, (y - 4) * s * 1.9, k, 4, per);
    b.set(x, y, tone(ramp, .5 + (f - up) * 3.4 + (d - .75) * .1 + (.5 - v) * -.12, x, y));
  }
  return b.canvas();
}
function fogBand(w, h, c, k, power) {
  const b = new Bmp(w, h), per = Math.max(4, Math.round(w / (h * 1.1))), s = per / w;
  for (let y = 0; y < h; y++) { const win = Math.sin(Math.PI * (y + .5) / h) ** 1.2; for (let x = 0; x < w; x++) {
    const a = smooth(.25, .85, fbm(x * s, y * s * 2.6, k, 4, per)) * win * power, q = Math.floor(a * 8 + bay(x, y)) / 8;
    if (q > 0) b.set(x, y, c, q);
  } }
  return b.canvas();
}

// ---------- ყვავილები ----------
function flowerSprite(kind, col, r, S) {
  const s = Math.max(1, Math.ceil(r)) * 2 + 3, b = new Bmp(s, s + 4), c = s >> 1, C = S(col), D = S(mix(hex(col), [60, 30, 70], .32)), L = S(mix(hex(col), [255, 255, 255], .45));
  if (r < 1.1) { b.set(c, c, C); if (r > .6) { b.set(c - 1, c, C); b.set(c + 1, c, D); b.set(c, c - 1, L); b.set(c, c + 1, D); b.set(c, c, S(kind === 'daisy' ? '#f2b632' : col)); } }
  else if (kind === 'daisy') {
    for (let y = -c; y <= c; y++) for (let x = -c; x <= c; x++) { const d = Math.hypot(x, y * 1.15), a = Math.atan2(y, x); if (d <= r * (.72 + .34 * Math.abs(Math.cos(a * 3)))) b.set(c + x, c + y, y > r * .3 ? D : C); }
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (r > 2.2 || (!x || !y)) if (r > 1.6 || (!x && !y)) b.set(c + x, c + y, S(x + y > 0 ? '#c9871e' : '#f6c23c'));
  } else if (kind === 'poppy') {
    for (let y = -c; y <= c; y++) for (let x = -c; x <= c; x++) if ((x / 1.15) ** 2 + (y * 1.2) ** 2 <= r * r) b.set(c + x, c + y, y < -r * .35 ? L : x > r * .4 || y > r * .5 ? D : C);
    b.set(c, c, S('#2a1a22')); if (r > 2) { b.set(c + 1, c, S('#2a1a22')); b.set(c, c + 1, S('#2a1a22')); }
  } else if (kind === 'tulip') {
    for (let y = -c; y <= c; y++) for (let x = -c; x <= c; x++) if (Math.abs(x) <= r * .75 && y >= -r + (Math.abs(x) % 2) && y <= r * (1 - (x / r) ** 2 * .7)) b.set(c + x, c + y, x < 0 ? L : x > r * .3 ? D : C);
  } else for (let y = -c; y <= c + 3; y++) for (let x = -1; x <= 1; x++) if ((x + y) & 1 || !x) if (Math.abs(x) < 1 + (y + c) / s) b.set(c + x, c + y, y & 1 ? C : x < 0 ? L : D);
  return { cv: b.canvas(), c };
}

// ---------- მთლიანი სცენა ----------
export { SEASONS };
export function build(W, H, o) {
  const m = mood(o), S = shader(m), R = rng(7), season = SEASONS[o.season] || SEASONS.summer;
  const wet = ['drizzle', 'rain', 'heavy', 'storm', 'sleet'].includes(o.kind), snowing = ['snow', 'blizzard'].includes(o.kind);
  // რამდენად დაფარა თოვლმა მიწა: თოვლჭყაპისას და 2 გრადუსზე თბილში ლაქებადაა
  const cover = snowing ? (o.temp > 1.5 ? .62 : 1) : o.kind === 'sleet' ? .42 : 0;
  const frost = m.frost && !snowing, frozen = o.temp <= -1 || snowing && o.temp <= 0, night = o.phase === 'night', low = m.warm;
  const RS = (r, d = 0) => r.map(c => S(c, d));
  const sc = { m, S, season, snowing, cover, wet, frost, frozen, night };

  // პერსპექტივა: კამერა ~1 მ სიმაღლეზეა. კაცუნა (1.75 მ) დგას 0.9H-ზე, ამიტომ y-ზე მდგარ საგანს 1 მეტრზე pm(y) პიქსელი აქვს:
  // ხეები, ბუჩქები, ბალახი და ბილიკი მასთან შედარებით ნამდვილ ზომაშია.
  const yh = Math.round(H * .9 - H * .8 / 1.75), pm = y => Math.max(0, y - yh), footY = H * .9;
  sc.yh = yh;

  // მზე / მთვარე
  sc.sun = night ? { x: Math.round(W * .74), y: Math.round(H * .14), r: Math.max(5, Math.round(H * .026)) }
    : low ? { x: Math.round(W * (o.phase === 'dawn' ? .345 : .655)), y: Math.round(H * .235), r: Math.max(6, Math.round(H * .036)) }
      : { x: Math.round(W * .72), y: Math.round(H * .135), r: Math.max(6, Math.round(H * (m.heat ? .036 : .028))) };
  sc.sunVisible = night ? m.ov < .2 : m.fair || (low && m.ov <= .3 && o.kind !== 'fog');
  sc.sunPale = o.kind === 'fog' && !night;

  // ცა
  const sky = new Bmp(W, H), glow = low ? [255, 214, 150] : night ? [120, 150, 220] : [255, 250, 226], gr = H * (low ? .42 : night ? .2 : .3), ga = sc.sunVisible ? (low ? .75 : night ? .32 : .55) : sc.sunPale ? .35 : 0;
  for (let y = 0; y < Math.min(H, yh + 4); y++) for (let x = 0; x < W; x++) {
    const q = y / yh * 18, base = m.at(Math.floor(q + bay(x, y)) / 18);
    let g = 0; if (ga) { g = Math.exp(-Math.hypot(x - sc.sun.x, (y - sc.sun.y) * 1.1) / gr * 2.6) * ga; g = Math.floor(g * 14 + bay(x + 2, y + 1)) / 14; }
    sky.set(x, y, g ? mix(base, glow, g) : base);
  }
  // ირმის ნახტომი
  if (night && m.ov < .1) for (let y = 0; y < yh; y++) for (let x = 0; x < W; x++) {
    const d = (x * .55 + y - H * .42 + (fbm(x / 22, y / 22, 3) - .5) * H * .12) / (H * .11), a = Math.exp(-d * d) * (fbm(x / 11, y / 11, 8) * 1.5 - .4);
    const q = Math.floor(clamp(a, 0, 1) * 5 + bay(x, y) * .9) / 5; if (q > 0) sky.set(x, y, mix([88, 104, 170], [196, 168, 206], fbm(x / 16, y / 16, 5)), q * .42);
    if (hash(x, y, 31) > .9965 - Math.max(0, a) * .02) sky.set(x, y, [214, 222, 255], .35 + hash(x, y, 2) * .4);
  }
  // მაღალი ბუმბულა ღრუბლები მოწმენდილ ცაზე
  if (m.fair) { const c = low ? [255, 176, 150] : night ? [70, 88, 140] : [255, 255, 255];
    for (let y = Math.round(H * .02); y < yh * .72; y++) for (let x = 0; x < W; x++) {
      const f = fbm(x / H * 2.2 + y / H * 2.4, y / H * 15 - x / H * 2.2, 40, 4), a = smooth(.56, .82, f) * smooth(.42, .62, fbm(x / H * 2.1, y / H * 3, 60, 2)) * (night ? .3 : .75);
      const q = Math.floor(a * 7 + bay(x, y)) / 7; if (q > 0) sky.set(x, y, c, q);
    } }
  // ჰალო და „ცრუ მზეები“ ყინვაში: ყინულის კრისტალები ჰაერში
  if (frost && m.fair && o.phase === 'day') {
    const hr = H * .155; for (let y = 0; y < yh; y++) for (let x = 0; x < W; x++) {
      const dx = x - sc.sun.x, dy = y - sc.sun.y, d = Math.hypot(dx, dy) - hr; let a = d > 0 ? Math.exp(-d / (H * .02)) * .45 : Math.exp(d / (H * .006)) * .45;
      const dog = Math.exp(-(((Math.abs(dx) - hr) / (H * .014)) ** 2) - (dy / (H * .02)) ** 2); a = Math.max(a, dog * .95);
      const q = Math.floor(a * 8 + bay(x, y) * .9) / 8; if (q > 0) sky.set(x, y, d < 0 ? [255, 206, 170] : [246, 250, 255], q);
    } }
  sc.sky = sky.canvas();

  const bk = new Bmp(W, H);
  // ---- მთები: კავკასიონი. წვერების განლაგება ისეთია, რომ კაცუნას ორივე მხარეს ჩანდეს
  const peaks = [[.775, .285, .29], [.22, .22, .27], [.48, .17, .3], [1, .19, .27], [-.02, .16, .26]].map(([u, h, w]) => [u * W, h * H, w * H * (W > H ? 1.35 : 1)]);
  if (W > H * 1.2) peaks.push([.86 * W, .2 * H, .3 * H], [.38 * W, .2 * H, .32 * H], [.12 * W, .19 * H, .3 * H]);
  const topOf = x => { let t = 0, side = 0; for (const [px, h, w] of peaks) { const v = h * (1 - Math.pow(Math.abs(x - px) / w, .86) * .8); if (v > t) { t = v; side = x < px ? 1 : -1; } } return [t + (fbm(x / H * 16, 1, 21, 4) - .5) * H * .05, side]; };
  const rock = RS(ROCK, .4), rockF = RS(ROCK, .6), snowM = RS(SNOW, .26), snowF = RS(SNOW, .46);
  const summerLine = { winter: .1, spring: .15, summer: .185, autumn: .16 }[o.season] ?? .16, line = snowing ? .02 : summerLine;
  for (let x = 0; x < W; x++) { // უკანა ქედი, თითქმის ჰაერში ჩაკარგული
    const t = H * (.12 + .1 * ridged(x / H * 2.6, 3, 90)); const top = Math.round(yh - t);
    for (let y = top; y < yh; y++) { const c = ridged(x / H * 9 + (y - top) / H * 5, y / H * 7, 70) - ridged((x + 2) / H * 9 + (y - top) / H * 5, (y + 1) / H * 7, 70);
      bk.set(x, y, tone(yh - y > H * (line + .02 + (fbm(x / H * 18, y / H * 18, 7, 3) - .5) * .12) ? snowF : rockF, .55 + c * 2.4, x, y)); }
  }
  for (let x = 0; x < W; x++) {
    const [t, side] = topOf(x), top = Math.round(yh - t);
    for (let y = top; y < yh; y++) {
      const dy = y - top, sx = x + side * dy * .5, a = H * .07, b = H * .13;
      const c = ridged(sx / a, y / b, 33) - ridged((sx + 1.6) / a, (y + 1.2) / b, 33), f = fbm(x / H * 26, y / H * 26, 12, 3);
      const lt = .48 + side * .2 + c * 2.6 + (f - .5) * .3 - dy / H * .3;
      const sn = (yh - y) / H + (f - .5) * .13 + (side > 0 ? -.012 : .012) - Math.max(0, -c) * .25 > line;
      bk.set(x, y, tone(sn ? snowM : rock, sn ? lt + .16 : lt, x, y));
    }
  }
  const mist = (y0, y1, amt) => { for (let y = Math.max(0, Math.round(y0)); y < y1; y++) { const a = smooth(0, 1, (y - y0) / (y1 - y0)) * amt; for (let x = 0; x < W; x++) { const q = Math.floor(a * (.6 + fbm(x / H * 5, y / H * 14, 55, 2) * .8) * 8 + bay(x, y)) / 8; if (q > 0 && bk.has(x, y)) bk.set(x, y, m.haze, Math.min(1, q)); } } };
  mist(yh - H * .16, yh, o.phase === 'dawn' ? .8 : wet || o.kind === 'fog' ? .65 : .4);

  // ---- ტყიანი გორები: პატარა ხეები რიგებად, შორიდან ახლოსკენ
  const mini = (x, y, h, ramp, pine, snow) => { h = Math.max(2, h); for (let j = 0; j < h; j++) {
    const v = j / h, hw = pine ? v * h * .27 : Math.sqrt(Math.max(0, 1 - (v * 2 - 1) ** 2)) * h * .42;
    for (let i = Math.round(-hw); i <= hw; i++) { const yy = y - h + j; const l = .62 - i / (hw + 1) * .32 - v * .4 + (hash(x + i, yy | 0) - .5) * .3;
      bk.set(x + i, yy, snow && (pine ? hash(x + i, yy | 0, 6) < .34 + cover * .26 - v * .2 : v < .4) ? snow[l > .45 ? 4 : 3] : tone(ramp, l, 0, 0, 0)); } } };
  const rows = [[.075, .05, .42, .017, 2.1, 6], [.045, .03, .28, .024, 3.4, 5], [.012, .014, .15, .034, 5.2, 4.6]];
  rows.forEach(([base, amp, dep, th, freq, gap], ri) => {
    const g = RS(season.grass, dep + .04), sn = RS(SNOW, dep * .8), pr = RS(PINE, dep), cr = season.crowns.map(c => RS(c, dep));
    const ridge = x => yh - H * (base + amp * (fbm(x / H * freq, ri * 9, 80 + ri, 3) - .35));
    for (let x = 0; x < W; x++) for (let y = Math.round(ridge(x)); y <= yh + 1; y++) { const n = fbm(x / H * 30, y / H * 60, 14, 2); bk.set(x, y, n < cover ? tone(sn, .75 + (n - .5) * .4, x, y) : tone(frost ? g.map(c => mix(c, sn[3], .5)) : g, .5 + (n - .5), x, y)); }
    const list = []; for (let i = 0; i < W * 7 / gap; i++) { const x = hash(i, ri, 41) * W, top = ridge(x), y = top + hash(i, ri, 42) * Math.min(H * .035, yh + 1 - top) + 1; if (fbm(x / H * 7, ri, 44, 2) > (ri === 2 ? .5 : .4)) list.push([x, y, i]); }
    list.sort((p, q) => p[1] - q[1]);
    for (const [x, y, i] of list) { const pine = season.bare || hash(i, ri, 45) < .5 - ri * .06; mini(Math.round(x), y, H * th * (.65 + hash(i, ri, 46) * .6) * (pine ? 1.15 : .85), frost ? pr.map(c => mix(c, sn[3], .42)) : pine ? pr : cr[Math.floor(hash(i, ri, 47) * cr.length)], pine, cover > .1 && hash(i, 5, 3) < cover + .2 ? sn : null); }
    mist(yh - H * (.05 - ri * .012), yh + 2, ri === 2 ? .12 + m.fog * .5 : .28 + m.fog);
  });

  // ---- ბილიკი და ტბა (სად რა დგას)
  const vx = W * .36, pathTop = yh + 2;
  const pathAt = y => { const d = (y - yh) / (footY - yh); return { cx: vx + (W * .5 - vx) * d + Math.sin(d * 3.4) * W * .05 * (1 - d) * 2, hw: .38 * pm(y) }; };
  sc.pathAt = pathAt;
  const lk = { x: Math.round(W * .84), y: Math.round(yh + H * .082), rx: Math.round(Math.min(W * .34, H * .5)), ry: Math.round(H * .036) }; sc.lake = lk;
  const lakeE = (x, y) => { const a = Math.atan2(y - lk.y, x - lk.x); return Math.hypot((x - lk.x) / lk.rx, (y - lk.y) / lk.ry) + (noise(a * 4 + 20, 1, 77) - .5) * .16; };

  // ---- მდელო: ნამდვილი პერსპექტიული ტექსტურა (wx, z მეტრებში)
  let gr0 = season.grass.map(hex); if (m.heat) gr0 = gr0.map(c => mix(c, [214, 188, 96], .38)); if (frost) gr0 = gr0.map((c, i) => mix(c, hex(RIME[Math.min(3, i)]), .55));
  const foc = H * 1.15, groundT = (x, y) => { const k = y - yh + .8, wx = (x - W / 2) / k, z = foc / k; return [fbm(wx * .7 + 50, z * .55, 9, 3), wx, z]; };
  for (let y = yh; y < H; y++) {
    const d = (y - yh) / (H - yh), dep = .26 * Math.pow(1 - d, 4), g = gr0.map(c => S(c, dep)), sn = RS(SNOW, dep * .7);
    for (let x = 0; x < W; x++) {
      const [n, wx, z] = groundT(x, y), fine = hash(x, y, 9);
      if (cover && n * .55 + fbm(wx * 3, z * 3, 19, 2) * .45 < cover * .9 + (cover === 1 ? 1 : 0)) { const s = fbm(wx * 1.1 + 9, z * .8, 29, 3), s2 = fbm(wx * 1.1 + 8.8, z * .8, 29, 3); bk.set(x, y, tone(sn, .74 + (s - s2) * 5 + (s - .5) * .55 + (fine > .985 ? .4 : 0), x, y)); }
      else bk.set(x, y, tone(g, .36 + (n - .5) * 1.1 + (fine - .5) * .32 + dep * .5, x, y));
    }
  }
  // ბილიკი
  const dirtBase = ['#6d4f35', '#94704a', '#b98f60', '#d6b280', '#ecd3a6'].map(hex).map(c => wet ? mix(c, [58, 48, 48], .34) : frost ? mix(c, [214, 226, 238], .4) : c);
  for (let y = pathTop; y < H; y++) {
    const { cx, hw } = pathAt(y), dep = .2 * Math.pow(1 - (y - yh) / (H - yh), 4), dr = dirtBase.map(c => S(c, dep)), sn = RS(SNOW, dep);
    for (let x = Math.floor(cx - hw * 1.3); x <= cx + hw * 1.3; x++) {
      const [, wx, z] = groundT(x, y), u = (x - cx) / hw, e = Math.abs(u) + (fbm(wx * 5, z * 5, 24, 2) - .5) * .42; if (e > 1) continue;
      const n = fbm(wx * 4, z * 4, 25, 3), rut = Math.exp(-(((Math.abs(u) - .45) / .16) ** 2));
      if (cover && n < cover * 1.02 + (cover === 1 ? 1 : -.06)) bk.set(x, y, tone(sn, .55 + (n - .5) * .7 - rut * .16 - (e > .86 ? .22 : 0), x, y));
      else bk.set(x, y, tone(dr, .56 + (n - .5) * .95 - rut * .2 - (e > .86 ? .28 : 0) + (hash(x, y, 4) - .5) * .22, x, y));
    }
  }
  // ნაკვალევი თოვლში
  if (cover === 1) for (let i = 0; i < 16; i++) { const z = 2.95 + i * .55, y = yh + H * 1.19 / z; if (y > H || y < yh + 4) continue; const k = pm(y), { cx } = pathAt(y), px = cx + (i & 1 ? .13 : -.13) * k;
    for (let yy = -.045 * k; yy <= .045 * k; yy++) for (let xx = -.055 * k; xx <= .055 * k; xx++) if ((xx / .055 / k) ** 2 + (yy / .045 / k) ** 2 <= 1) bk.set(px + xx, y + yy, S(SNOW[yy < 0 ? 0 : 1], .05)); }
  // გუბეები
  sc.puddles = [];
  if (wet) for (const [u, s, z] of [[.1, .3, 1], [-.35, .52, 1.1], [.4, .72, .9], [-.3, .985, 1.3], [.5, 1.08, 1]]) {
    if (o.kind === 'drizzle' && s < .6) continue;
    const y = Math.round(yh + (footY - yh) * s), { cx, hw } = pathAt(y), pw = Math.max(2, hw * .5 * z), ph = Math.max(1, pw * .2), px = Math.round(cx + hw * u);
    for (let x = -Math.ceil(pw * 1.2); x <= pw * 1.2; x++) for (let yy = -Math.ceil(ph * 1.2); yy <= ph * 1.2; yy++) { const e = Math.hypot(x / pw, yy / ph) + (noise(x * .2 + s * 90, yy * .5, 6) - .5) * .4; if (e <= 1) bk.set(px + x, y + yy, e > .84 ? mix(m.at(.3), [30, 30, 40], .35) : frozen ? S(mix(hex('#c4dbea'), [255, 255, 255], bay(x, yy) * .4)) : mix(m.at(.75 - yy / ph * .3), [255, 255, 255], hash(x >> 2, yy, 3) > .86 ? .3 : 0)); }
    sc.puddles.push({ x: px, y, w: pw, h: ph });
  }

  // ---- ტბის ფსკერი/ნაპირი (არეკვლა ცალკე იხატება)
  const onLake = (x, y, pad = 1) => lakeE(x, y) < pad;
  const shore = RS(cover ? SNOW : ['#5d5444', '#857860', '#a89a7c', '#cabd9c'], .1);
  for (let y = lk.y - lk.ry - 4; y <= lk.y + lk.ry + 5; y++) for (let x = Math.max(0, lk.x - lk.rx * 1.15 | 0); x < W; x++) { const e = lakeE(x, y - (y > lk.y ? 1 : 0)); if (e < 1.13 && e >= .9) bk.set(x, y, tone(shore, hash(x >> 1, y, 71) * .8 + (y > lk.y ? -.1 : .2), x, y)); }

  // ---- ქვები
  const stones = [[.24, .68, .22], [.29, .7, .12], [.73, .8, .2], [.78, .815, .11], [.68, .655, .16], [.17, .9, .13], [.88, .94, .26], [.94, .95, .15], [.42, .56, .15]];
  const stR = RS(['#3e4450', '#5d6470', '#828994', '#a9aeb5', '#cdd0d2']), stS = RS(SNOW);
  for (const [u, v, r] of stones) { const y = H * v, k = pm(y) * r, x = W * u; for (let j = -k * .75; j <= k * .35; j++) for (let i = -k; i <= k; i++) { const e = (i / k) ** 2 + (j < 0 ? (j / k / .75) ** 2 : (j / k / .35) ** 2) + (hash((i + 50) >> 1, (j + 50) >> 1, u * 99) - .5) * .18; if (e > 1) continue; const up = -j / k / .75;
    bk.set(x + i, y + j, cover && up > .75 - cover * .6 + hash(i | 0, 3) * .15 ? tone(stS, .72 - i / k * .3 + (up - .5) * .3, i & 3, j & 3) : tone(stR, .45 - i / k * .25 + up * .35 + (hash(i | 0, j | 0, 8) - .5) * .25, i & 3, j & 3)); } }

  // ---- ბალახის წვრილი ღეროები: ათასობით, უძრავად
  const tufts = [], nT = W * (H - yh) * (cover === 1 ? .006 : cover ? .06 : .14);
  for (let i = 0; i < nT; i++) { const y = yh + 3 + Math.pow(R(), .75) * (H + 6 - yh), x = R() * W; tufts.push([x, y, R(), R()]); }
  tufts.sort((p, q) => p[1] - q[1]);
  const gT = RS(gr0, 0), tip = S(frost ? '#ffffff' : m.heat ? '#f0dc96' : season.grass[4]);
  for (const [x, y, a, b] of tufts) {
    const { cx, hw } = pathAt(y), n = groundT(x, y)[0]; if (Math.abs(x - cx) < hw * (.86 + a * .2) || onLake(x, y, 1.1) || stones.some(([u, v, q]) => { const k = pm(H * v) * q; return Math.abs(x - W * u) < k && y > H * v - k * .5 && y < H * v + k * (.55 + b * .5); })) continue;
    if (cover === 1 && n < .5) continue;
    const h = (.03 + a * .085 * (.5 + n)) * pm(y), base = clamp((n - .5) * 2.4 + 1.6 + (b - .5) * 2, 0, 4), dep = .2 * Math.pow(1 - (y - yh) / (H - yh), 4), lean = (b - .5) * h * .5;
    for (let j = 0; j < h; j++) { const v = j / h; const c = v > .72 && b > .35 ? tip : gT[clamp(Math.round(base - 1 + v * 2), 0, 4)]; bk.set(x + lean * v * v, y - j, dep > .02 ? mix(c, m.haze, dep) : c); }
  }
  // ჩამოცვენილი ფოთლები შემოდგომაზე
  if (o.season === 'autumn' && !cover) for (let i = 0; i < W * 1.7; i++) { const y = yh + 6 + Math.sqrt(R()) * (H - yh), x = R() < .5 ? R() * W * .45 : R() * W, k = Math.max(1, pm(y) * .022); if (onLake(x, y, 1.05)) continue; const c = S(season.leaves[i % 3]), d = S(mix(hex(season.leaves[i % 3]), [70, 30, 20], .4)); for (let j = 0; j < k * .7; j++) for (let l = 0; l < k * 1.3; l++) bk.set(x + l, y + j, j ? d : c); }
  // ლაქებად ყვავილები შორს
  if (!cover && !frost && season.flowers) for (let i = 0; i < W * 5 * season.flowers; i++) { const x = R() * W, y = yh + 4 + R() * H * .2; if (fbm(x / W * 9, y / H * 26, 61, 2) < .52 || onLake(x, y, 1.12) || Math.abs(x - pathAt(y).cx) < pathAt(y).hw * 1.1) continue; bk.set(x, y, S(season.kinds[Math.floor(fbm(x / W * 5, y / H * 9, 62, 2) * 1.6 * season.kinds.length) % season.kinds.length][1], .12)); }
  sc.back = bk.canvas();

  // ---- ხეები
  sc.trees = [];
  const bark = d => RS(BARK, d), leafy = !season.bare;
  const dAt = y => clamp(.2 - (y - yh) / H * 1.5, 0, .2);
  const put = (spr, x, y, amp) => sc.trees.push({ spr, x: Math.round(x - spr.cx), y: Math.round(y - spr.h + 1), amp, ph: R() * 6, base: y });
  const snowOpt = d => cover ? { snow: RS(SNOW, d), cover } : frost ? { snow: RS(RIME, d), cover: .55 } : {};
  const fir = (u, v, mt, seed) => { const y = H * v, d = dAt(y), k = mt * pm(y); put(firTree(k, RS(frost ? PINE.map(c => mix(hex(c), [190, 210, 226], .3)) : PINE, d), bark(d), { seed, ...snowOpt(d) }), W * u, y, .3 + k * .006); };
  const round = (u, v, mt, i) => { if (!leafy) return fir(u, v, mt * 1.1, i + 3); const y = H * v, d = dAt(y), k = mt * pm(y), r = k * .32; const cr = season.crowns[i % season.crowns.length];
    put(leafTree(r, Math.round(k * .28), RS(frost ? cr.map(c => mix(hex(c), [214, 226, 238], .4)) : cr, d), bark(d), { seed: i * 13 + 5, ...snowOpt(d) }), W * u, y, .3 + r * .025); };
  fir(.14, .468, 11, 2); fir(.19, .472, 8, 4); round(.29, .474, 7, 2); round(.62, .47, 8, 1); fir(.94, .466, 12, 7); round(1, .47, 9, 0);
  if (W > H) { fir(.38, .468, 10, 9); round(.07, .475, 8, 1); fir(.69, .467, 9, 12); round(.24, .5, 7, 0); }
  // დიდი ხე მარცხნივ სურათის ჩარჩოა: გაზაფხულზე ყვავის, შემოდგომაზე ოქროსფერია, ზამთარში შიშველი ხურმაა ნარინჯისფერი ნაყოფით
  { const y = H * .6, k = pm(y); if (leafy) { const cr = season.crowns[o.season === 'spring' ? 1 : 0], r = Math.min(H * .2, W * .33); put(leafTree(r, Math.round(H * .27), RS(frost ? cr.map(c => mix(hex(c), [214, 226, 238], .4)) : cr), bark(0), { seed: 3, ...snowOpt(0) }), W * .015, y, 1.1); }
    else put(bareTree(k * 3.3, bark(0), { seed: 11, rime: cover || frost ? RS(RIME) : null, heavy: cover === 1, fruit: RS(['#b8481a', '#ee7d22', '#ffb657']) }), W * .04, y, 1); }
  fir(1.01, .635, 4.1, 21);
  sc.trees.sort((p, q) => p.base - q.base);
  // ბუჩქები
  for (const [u, v, r, i] of [[.09, .625, .3, 1], [.2, .63, .2, 0], [.93, .665, .28, 2], [.0, .97, .3, 0], [1.0, .99, .3, 1]]) { const y = H * v, q = r * pm(y); const cr = leafy ? season.crowns[(i + 2) % season.crowns.length] : ['#263f2c', '#3f5f3c', '#62824e', '#8fa868'];
    const b = bush(q, RS(frost ? cr.map(c => mix(hex(c), [214, 226, 238], .5)) : cr), { seed: i + 40 + Math.round(u * 9), ...snowOpt(0) });
    put(b, W * u, y + b.h * .12, .25); if (season.bare) { const t = sc.trees.at(-1); t.berries = Array.from({ length: Math.round(q * .7) }, () => [(R() - .5) * 1.5 * q + b.cx, b.h * (.3 + R() * .45)]); t.berryR = q > 14 ? 2 : 1; } }

  // ---- ტბა: ნამდვილი არეკვლა (ცა + მთები + ხეები ამობრუნებული)
  { const all = document.createElement('canvas'); all.width = W; all.height = H; const c = all.getContext('2d', { willReadFrequently: true }); c.drawImage(sc.sky, 0, 0);
    if (sc.sunVisible && (low || night)) { c.fillStyle = low ? '#ffe9b0' : '#f6f0d2'; c.beginPath(); c.arc(sc.sun.x, sc.sun.y, sc.sun.r, 0, 7); c.fill(); }
    c.drawImage(sc.back, 0, 0); for (const t of sc.trees) if (t.base < lk.y - lk.ry * .5) c.drawImage(t.spr.cv, t.x, t.y);
    const src = c.getImageData(0, 0, W, H).data, wt = new Bmp(W, lk.ry * 2 + 3), y0 = lk.y - lk.ry, deep = S('#23506e'), ice = RS(['#93b6cf', '#b5d0e2', '#d3e5f0', '#eef7fc']);
    for (let j = 0; j < wt.h; j++) for (let x = 0; x < W; x++) {
      const sy = clamp(Math.round(yh - 1 - j * 4.6), 0, H - 1), i = (sy * W + x) * 4, col = [src[i], src[i + 1], src[i + 2]];
      if (frozen) { const cr = Math.abs(fbm(x / H * 9, j / H * 40, 91, 3) - .5) < .018, dust = cover === 1 && fbm(x / H * 10, j / H * 50, 92, 2) > .5; wt.set(x, j, dust ? S(SNOW[3 + (hash(x, j) > .5)]) : cr ? ice[3] : mix(tone(ice, .4 + fbm(x / H * 14, j / H * 60, 93, 2) * .5, x, j), col, .3)); }
      else wt.set(x, j, mix(col, deep, .16 + j / wt.h * .26));
    }
    sc.water = wt.canvas(); sc.waterRows = [];
    for (let j = 0; j < wt.h; j++) { let a = -1, b = -1; for (let x = 0; x < W; x++) if (lakeE(x, y0 + j) < .98) { if (a < 0) a = x; b = x; } if (a >= 0) sc.waterRows.push([y0 + j, j, a, b - a + 1]); } }

  // ---- მოძრავი ბალახი, ყვავილები, ლერწამი
  sc.blades = [];
  if (cover < 1) for (let i = 0; i < W * 1.5; i++) { const x = R() * W, y = Math.round(yh + H * .1 + Math.sqrt(R()) * (H * 1.03 - yh - H * .1)); if (Math.abs(x - pathAt(y).cx) < pathAt(y).hw * 1.02 || onLake(x, y, 1.1)) continue; const h = Math.round((.07 + R() * .11) * pm(y)); sc.blades.push({ x: Math.round(x), y, h, w: pm(y) > 85 ? 2 : 1, c: css(gT[1 + Math.floor(R() * 2)]), t: css(R() > .5 ? tip : gT[3]), ph: R() * 6 }); }
  sc.blades.sort((a, b) => a.y - b.y);
  sc.flowers = []; const cache = new Map();
  if (!cover && !frost) for (let i = 0; i < W * 1.5 * season.flowers; i++) {
    const x = Math.round(R() * W), y = Math.round(yh + H * .07 + Math.sqrt(R()) * (H - yh - H * .06)); if (fbm(x / H * 6, y / H * 9, 63, 2) < .46 || Math.abs(x - pathAt(y).cx) < pathAt(y).hw * 1.12 || onLake(x, y, 1.2)) continue;
    const k = pm(y), [kind, col] = season.kinds[Math.floor(clamp(fbm(x / H * 4, y / H * 6, 64, 2) * 1.7 - .35 + (R() - .5) * .3, 0, .999) * season.kinds.length)], r = Math.round(.03 * k * (.8 + R() * .4) * 2) / 2, key = kind + col + r;
    if (!cache.has(key)) cache.set(key, flowerSprite(kind, col, r, S)); sc.flowers.push({ x, y, h: Math.round((.11 + R() * .13) * k), spr: cache.get(key), ph: R() * 6, leaf: k > 55 });
  }
  sc.flowers.sort((a, b) => a.y - b.y);
  sc.stem = css(S(frost ? '#a9bfae' : '#3b7a35'));
  const rd = pm(lk.y + lk.ry * .7); sc.reeds = Array.from({ length: 13 }, (_, i) => ({ x: Math.round(lk.x - lk.rx * (.99 - i * .028) + hash(i, 1) * 3), y: Math.round(lk.y + lk.ry * (.1 + i * .06)) + (i & 1), h: Math.round(rd * (.5 + hash(i, 2) * .5)), ph: i, tail: i % 3 === 0 }));
  sc.reedC = css(S(cover || frost ? '#c9d4d0' : season.bare || o.season === 'autumn' ? '#b39a5c' : '#5d8a3e')); sc.reedD = css(S('#6b4226'));

  // ---- ღრუბლები
  const lit = c => c.map(hex).map(x => night ? x.map((v, i) => v * [.26, .32, .5][i] + [6, 9, 22][i]) : low ? mix(x, hex(o.phase === 'dusk' ? '#ff8f6e' : '#ffbfae'), .5 * (1 - m.ov * 1.3)) : x);
  let fair = lit(['#9db3cd', '#bccde0', '#d9e5f0', '#f1f6fb', '#ffffff']); if (low && !m.ov) fair = (o.phase === 'dusk' ? ['#6d4a86', '#a85a88', '#e2788a', '#ffab84', '#ffe0a8'] : ['#8c8fc4', '#b9a6cf', '#e8bccb', '#ffd9c4', '#fff4dc']).map(hex);
  if (m.sunny) fair = lit(['#6f8197', '#93a4b6', '#bac7d3', '#e2e9ee', '#ffffff']);
  const DECK = { cloudy: ['#8798a9', '#a0afbd', '#b9c5cf', '#d2dae0', '#e9edef'], drizzle: ['#66788a', '#8091a1', '#9aa9b6', '#b3bfc9', '#ccd5db'], rain: ['#4b5c6f', '#617385', '#7b8c9c', '#95a4b1', '#b0bcc5'], heavy: ['#334152', '#455566', '#5b6b7b', '#748391', '#909da8'],
    storm: ['#141b2b', '#232c40', '#374156', '#535e72', '#7c8593'], sleet: ['#6d7f92', '#8595a6', '#9eadba', '#b8c4ce', '#d2dae0'], snow: ['#94a7ba', '#abbccc', '#c1cfdb', '#d7e1e9', '#edf2f6'], blizzard: ['#a4b3c0', '#b4c1cc', '#c4cfd8', '#d5dde3', '#e4e9ed'] }[o.kind];
  sc.decks = [];
  if (DECK && !m.sunny) { const r = lit(DECK), dn = { cloudy: .55, drizzle: .7, storm: .95 }[o.kind] ?? .82; sc.decks.push({ cv: deck(W, Math.round(H * .4), r.map(c => mix(c, m.at(.55), .35)), 11, dn), v: .8, y: 0 }, { cv: deck(W, Math.round(H * .27), r, 57, dn - .06), v: 1.7, y: 0 }); }
  if (o.kind === 'cloudy') fair = lit(DECK).map(c => mix(c, [255, 255, 255], night ? 0 : .16));
  const nC = m.sunny ? 5 : m.heat || o.kind === 'clear' && frost ? 0 : { clear: 1, partly: 5, cloudy: 3 }[o.kind] ?? 0, tiny = o.kind === 'clear', sz = Math.min(W, H * 1.1);
  sc.clouds = Array.from({ length: nC }, (_, i) => { const near = i % 2 === 0, cw = Math.round(sz * (tiny ? .26 : near ? .42 + R() * .2 : .2 + R() * .14)), spr = cumulus(cw, R, fair); return { spr, x: (i + R() * .5) / nC * (W + cw) - cw * .5 + (tiny ? W * .2 : 0), y: Math.round(H * (near ? .015 + R() * .1 : .17 + R() * .1)), v: near ? 1.1 : .5 }; }).sort((a, b) => a.v - b.v);

  // ვარსკვლავები
  sc.stars = night && m.ov < .2 ? Array.from({ length: Math.round(W * .5) }, () => ({ x: Math.floor(R() * W), y: Math.floor(R() * H * .36), ph: R() * 6, big: R() > .9, c: R() > .7 ? [255, 226, 190] : R() > .5 ? [190, 212, 255] : [255, 255, 245] })) : [];
  // ნისლი და თოვლის მტვერი
  const fc = mix(m.haze, night ? [120, 132, 160] : [255, 255, 255], .45);
  sc.fogs = [];
  if (o.kind === 'fog') sc.fogs = [[.3, .24, .95, 2, 0], [.44, .22, .85, -1.6, 0], [.6, .3, .7, 3, 1]]; else if (o.phase === 'dawn' && !wet) sc.fogs = [[.4, .13, .75, 1.2, 0]];
  else if (o.kind === 'heavy' || o.kind === 'storm') sc.fogs = [[.38, .16, .6, 5, 0]]; else if (o.kind === 'blizzard') sc.fogs = [[.2, .4, .75, 34, 0], [.66, .3, .8, 60, 1]]; else if (o.kind === 'sleet' || o.kind === 'rain') sc.fogs = [[.36, .13, .5, 2, 0]];
  sc.fogs = sc.fogs.map(([y, h, p, v, front], i) => ({ cv: fogBand(W * 2, Math.round(H * h), fc, 200 + i * 31, p), y: Math.round(H * y), v, front: !!front }));

  // ცისარტყელა
  if (m.sunny) { const rb = new Bmp(W, yh + 4), cx = W * .4, cy = yh + H * .12, rr = Math.max(W * .46, H * .4), tw = H * .038, cs = ['#a06be0', '#5b78ee', '#45b7e8', '#5fd07a', '#ffe95e', '#ffab45', '#ff5e55'].map(hex);
    for (let y = 0; y < rb.h; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x - cx, y - cy) - rr; if (d >= 0 && d < tw) rb.set(x, y, cs[Math.floor(d / tw * 7)], (.62 - Math.abs(d / tw - .5) * .35) * smooth(yh + 4, yh - H * .1, y)); else if (d < 0 && d > -H * .2) { const a = (1 + d / (H * .2)) * .14; if (a > bay(x, y) * .14) rb.set(x, y, [255, 255, 255], .1); } else if (d > tw * 2.1 && d < tw * 2.9) rb.set(x, y, cs[6 - Math.floor((d / tw - 2.1) / .8 * 7)], .13); }
    sc.rainbow = rb.canvas(); }
  return sc;
}
