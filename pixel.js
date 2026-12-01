// ნივთის პიქსელური ხატულა (pixel art) ნამდვილი ფოტოდან.
// 1) ვპოულობთ მხოლოდ ტანსაცმელს: ერთფეროვანი ფონი ნაპირებიდან „იღვრება“ (flood fill);
//    თუ ფონი რთულია ან ნივთი ადამიანს აცვია, AI (Gemini) აბრუნებს ნივთის ზუსტ ნიღაბს (mask).
// 2) ნივთს ვამცირებთ ~48 პიქსელამდე და ფერებს ვამცირებთ ~14-მდე (k-means), ამიტომ
//    ლოგო, ღილაკები, ზოლები და ნახატი რჩება (სხვა ფერად), მაგრამ სტილი პიქსელურია.
// 3) გარშემო შავი კონტური, ზედა ტანსაცმელს საკიდი, და ვადიდებთ მკვეთრად (nearest).
import { aiEnabled, garmentMask } from './ai.js';

export const ICON_VERSION = 1;
const GRID = 64;        // ნივთის უდიდესი მხარე პიქსელებში (დეტალური პიქსელი)
const SCALE = 6;        // ერთი „პიქსელი“ = 6x6 ნამდვილი პიქსელი
const COLORS = 12;
const OUTLINE = [27, 27, 27];

let sharpMod;
const getSharp = async () => (sharpMod ??= (await import('sharp')).default);

// ---------- ნიღაბი ----------
// ფონის ამოცნობა: ნაპირებიდან ვავსებთ ყველა პიქსელს, რომელიც ფონის ფერს ჰგავს
function floodMask(rgb, w, h) {
  const at = i => [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]];
  const border = [];
  for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1);
  // ფონის ფერი = ნაპირის პიქსელების მედიანა
  const med = [0, 1, 2].map(c => border.map(i => rgb[i * 3 + c]).sort((a, b) => a - b)[border.length >> 1]);
  // ფერთა მანძილი + გაჯერების სხვაობა (კრემისფერი ნივთი თეთრ ფონზე რომ არ „დაიღვაროს“)
  const chroma = p => Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]);
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) + 1.5 * Math.abs(chroma(p) - chroma(q));
  const uniform = border.filter(i => dist(at(i), med) < 40).length / border.length;
  const bg = new Uint8Array(w * h);
  const stack = border.filter(i => dist(at(i), med) < 40);
  for (const i of stack) bg[i] = 1;
  while (stack.length) {
    const i = stack.pop(), x = i % w, y = (i / w) | 0;
    for (const j of [x > 0 && i - 1, x < w - 1 && i + 1, y > 0 && i - w, y < h - 1 && i + w]) {
      if (j === false || bg[j]) continue;
      // ფონი: ახლოსაა ფონის ფერთან, ან მეზობელ ფონის პიქსელთან (ჩრდილის რბილი გადასვლა)
      if (dist(at(j), med) < 26 || (dist(at(j), at(i)) < 5 && dist(at(j), med) < 60)) { bg[j] = 1; stack.push(j); }
    }
  }
  const mask = new Uint8Array(w * h);
  let n = 0;
  for (let i = 0; i < w * h; i++) if (!bg[i]) { mask[i] = 1; n++; }
  return { mask, uniform, fill: n / (w * h) };
}

// AI-ს ნიღაბი: [{ box_2d: [y0,x0,y1,x1] 0..1000, mask: PNG base64 ყუთის ზომაზე }]
async function aiMask(jpeg, w, h, info) {
  const sharp = await getSharp();
  const r = await garmentMask({ image: jpeg, ...info });
  if (!r) return null;
  const [y0, x0, y1, x1] = r.box.map(v => Math.min(1000, Math.max(0, v)) / 1000);
  const left = Math.round(x0 * w), top = Math.round(y0 * h);
  const bw = Math.max(1, Math.round((x1 - x0) * w)), bh = Math.max(1, Math.round((y1 - y0) * h));
  const m = await sharp(Buffer.from(r.mask, 'base64')).greyscale().resize(bw, bh, { fit: 'fill' }).raw().toBuffer();
  const mask = new Uint8Array(w * h);
  let n = 0;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const X = left + x, Y = top + y;
    if (X < w && Y < h && m[y * bw + x] > 127) { mask[Y * w + X] = 1; n++; }
  }
  return n > 50 ? { mask, fill: n / (w * h) } : null;
}

// ---------- ფერები ----------
function kmeans(pixels, k) {
  // k-means++ საწყისები: პატარა ლოგოს ფერიც რომ არ დაიკარგოს, შორეულ ფერებს ვანიჭებთ პრიორიტეტს
  const n = pixels.length / 3, P = i => [pixels[i * 3], pixels[i * 3 + 1], pixels[i * 3 + 2]];
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const cents = [P(Math.floor(n / 2))];
  const best = new Float64Array(n).fill(Infinity);
  while (cents.length < Math.min(k, n)) {
    let far = 0, farD = -1;
    for (let i = 0; i < n; i++) {
      best[i] = Math.min(best[i], d2(P(i), cents[cents.length - 1]));
      if (best[i] > farD) { farD = best[i]; far = i; }
    }
    if (farD < 60) break; // ფერები უკვე დაფარულია
    cents.push(P(far));
  }
  const lab = new Int32Array(n);
  for (let it = 0; it < 10; it++) {
    const sum = cents.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < n; i++) {
      let bi = 0, bd = Infinity;
      for (let c = 0; c < cents.length; c++) { const d = d2(P(i), cents[c]); if (d < bd) { bd = d; bi = c; } }
      lab[i] = bi; const s = sum[bi]; s[0] += pixels[i * 3]; s[1] += pixels[i * 3 + 1]; s[2] += pixels[i * 3 + 2]; s[3]++;
    }
    sum.forEach((s, c) => { if (s[3]) cents[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]].map(Math.round); });
  }
  return { cents, lab };
}

// ---------- საკიდი (ზედა ტანსაცმელს) ----------
function drawHanger(put, cx, topY) {
  const hook = [[0, 0], [1, 0], [2, 1], [2, 2], [1, 3], [0, 4], [0, 5]]; // კაუჭი
  for (const [dx, dy] of hook) put(cx + dx - 1, topY + dy, [95, 95, 100]);
  for (let dx = -6; dx <= 6; dx++) { // ხის მხრები
    const y = topY + 6 + Math.round(Math.abs(dx) / 3);
    put(cx + dx, y, [181, 120, 64]); put(cx + dx, y + 1, [140, 88, 44]);
  }
}

// img: { mediaType, base64 }; info: { category, subtype, color, kind } (kind = ჩვენი კატეგორია: top/outer/...)
export async function pixelIcon(img, info = {}) {
  const sharp = await getSharp();
  const src = await sharp(Buffer.from(img.base64, 'base64'), { failOn: 'none' }).rotate()
    .resize(400, 400, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' })
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = src.info, rgb = src.data;

  // 1) ნიღაბი: ჯერ უფასო flood fill; თუ არასანდოა, AI
  let m = floodMask(rgb, w, h);
  let how = "flood";
  const floodOk = m.uniform > 0.7 && m.fill > 0.08 && m.fill < 0.92;
  if ((!floodOk || info.worn) && aiEnabled()) {
    try {
      const jpeg = { mediaType: 'image/jpeg', base64: (await sharp(rgb, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 88 }).toBuffer()).toString('base64') };
      const a = await aiMask(jpeg, w, h, info);
      if (a) { m = a; how = 'ai'; }
    } catch (err) { console.error('garment mask failed:', err.message); }
  }
  if (how === 'flood' && !floodOk) { m = { mask: new Uint8Array(w * h).fill(1) }; how = 'full'; }

  // ნიღბის ჩარჩო
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m.mask[y * w + x]) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 <= x0 || y1 <= y0) throw new Error('empty garment');
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const s = GRID / Math.max(bw, bh);
  const gw = Math.max(4, Math.round(bw * s)), gh = Math.max(4, Math.round(bh * s));

  // 2) შემცირება: ფერი = ნივთის პიქსელების საშუალო თითო უჯრაში; უჯრა ნივთია, თუ ნახევარზე მეტი ნივთია
  const cellRgb = new Float64Array(gw * gh * 3), cellOn = new Uint8Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    const sx0 = x0 + Math.floor(gx * bw / gw), sx1 = x0 + Math.max(Math.floor((gx + 1) * bw / gw), Math.floor(gx * bw / gw) + 1);
    const sy0 = y0 + Math.floor(gy * bh / gh), sy1 = y0 + Math.max(Math.floor((gy + 1) * bh / gh), Math.floor(gy * bh / gh) + 1);
    let r = 0, g = 0, b = 0, on = 0, tot = 0;
    for (let y = sy0; y < sy1; y++) for (let x = sx0; x < sx1; x++) {
      tot++; const i = y * w + x;
      if (!m.mask[i]) continue;
      on++; r += rgb[i * 3]; g += rgb[i * 3 + 1]; b += rgb[i * 3 + 2];
    }
    const c = gy * gw + gx;
    if (on && on / tot >= 0.45) { cellOn[c] = 1; cellRgb[c * 3] = r / on; cellRgb[c * 3 + 1] = g / on; cellRgb[c * 3 + 2] = b / on; }
  }
  // ფერების შემცირება (მხოლოდ ნივთის უჯრებზე)
  const idx = []; for (let c = 0; c < gw * gh; c++) if (cellOn[c]) idx.push(c);
  if (idx.length < 12) throw new Error('garment too small');
  const px = new Float64Array(idx.length * 3);
  idx.forEach((c, i) => { px[i * 3] = cellRgb[c * 3]; px[i * 3 + 1] = cellRgb[c * 3 + 1]; px[i * 3 + 2] = cellRgb[c * 3 + 2]; });
  const { cents, lab } = kmeans(px, COLORS);
  // პიქსელ-არტის სიმკვეთრე: ფერებს შორის კონტრასტს ოდნავ ვზრდით (ლოგო და ნახატი უკეთ ჩანს)
  const mean = [0, 1, 2].map(c => px.reduce((a, v, i) => (i % 3 === c ? a + v : a), 0) / idx.length);
  cents.forEach((c, i) => { cents[i] = c.map((v, k) => Math.max(0, Math.min(255, Math.round(mean[k] + (v - mean[k]) * 1.3)))); });

  // 3) ტილო: კიდეები + საკიდის ადგილი ზემოთ
  const hanger = ['top', 'outer', 'dress'].includes(info.kind);
  const pad = 2, top = hanger ? 10 : pad;
  const W = Math.max(gw, hanger ? 16 : 0) + pad * 2, H = gh + top + pad;
  const out = Buffer.alloc(W * H * 4); // გამჭვირვალე
  const ox = Math.floor((W - gw) / 2);
  const put = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const o = (y * W + x) * 4; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255; };
  const filled = (x, y) => x >= 0 && y >= 0 && x < W && y < H && out[(y * W + x) * 4 + 3] === 255;
  if (hanger) drawHanger(put, Math.floor(W / 2), 1);
  idx.forEach((c, i) => put(ox + (c % gw), top + Math.floor(c / gw), cents[lab[i]]));
  // შავი კონტური გარედან (მხოლოდ ნივთის გარშემო, 4 მეზობელი)
  const garment = new Uint8Array(W * H);
  idx.forEach(c => { garment[(top + Math.floor(c / gw)) * W + ox + (c % gw)] = 1; });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (garment[y * W + x] || filled(x, y)) continue;
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < W && Y < H && garment[Y * W + X];
    });
    if (nb) put(x, y, OUTLINE);
  }
  const png = await sharp(out, { raw: { width: W, height: H, channels: 4 } })
    .resize(W * SCALE, H * SCALE, { kernel: 'nearest' }).png({ compressionLevel: 9, palette: true }).toBuffer();
  return { mediaType: 'image/png', base64: png.toString('base64'), how };
}
