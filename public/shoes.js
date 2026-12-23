// ფეხსაცმელი კაცუნაზე: ორივე ფეხზე, წინიდან დანახული (ცხვირი მაყურებლისკენ).
// ხატულა ფეხსაცმელს გვერდიდან აჩვენებს, წინა ხედს ამიტომ აქ ვხატავთ: ნაწილები (ენა, თასმები, ცხვირი, ძირი) ჩვენია, თითოს ფერი კი
// ნივთის საკუთარი ხატულის იმავე ნაწილიდან მოდის. ზომა ტერფს მიჰყვება: 17 პიქსელი სიგანე, ტერფი 14-ია (body3d.js FOOT).
//
// ასოები: o კონტური, T ენა, L თასმები, E თასმების გარშემო, Q გვერდი, B ცხვირის ზედა, M ცხვირის გარსი, S ძირი, s ძირის ქვედა ფენა, K კანი ჩანს

import { shoeForm } from './garments.js';

const TOP = [ // ყელი და ენა
  '....ooooooooo....',
  '....oTTTTTTTo....',
  '...oQoTTTTToQo...',
];
const LACES = [
  '...oQELLLLLEQo...',
  '..oQQETTTTTEQQo..',
  '..oQQELLLLLEQQo..',
  '..oQEETTTTTEEQo..',
  '..oQEELLLLLEEQo..',
  '.oQQEEBBBBBEEQQo.',
];
const TOE = [
  '.oQMBBBBBBBBBMQo.',
  '.oMMBBBBBBBBBMMo.',
  '.oMMMBBBBBBBMMMo.',
  '.oMMMMMMMMMMMMMo.',
];
const FLAT = ['oSSSSSSSSSSSSSSSo', 'ossssssssssssssso', '.ooooooooooooooo.'];
const THICK = ['oSSSSSSSSSSSSSSSo', ...FLAT];
const RIM = '...ooooooooooo...', SHAFT = '..oQQETTTTTEQQo..', SHAFT_L = '..oQQELLLLLEQQo..', PLAIN = '..oQQQQQQQQQQQo..'; // ყელი კოჭზე განიერია
const VAMP = ['..oQQQQQQQQQQQo..', '..oQQQQQQQQQQQo..', '..oQQQQQQQQQQQo..', '..oQQQQBBBQQQQo..', '.oQQQBBBBBBBQQQo.']; // უთასმო ჩექმა
const LOAFER = [ // დაბალი, თასმების გარეშე: ამოჭრილში ფეხი ჩანს
  '....KKKKKKKKK....',
  '...ooKKKKKKKoo...',
  '..oQoKKKKKKKoQo..',
  '..oQQoooooooQQo..',
  '..oQELLLLLLLEQo..',
  '.oQQEEEEEEEEEQQo.',
  '.oQBBBBBBBBBBBQo.',
  '.oQBBBBBBBBBBBQo.',
  '.oMBBBBBBBBBBBMo.',
  '.oMMBBBBBBBBBMMo.',
  '.oMMMMMMMMMMMMMo.',
  ...FLAT,
];
const PUMP = [ // ტუფლი: ღრმა ამოჭრილი, ცხვირი ვიწრო
  '...KKKKKKKKKKK...',
  '...oKKKKKKKKKo...',
  '...oKKKKKKKKKo...',
  '..oQoKKKKKKKoQo..',
  '..oQQoKKKKKoQQo..',
  '..oQQBoooooBQQo..',
  '..oQBBBBBBBBBQo..',
  '..oMBBBBBBBBBMo..',
  '...oMBBBBBBBMo...',
  '...oMMMBBBMMMo...',
  '...ossssssssso...',
  '....ooooooooo....',
];
const SANDAL = [ // ღვედები, შუაში და თითებთან კანი ჩანს
  '...oQQQQQQQQQo...',
  '...oMMMMMMMMMo...',
  '...KKKKKKKKKKK...',
  '...KKKKKKKKKKK...',
  '..oQQQQQQQQQQQo..',
  '..oQQQQQQQQQQQo..',
  '.oMMMMMMMMMMMMMo.',
  '.KKKKKKKKKKKKKKK.',
  '.KKKKKKKKKKKKKKK.',
  ...FLAT,
];
// ღია ფეხსაცმლის გვერდი, თუ ნივთის ხატულა გვერდიდან არ არის (წყვილის ფოტო): ცხვირი მარცხნივ
const SIDE = {
  heel: [
    '..........................QQQQ.',
    '........................QQQQQQ.',
    '......................QQQQQQQQ.',
    '....................QQQQQQQQQQ.',
    '.......QQQ.......QQQQQQQQQQQQQ.',
    '....QQQQQQQQQQQQQQQQQQQQQQQQQQ.',
    '..QQQQQQQQQQQQQQQQQQQQQQQQQss..',
    '.QQQQQQQQQQQQQQQQQQQQQQQ..sss..',
    'QQQQQQQQQQQQQQQQQQQQ......sss..',
    'QQQQQQQQQQQQQQQQQ.........ss...',
    'ssssssssssssss............ss...',
    '.ssssssssssss.............ss...',
  ],
  sandal: [
    '..................QQQQQQQQQQQQ.',
    '..................MMMMMMMMMMMM.',
    '.........................QQQQ..',
    '........QQQQQ.............QQQ..',
    '.......QQQQQQQ............QQQ..',
    '......QQQQQQQQQ...........QQQ..',
    '.....QQQQQQQQQQQ..........QQQ..',
    '.....QQQQQQQQQQQ..........QQQ..',
    '.....MMMMMMMMMMM..........MMM..',
    'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSS.',
    'ssssssssssssssssssssssssssssss.',
    '.ssssssssssssssssssssssssssss..',
  ],
};
// ყელის რიგები ჩექმას თავისი ხატულის პროპორციით ემატება (aspect = სიმაღლე / სიგრძე)
const shaft = (aspect, def, base) => Math.max(3, Math.min(30, aspect ? Math.round(aspect * LEN) - base : def));
const LEN = 31; // ფეხსაცმლის სიგრძე გვერდიდან (man3d.js)
export function shoeShape(it, aspect = 0) {
  const f = shoeForm(it);
  const laced = n => [RIM, ...Array.from({ length: n }, (_, i) => (i % 2 ? SHAFT_L : SHAFT)), ...LACES, ...TOE, ...FLAT];
  if (f === 'trainer') return [...TOP, ...LACES.slice(0, 5), ...TOE, ...THICK];
  if (f === 'hightop') return laced(shaft(aspect, 6, 14));
  if (f === 'laceboot') return laced(shaft(aspect, 7, 14));
  if (f === 'boot') return [RIM, ...Array(shaft(aspect, 7, 13)).fill(PLAIN), ...VAMP, ...TOE, ...FLAT];
  if (f === 'loafer' || f === 'oxford') return LOAFER;
  if (f === 'heel') return PUMP;
  if (f === 'sandal' || f === 'slide') return SANDAL;
  return [...TOP, ...LACES, ...TOE, ...FLAT];
}

// ---------- ფერები ----------
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const lum = ([r, g, b]) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const mix = (c, t, k) => c.map((v, i) => Math.round(v + (t[i] - v) * k));
const shade = (c, k) => k > 0 ? mix(c, [255, 255, 255], k) : mix(c, [0, 0, 0], -k);
const css = c => `rgb(${c[0]},${c[1]},${c[2]})`;

// ხატულიდან: ზედა ნაწილის ფერი (ზედა 65%), ძირის ფერი (ქვედა 22%), აქცენტი (სხვა შესამჩნევი ფერი)
export function shoeColors(cv, cell) {
  const w = Math.round(cv.width / cell), h = Math.round(cv.height / cell);
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  const px = [];
  let y0 = h, y1 = -1;
  for (let gy = 0; gy < h; gy++) for (let gx = 0; gx < w; gx++) {
    const o = (Math.min(cv.height - 1, Math.floor((gy + 0.5) * cell)) * cv.width + Math.min(cv.width - 1, Math.floor((gx + 0.5) * cell))) * 4;
    if (d[o + 3] < 128) continue;
    const c = [d[o], d[o + 1], d[o + 2]];
    if (lum(c) < 0.12) continue; // კონტური
    px.push([c, gy]); y0 = Math.min(y0, gy); y1 = Math.max(y1, gy);
  }
  if (px.length < 20) return null;
  const mode = list => {
    const bins = new Map();
    for (const c of list) {
      const k = c.map(v => v >> 4).join();
      const b = bins.get(k) || { n: 0, s: [0, 0, 0] };
      b.n++; c.forEach((v, i) => { b.s[i] += v; }); bins.set(k, b);
    }
    return [...bins.values()].sort((a, b) => b.n - a.n).map(b => ({ n: b.n, c: b.s.map(v => Math.round(v / b.n)) }));
  };
  const span = Math.max(1, y1 - y0);
  const upper = mode(px.filter(([, y]) => (y - y0) / span < 0.65).map(p => p[0]))[0]?.c;
  const sole = mode(px.filter(([, y]) => (y - y0) / span > 0.78).map(p => p[0]))[0]?.c || upper;
  const all = mode(px.map(p => p[0]));
  const acc = all.find(b => b.n >= px.length * 0.04 && dist(b.c, upper) > 70 && dist(b.c, sole) > 70);
  return upper && { upper, sole, accent: acc?.c || null };
}

export const colorOf = hexOrEmpty => (hexOrEmpty && hexOrEmpty.startsWith('#') && hexOrEmpty.length === 7 ? hex(hexOrEmpty)
  : hexOrEmpty && hexOrEmpty.length === 4 ? hex('#' + [...hexOrEmpty.slice(1)].map(c => c + c).join('')) : [120, 120, 120]);

// ---------- გვერდითი ხატულის წაკითხვა ----------
// ხატულა უჯრებად: თითო სვეტის ზედა და ქვედა კიდე, ცხვირის მხარე. isSide: ეს მართლა ერთი ფეხსაცმლის გვერდია? (წყვილის ან ზემოდან
// გადაღებული ფოტოს ნახატს ძირი ერთ ხაზზე არ აქვს; ასეთს მხოლოდ ფერები გამოადგება)
function readSide(cv, cell) {
  const w = Math.round(cv.width / cell), h = Math.round(cv.height / cell), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  const at = (x, y) => { const o = (Math.min(cv.height - 1, Math.floor((y + 0.5) * cell)) * cv.width + Math.min(cv.width - 1, Math.floor((x + 0.5) * cell))) * 4; return x >= 0 && y >= 0 && x < w && y < h && d[o + 3] >= 128 ? [d[o], d[o + 1], d[o + 2]] : null; };
  const cols = Array.from({ length: w }, (_, x) => { let t = 0; while (t < h && !at(x, t)) t++; let b = h - 1; while (b > t && !at(x, b)) b--; return t < h ? [t, b] : null; });
  const tall = (a, b) => cols.slice(a, b).reduce((n, c) => n + (c ? c[1] - c[0] : 0), 0), q = Math.max(1, w >> 2);
  const toeRight = tall(0, q) > tall(w - q, w);
  const flat = cols.filter(c => c && c[1] >= h - 1 - Math.max(2, h * 0.07)).length / w;
  return { w, h, at, cols, toeRight, isSide: flat > 0.62 && w > h * 0.8 };
}
// ყველაზე ხშირი ფერი სიაში (ახლო ფერები ერთად); [[r,g,b], წილი]
function modes(list) {
  const out = [];
  for (const c of list) { const g = out.find(b => dist(b.c, c) < 38); if (g) { g.n++; g.c = g.c.map((v, i) => v + (c[i] - v) / g.n); } else out.push({ c: [...c], n: 1 }); }
  return out.sort((a, b) => b.n - a.n).map(b => ({ c: b.c.map(Math.round), k: b.n / list.length }));
}
// ნაწილების ფერები გვერდითი ხატულიდან. u: 0 = ცხვირი, 1 = ქუსლი
function partColors(S) {
  const pick = (u0, u1, row) => { const out = [];
    for (let i = Math.floor(u0 * S.w); i < u1 * S.w; i++) { const x = S.toeRight ? S.w - 1 - i : i, c = S.cols[x]; if (!c) continue; for (const y of row(c)) { const v = y > c[0] && y < c[1] && S.at(x, y); if (v) out.push(v); } }
    return modes(out); };
  const H = S.h, span = (a, b) => Array.from({ length: Math.max(1, Math.round((b - a) * H)) }, (_, i) => Math.floor(a * H) + i);
  const under = (a, b) => ([t]) => Array.from({ length: b - a + 1 }, (_, i) => t + a + i);
  const first = (m, or) => m[0]?.c || or;
  const Q = first(pick(0.26, 0.44, () => span(0.42, 0.7)), [120, 120, 120]); // თასმებსა და ლოგოს შორის: გვერდზე ლოგოს ფერი არ უნდა გადავიდეს
  const all = first(pick(0.05, 0.97, () => span(0.08, 0.76)), Q);
  const S1 = first(pick(0.12, 0.6, () => span(0.82, 0.9)), Q), S2 = first(pick(0.2, 0.7, () => span(0.93, 0.985)), S1);
  const M = first(pick(0.03, 0.2, () => span(0.62, 0.76)), Q), B = first(pick(0.1, 0.27, under(1, 4)), Q), E = first(pick(0.32, 0.5, under(5, 9)), Q);
  const lace = pick(0.32, 0.52, under(1, 3)).filter(m => m.k > 0.15).sort((a, b) => dist(b.c, E) - dist(a.c, E))[0]?.c;
  return { Q, all, S: S1, s: S2, M, B, E, L: lace && dist(lace, E) > 45 ? lace : null, T: first(pick(0.52, 0.6, under(1, 4)), E) };
}
const far = (c, from, k) => (dist(c, from) < 20 ? shade(from, k) : c); // ერთფეროვანზე ნაწილები ერთმანეთისგან ტონით გაირჩევა

// წინა ხედი: აბრუნებს { cv, side }. cv: ორი ფეხსაცმელი gap-ით (1 პიქსელი = sweater-ის პიქსელი). side: იგივე ხატულა, თუ ნამდვილი გვერდია
export function drawShoes(it, side, colors, gap, cell = 6) {
  const S = side && readSide(side, cell), real = !!S?.isSide, form = shoeForm(it);
  let p = real && !['sandal', 'slide', 'heel'].includes(form) ? partColors(S) : { Q: colors.upper, M: colors.upper, B: colors.upper, E: colors.upper, T: colors.upper, S: colors.sole, s: colors.sole, L: null };
  // ტყავის ფეხსაცმელი ერთი ფერისაა: ცხვირზე ფოტოს ანარეკლი ცალკე ფერი არ არის
  if (p.all && ['laceboot', 'boot', 'loafer', 'oxford'].includes(form)) for (const q of ['Q', 'B', 'E', 'M', 'T']) if (Math.abs(lum(p[q]) - lum(p.all)) < 0.5) p[q] = mix(p.all, p[q], 0.2);
  const black = lum(p.Q) < 0.25, k = black ? -1 : 1;
  p = { ...p, M: far(p.M, p.B, -0.1 * k), E: far(p.E, p.Q, -0.07 * k), s: far(p.s, p.S, -0.22) };
  p.T = far(p.T, p.E, -0.16 * k); p.L ||= shade(p.T, lum(p.T) > 0.5 ? -0.24 : 0.34);
  if (dist(p.L, p.T) < 30) p.L = shade(p.T, lum(p.T) > 0.5 ? -0.2 : 0.3);
  if (dist(p.S, p.M) < 24) p.S = shade(p.S, lum(p.S) > 0.85 ? -0.05 : 0.14);
  const shape = shoeShape(it, real ? S.h / S.w : 0), W = shape[0].length, H = shape.length;
  const cv = document.createElement('canvas'); cv.width = W * 2 + gap; cv.height = H;
  const ctx = cv.getContext('2d'), line = shade(mix(p.Q, [12, 10, 26], 0.8), -0.35);
  for (const ox of [0, W + gap]) shape.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.' || ch === 'K') return;
    let c = p[ch] || line;
    if (ch !== 'o') { // შუქი ზემოდან მარცხნიდან, როგორც სხეულზე: მარცხენა კიდე ღიაა, მარჯვენა მუქი, ცხვირზე ანარეკლი
      const at = (dx, dy) => shape[y + dy]?.[x + dx] ?? '.';
      if (at(1, 0) === 'o' && x > W / 2) c = shade(c, -0.17); else if (at(-1, 0) === 'o' && x < W / 2 && ch !== 'S' && ch !== 's') c = shade(c, 0.1);
      if (ch === 'B' && at(0, -1) !== 'B') c = shade(c, 0.12); else if (ch === 'B' && x > W * 0.62) c = shade(c, -0.07);
      if (ch === 'M' && at(0, 1) === 'S') c = shade(c, -0.14); // ძირის თავზე ჩრდილი
      if (ch === 'T' && at(0, -1) === 'L') c = shade(c, -0.14);
    }
    ctx.fillStyle = css(c); ctx.fillRect(ox + x, y, 1, 1);
  }));
  let own = real ? side : null;
  const plan = SIDE[form === 'slide' ? 'sandal' : form];
  if (!own && plan) {
    own = document.createElement('canvas'); own.width = 31 * 4; own.height = plan.length * 4;
    const x2 = own.getContext('2d');
    plan.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '.') return; x2.fillStyle = css(p[ch]); x2.fillRect(x * 4, y * 4, 4, 4); }));
  }
  return { cv, side: own, closed: !['sandal', 'slide'].includes(form), mid: ['heel', 'loafer', 'oxford'].includes(form) ? shape.findIndex(r => r[W >> 1] !== 'K') - shape.findIndex(r => /[^.K]/.test(r)) : 0 }; // closed: ღვედებიანი არ არის; mid: რომელი რიგიდან იხურება
}
