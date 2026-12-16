// ნივთის პიქსელური ხატულა (pixel art) ნამდვილი ფოტოდან.
// 1) AI ამოწმებს ფოტოს: ნივთი მარტოა და მთლიანად ჩანს? მაშინ ფოტოდან ვჭრით (ფონი ნაპირებიდან „იღვრება“).
//    თუ ნივთი ადამიანს აცვია ან ბოლომდე არ ჩანს, AI ხატავს სრულ ნივთს (SVG, ai.js drawProduct) და იმას ვაქცევთ პიქსელებად.
// 2) ნივთს ვამცირებთ ~48 პიქსელამდე და ფერებს ვამცირებთ ~14-მდე (k-means), ამიტომ
//    ლოგო, ღილაკები, ზოლები და ნახატი რჩება (სხვა ფერად), მაგრამ სტილი პიქსელურია.
// 3) გარშემო შავი კონტური, ზედა ტანსაცმელს საკიდი, და ვადიდებთ მკვეთრად (nearest).
import { aiEnabled, garmentBox, drawProduct } from './ai.js';
import { templateFor, photoOnTemplate } from './template.js';
import { furFor, subtypeForKind } from './public/garments.js';
import { cleanLabels, gridBoxes } from './cleanup.js';
import { chosenFabric, shiftShade } from './colors.js';

export const ICON_VERSION = 4; // 3: წარწერები, 4: ნაგვის მოშორება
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

// ---------- ფერები ----------
export function kmeans(pixels, k) {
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
// ფოტოდან ნივთის ამოჭრა: { rgb, w, h, mask, x0, y0, bw, bh, how }
export async function cutout(img) {
  const sharp = await getSharp();
  const src = await sharp(Buffer.from(img.base64, 'base64'), { failOn: 'none' }).rotate()
    .resize(400, 400, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' })
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = src.info, rgb = src.data;

  // 1) ნიღაბი: ფონი ნაპირებიდან; თუ ფონი რთულია, მთელი კადრი
  let m = floodMask(rgb, w, h);
  let how = 'flood';
  if (!(m.uniform > 0.7 && m.fill > 0.08 && m.fill < 0.92)) { m = { mask: new Uint8Array(w * h).fill(1) }; how = 'full'; }
  return { rgb, w, h, mask: m.mask, how, ...maskBox(m.mask, w, h) };
}
export function maskBox(mask, w, h) {
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 <= x0 || y1 <= y0) throw new Error('empty garment');
  return { x0, y0, bw: x1 - x0 + 1, bh: y1 - y0 + 1 };
}

export async function pixelate(img, info = {}) {
  const sharp = await getSharp();
  const { rgb, w, mask, how, x0, y0, bw, bh } = await cutout(img);
  const m = { mask };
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
  // ნაგვის მოშორება (cleanup.js): ქსოვილი = ყველაზე დიდი ფერი და მისი ღია/მუქი ვარიანტები
  {
    const cnt = cents.map(() => 0); for (const l of lab) cnt[l]++;
    const fab = cnt.indexOf(Math.max(...cnt));
    const hsl = cents.map(c => { const [r, g, b] = c.map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
      if (mx === mn) return [0, 0, l]; const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, s, l]; });
    const hd = (a, b) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));
    const fam = (a, b) => { const p = hsl[a], q = hsl[b];
      if (p[1] < 0.15 && q[1] < 0.15) return Math.abs(p[2] - q[2]) < 0.25;
      return p[1] >= 0.15 && q[1] >= 0.15 && hd(p[0], q[0]) < 0.08 && Math.abs(p[2] - q[2]) < 0.35; };
    const shade = cents.map((_, i) => i === fab || fam(i, fab));
    const grid = new Int32Array(gw * gh).fill(-1); idx.forEach((c, i) => { grid[c] = lab[i]; });
    cleanLabels(grid, gw, gh, { isFabric: l => shade[l], fabric: fab, boxes: gridBoxes(info.graphics, gw, gh), similar: fam });
    idx.forEach((c, i) => { lab[i] = grid[c]; });
    // მომხმარებლის არჩეული ფერი (colors.js): ქსოვილის ყველა ტონი გადადის ამ ფერზე
    const want = chosenFabric(cents[fab], info.colors || []);
    if (want) { const f0 = cents[fab]; cents.forEach((c, i) => { if (shade[i]) cents[i] = shiftShade(c, f0, want); }); }
  }
  // წარწერის ადგილს ვასუფთავებთ (ბუნდოვანი ასოები): ზემოდან ბრაუზერი წერს მკაფიო ტექსტს, თუ AI-მ ზუსტად ამოიკითხა
  const texts = info.texts || [];
  const labOf = new Map(); idx.forEach((c, i) => labOf.set(c, i));
  for (const tx of texts) {
    const bx0 = Math.max(0, Math.floor(tx.x * gw) - 1), by0 = Math.max(0, Math.floor(tx.y * gh) - 1);
    const bx1 = Math.min(gw - 1, Math.ceil((tx.x + tx.w) * gw)), by1 = Math.min(gh - 1, Math.ceil((tx.y + tx.h) * gh));
    const ring = new Map();
    for (let y = by0 - 1; y <= by1 + 1; y++) for (let x = bx0 - 1; x <= bx1 + 1; x++) {
      if ((y >= by0 && y <= by1 && x >= bx0 && x <= bx1) || x < 0 || y < 0 || x >= gw || y >= gh) continue;
      const i = labOf.get(y * gw + x); if (i === undefined) continue;
      ring.set(lab[i], (ring.get(lab[i]) || 0) + 1);
    }
    if (!ring.size) continue;
    const bg = [...ring].sort((a, b) => b[1] - a[1])[0][0];
    for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) { const i = labOf.get(y * gw + x); if (i !== undefined) lab[i] = bg; }
  }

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
  // წარწერების ადგილი მთელი ხატულის მიმართ (ხატულას კიდეები და საკიდი აქვს)
  const iconTexts = texts.filter(t => t.text).map(t => ({ ...t, x: (ox + t.x * gw) / W, y: (top + t.y * gh) / H, w: t.w * gw / W, h: t.h * gh / H }));
  return { mediaType: 'image/png', base64: png.toString('base64'), how, texts: iconTexts };
}

// მთავარი: ფოტოდან პიქსელური ხატულა. info: { category, subtype, color } (ინგლისურად), item: ჩვენი ნივთი.
// აბრუნებს { mediaType, base64, how: 'photo' | 'redrawn' | 'full' }
export async function makeIcon(img, item, info) {
  const out = { sub: null };
  const r = await makeIconInner(img, item, info, out);
  return out.sub ? { ...r, subtype: out.sub } : r;
}
async function makeIconInner(img, item, info, out) {
  const sharp = await getSharp();
  const small = { mediaType: 'image/jpeg', base64: (await sharp(Buffer.from(img.base64, 'base64'), { failOn: 'none' }).rotate()
    .resize(768, 768, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 85 }).toBuffer()).toString('base64') };
  const kind = item.category;
  let clean = true, texts = [], graphics = [], aiFur;
  if (aiEnabled()) {
    try { const g = await garmentBox({ image: small, ...info }); clean = g.found && !g.worn && g.complete; texts = g.texts || []; graphics = g.graphics || []; aiFur = g.fur;
      // ქურთუკის სახეობა ფოტოდან: სახელით სხვა შაბლონზე მოხვდა (მაგ. „ზამთრის ქურთუკი“, ფოტოზე კი პარკაა)
      const sub = subtypeForKind(item, g.kind); if (sub) { item = { ...item, subtype: sub }; out.sub = sub; } }
    catch (err) { console.error('garment check failed:', err.message); }
  }
  // ტიპს თუ შაბლონი აქვს (მაგ. ჰუდი), ნივთს ვხატავთ შაბლონზე მისი ფერებით და ნახატით (template.js)
  const tpl = templateFor(item);
  const paint = (im, opt) => tpl ? photoOnTemplate(im, tpl, texts, { colors: item.colors || [], graphics, fur: furFor(item, aiFur) }).then(r => ({ ...r, tpl: true })) : pixelate(im, { ...opt, texts, graphics, colors: item.colors || [] });
  if (clean) {
    const r = await paint(small, { kind }).catch(() => null);
    if (r?.how === 'flood') return { ...r, how: 'photo' };
  }
  if (aiEnabled()) {
    try { // სრული ნივთი ადამიანის გარეშე: AI ხატავს, ჩვენ ვაქცევთ პიქსელებად
      const svg = await drawProduct({ image: small, item });
      const png = await sharp(Buffer.from(svg), { density: 144 }).resize(512, 512, { fit: 'contain', background: '#ffffff' })
        .flatten({ background: '#ffffff' }).png().toBuffer();
      return { ...(await paint({ mediaType: 'image/png', base64: png.toString('base64') }, { kind })), how: 'redrawn' };
    } catch (err) { console.error('product redraw failed:', item.name, err.message); }
  }
  return paint(small, { kind });
}
