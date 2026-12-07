// ფეხსაცმელი კაცუნაზე: ორივე ფეხზე, წინიდან დანახული (ცხვირი მაყურებლისკენ).
// ფოტოდან გამოყვანილი ხატულა ფეხსაცმელს გვერდიდან აჩვენებს, ამიტომ კაცუნაზე ფეხსაცმელს ვხატავთ
// წინა ხედის ჩონჩხზე, ფერებს კი ვიღებთ ნივთის საკუთარი ხატულიდან: ზედა ნაწილის ფერი, ძირის ფერი
// და აქცენტი (მაგ. ლოგოს ზოლი). ხატულის გარეშე ვიყენებთ ნივთის ძირითად ფერს.
//
// ჩონჩხის ასოები: o კონტური, U ზედა ნაწილი, H მისი ნათელი მხარე, u ჩრდილი, T ენა, L თასმები,
// A აქცენტი (ცხვირის ზოლი), S ძირი, s ძირის ჩრდილი, K კანი არ იხატება (ფეხი ჩანს).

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
const LOAFER = [
  '.....KKKKKKKKKKK.....',
  '....oKKKKKKKKKKKo....',
  '...oHoooooooooooUo...',
  '..oHUUUUUUUUUUUUUuo..',
  '..oHUUoAAAAAAAoUUuo..',
  '.oHUUUUUUUUUUUUUUUuo.',
  '.oHUUUUUUUUUUUUUUuuo.',
  '.oHHUUUUUUUUUUUUUuuo.',
  '.ouuuuuuuuuuuuuuuuuo.',
  'oSSSSSSSSSSSSSSSSSSSo',
  'osssssssssssssssssss' + 'o',
  '.ooooooooooooooooooo.',
];
// სანდალი: ძირი და ორი ღვედი, ფეხის თითები ჩანს
const SANDAL = [
  '....oUUUUUUUUUUUUo...'.slice(0, 21),
  '....ouuuuuuuuuuuuo...'.slice(0, 21),
  '.....KKKKKKKKKKK.....',
  '...KKKKKKKKKKKKKKK...',
  '..oHUUUUUUUUUUUUUuo..',
  '..ouuuuuuuuuuuuuuuo..',
  '..KKKKKKKKKKKKKKKKK..',
  'oSSSSSSSSSSSSSSSSSSSo',
  'osssssssssssssssssss' + 'o',
  '.ooooooooooooooooooo.',
];

const KINDS = [
  [/sandal|slide|flip|სანდალ|ჩუსტ|შლოპ/i, SANDAL],
  [/boot|chelsea|ჩექმ|ბოტ/i, BOOT],
  [/loafer|oxford|derby|brogue|moccasin|heel|pump|ballet|ლოფერ|ტუფლ|მოკასინ|ქუსლ|ბალეტკ/i, LOAFER],
];
export const shoeShape = it => {
  const s = `${it.subtype || ''} ${it.name || ''}`;
  return (KINDS.find(([re]) => re.test(s)) || [, SNEAKER])[1];
};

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
