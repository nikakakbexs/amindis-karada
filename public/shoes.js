// ფეხსაცმელი კაცუნაზე: ორივე ფეხზე, წინიდან დანახული (ცხვირი მაყურებლისკენ).
// ფოტოდან გამოყვანილი ხატულა ფეხსაცმელს გვერდიდან აჩვენებს, ამიტომ კაცუნაზე ფეხსაცმელს ვხატავთ
// წინა ხედის ჩონჩხზე, ფერებს კი ვიღებთ ნივთის საკუთარი ხატულიდან: ზედა ნაწილის ფერი, ძირის ფერი
// და აქცენტი (მაგ. ლოგოს ზოლი). ხატულის გარეშე ვიყენებთ ნივთის ძირითად ფერს.
//
// ჩონჩხის ასოები: o კონტური, U ზედა ნაწილი, H მისი ნათელი მხარე, u ჩრდილი, T ენა, L თასმები,
// A აქცენტი (ცხვირის ზოლი), S ძირი, s ძირის ჩრდილი, K კანი არ იხატება (ფეხი ჩანს).

import { shoeForm } from './garments.js';

const SNEAKER = [
  '......ooooooooo......',
  '......oTTTTTTTo......',
  '.....ooTTTTTTToo.....',
  '....oUUoTTTTToUUo....',
  '....oHUoLLLLLoUuo....',
  '...oHUUUoTTToUUUuo...',
  '...oHUUoLLLLLoUUuo...',
  '..oHUUUUoTTToUUUUuo..',
  '..oHUUUoLLLLLoUUUuo..',
  '..oHUUUUUoooUUUUUuo..',
  '.oHUUUUUUUUUUUUUUUuo.',
  '.oHUUUUUUUUUUUUUUuuo.',
  '.oHHUUUUUUUUUUUUUuuo.',
  '.ouAAAAAAAAAAAAAAAuo.',
  'oSSSSSSSSSSSSSSSSSSSo',
  'oSSSSSSSSSSSSSSSSSSso',
  'osssssssssssssssssssso'.slice(0, 21),
  '.ooooooooooooooooooo.',
];
// ჩექმა: იგივე, ზემოთ ყელით
const BOOT_SHAFT = [
  '.....ooooooooooo.....',
  '.....oHUUUUUUUuo.....',
  '.....oHUUUUUUUuo.....',
  '.....oHUUUUUUUuo.....',
  '.....oHUUUUUUUuo.....',
  '.....oHUUUUUUUuo.....',
  '.....oHUUUUUUUuo.....',
  '.....ouuuuuuuuuo.....',
];
const BOOT = [...BOOT_SHAFT, ...SNEAKER.slice(2).map((r, i) => i === 0 ? '.....oUUTTTTTUUo.....' : r)];
// ლოფერი / კლასიკური: დაბალი, თასმების გარეშე
const LOW_SOLE = [
  '.ouuuuuuuuuuuuuuuuuo.',
  'oSSSSSSSSSSSSSSSSSSSo',
  'ossssssssssssssssssso',
  '.ooooooooooooooooooo.',
];
const LOAFER = [
  '......KKKKKKKKK......',
  '....ooKKKKKKKKKoo....',
  '....oUoKKKKKKKoUo....',
  '...oHUoKKKKKKKoUuo...',
  '...oHUUoooooooUUuo...',
  '..oHUUUUUUUUUUUUUuo..',
  '..oHUUoAAAAAAAoUUuo..',
  '..oHUUUoooooooUUUuo..',
  '.oHUUUUUUUUUUUUUUUuo.',
  '.oHUUUUUUUUUUUUUUuuo.',
  '.oHHUUUUUUUUUUUUUuuo.',
  '.oHHUUUUUUUUUUUUuuuo.',
  ...LOW_SOLE,
];
// ტუფლი: ღრმა ამოჭრილი, ცხვირი ვიწრო
const PUMP = [
  '.....ooooooooooo.....',
  '.....ouuuuuuuuuo.....',
  '....ooUUUUUUUUUoo....',
  '....oHUUUUUUUUUuo....',
  '...oHUUUUUUUUUUUuo...',
  '...oHUUUUUUUUUUUuo...',
  '...oHUUUUUUUUUUUuo...',
  '...oHUUUUUUUUUUUuo...',
  '..oHUUUUUUUUUUUUUuo..',
  '..oHUUUUUUUUUUUUUuo..',
  '..oHHUUUUUUUUUUUuuo..',
  '..ouuuuuuuuuuuuuuuo..',
  '..oSSSSSSSSSSSSSSSo..',
  '..ossssssssssssssso..',
  '...ooooooooooooooo...',
];
// სანდალი: წვივის და ტერფის ღვედი, შუაში და თითებთან კანი ჩანს
const SANDAL = [
  '....oUUUUUUUUUUUo....',
  '....oHUUUUUUUUUuo....',
  '....ouuuuuuuuuuuo....',
  '.....KKKKKKKKKKK.....',
  '.....KKKKKKKKKKK.....',
  '....KKKKKKKKKKKKK....',
  '...oHUUUUUUUUUUUuo...',
  '...oHUUUUUUUUUUUuo...',
  '..oHUUUUUUUUUUUUUuo..',
  '..ouuuuuuuuuuuuuuuo..',
  '..KKKKKKKKKKKKKKKKK..',
  'oSSSSSSSSSSSSSSSSSSSo',
  ...LOW_SOLE.slice(1),
];

// ბოტასი: სქელი, განიერი ძირი და ცხვირის გადასაკრავი
const TRAINER = [
  '......ooooooooo......',
  '.....oTTTTTTTTTo.....',
  '....ooTTTTTTTTToo....',
  '...oHUoLLLLLLLoUuo...',
  '...oHUUoTTTTToUUuo...',
  '..oHUUUoLLLLLoUUUuo..',
  '..oHUUUUoTTToUUUUuo..',
  '..oHUUUUoLLLoUUUUuo..',
  '..oHUUUUUoooUUUUUuo..',
  '.oHUUUUUUUUUUUUUUUuo.',
  '.oHUUAAAAAAAAAAAUUuo.',
  '.oHAAUUUUUUUUUUUAAuo.',
  '.oAUUUUUUUUUUUUUUUAo.',
  'ouuuuuuuuuuuuuuuuuuuo',
  'oSSSSSSSSSSSSSSSSSSSo',
  'oSSSSSSSSSSSSSSSSSSso',
  'oSSSSSSSSSSSSSSSSSsso',
  'ossssssssssssssssssso',
  '.ooooooooooooooooooo.',
];
// მაღალყელიანი კედი: ყელი კოჭამდე, თასმები ბოლომდე
const HIGHTOP = [
  '.....ooooooooooo.....',
  '.....oUoTTTTToUo.....',
  '.....oHoLLLLLouo.....',
  '.....oHoTTTTTouo.....',
  '.....oHoLLLLLouo.....',
  '.....oHoTTTTTouo.....',
  '....oHUoLLLLLoUuo....',
  ...SNEAKER.slice(5),
];

const SHAPES = { trainer: TRAINER, sneaker: SNEAKER, hightop: HIGHTOP, laceboot: BOOT, boot: BOOT, loafer: LOAFER, oxford: LOAFER, heel: PUMP, sandal: SANDAL, slide: SANDAL };
export const shoeShape = it => SHAPES[shoeForm(it)] || SNEAKER;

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

// წყვილის დახატვა: აბრუნებს canvas-ს (1 პიქსელი = sweater-ის პიქსელი), ორი ფეხსაცმელი gap-ით
export function drawShoes(shape, { upper, sole, accent }, gap) {
  const W = 21, H = shape.length, cv = document.createElement('canvas');
  cv.width = W * 2 + gap; cv.height = H;
  const ctx = cv.getContext('2d');
  const dark = lum(upper) < 0.35;
  const lace = dist(upper, sole) > 60 ? sole : shade(upper, dark ? 0.35 : -0.25);
  const outline = shade(mix(upper, [12, 10, 26], 0.75), -0.4);
  const pal = {
    o: outline, U: upper, H: shade(upper, dark ? 0.18 : 0.14), u: shade(upper, -0.2), T: shade(upper, -0.1),
    L: lace, A: accent || shade(upper, -0.12), S: sole, s: shade(sole, -0.18),
  };
  for (const ox of [0, W + gap]) shape.forEach((row, y) => [...row].forEach((ch, x) => {
    const c = pal[ch]; if (!c) return;
    ctx.fillStyle = css(c); ctx.fillRect(ox + x, y, 1, 1);
  }));
  return cv;
}
export const colorOf = hexOrEmpty => (hexOrEmpty && hexOrEmpty.startsWith('#') && hexOrEmpty.length === 7 ? hex(hexOrEmpty)
  : hexOrEmpty && hexOrEmpty.length === 4 ? hex('#' + [...hexOrEmpty.slice(1)].map(c => c + c).join('')) : [120, 120, 120]);

// წინა ხედი ნივთის საკუთარი გვერდითი ხატულიდან (მაქსიმალური სიზუსტით): ჩონჩხი იძლევა მხოლოდ ფორმას
// (კონტური, თასმების/ენის/ძირის ადგილი), ფერები კი ხატულიდან მოდის იმავე სიმაღლეზე: ცენტრში ცხვრის ფერი,
// კიდეებისკენ ფეხსაცმლის გვერდი (ამიტომ ლოგოს/ზოლის კიდე ოდნავ ჩანს, როგორც ნამდვილზე).
export function drawShoesFromSide(shape, side, colors, gap) {
  const W = 21, H = shape.length, cv = document.createElement('canvas');
  cv.width = W * 2 + gap; cv.height = H;
  const sw = side.width, sh = side.height, sd = side.getContext('2d').getImageData(0, 0, sw, sh).data;
  const at = (x, y) => { const o = (y * sw + x) * 4; return sd[o + 3] >= 128 ? [sd[o], sd[o + 1], sd[o + 2]] : null; };
  // ქუსლის მხარე უფრო მაღალია
  const colH = x => { let n = 0; for (let y = 0; y < sh; y++) if (at(x, y)) n++; return n; };
  let L = 0, R = 0; for (let x = 0; x < sw / 4; x++) { L += colH(x); R += colH(sw - 1 - x); }
  const toeRight = L > R;
  const spans = [];
  for (let y = 0; y < sh; y++) {
    let l = -1, r = -1;
    for (let x = 0; x < sw; x++) { const c = at(x, y); if (c && lum(c) >= 0.2) { if (l < 0) l = x; r = x; } } // კონტურის გარეშე
    spans.push(l < 0 ? null : [l, r]);
  }
  const pick = (v, u) => { // v: სიმაღლე 0..1 (ზემოდან), u: -1..1 (ცენტრიდან კიდემდე)
    let iy = Math.min(sh - 1, Math.max(0, Math.floor(v * sh)));
    for (let k = 0; k < sh && !spans[iy]; k++) iy = spans[iy + k] ? iy + k : spans[iy - k] ? iy - k : iy;
    const sp = spans[iy]; if (!sp) return null;
    const len = sp[1] - sp[0], back = (1 - Math.sqrt(Math.max(0, 1 - u * u))) * 0.25 * len;
    const ix = Math.round(toeRight ? sp[1] - 3 - back : sp[0] + 3 + back);
    for (let k = 0; k < 6; k++) for (const yy of [iy + k, iy - k]) {
      const c = yy >= 0 && yy < sh && at(Math.min(sw - 1, Math.max(0, ix)), yy);
      if (c && lum(c) >= 0.2) return c;
    }
    return null;
  };
  const { upper } = colors, outline = shade(mix(upper, [12, 10, 26], 0.75), -0.4);
  const ctx = cv.getContext('2d');
  const TONE = { H: 0.12, u: -0.15, T: -0.06, s: -0.18, S: 0, U: 0, A: 0 };
  shape.forEach((row, y) => {
    const xs = [...row].map((ch, x) => (ch !== '.' && ch !== 'o' && ch !== 'K' ? x : -1)).filter(x => x >= 0);
    if (!xs.length) return;
    const x0 = Math.min(...xs), x1 = Math.max(...xs), cx = (x0 + x1 + 1) / 2, hw = Math.max(1, (x1 - x0 + 1) / 2);
    [...row].forEach((ch, x) => {
      if (ch === '.' || ch === 'K') return;
      let c;
      if (ch === 'o') c = outline;
      else {
        const base = pick((y + 0.5) / H, Math.max(-1, Math.min(1, (x + 0.5 - cx) / hw))) || colors.upper;
        c = ch === 'L' ? shade(base, lum(base) > 0.55 ? -0.12 : 0.22) : shade(base, TONE[ch] ?? 0);
      }
      ctx.fillStyle = css(c);
      for (const ox of [0, W + gap]) ctx.fillRect(ox + x, y, 1, 1);
    });
  });
  return cv;
}
