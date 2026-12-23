// ნივთის გადახატვა ტიპის პიქსელურ შაბლონზე (public/clothes/<ტიპი>.png, წესები: public/clothes/STYLE.md).
// შაბლონი მხოლოდ „ჩონჩხია“: ფორმა, კონტური, ნაკეცები და ჩრდილები. ფერებს, წარწერებს, ნახატს და
// ზოლებს ვიღებთ ნივთის საკუთარი ფოტოდან და ვსვამთ შაბლონის შესაბამის ადგილას.
import { TEMPLATES, stretchRows } from '../garments.js';
import { cutout, maskBox, kmeans, innerMask } from './pixel.js';
import { cleanLabels, gridBoxes } from './cleanup.js';
import { chosenFabric } from './colors.js';
import { decodeRgb, decodeRgba, encodePng } from './codec.js';
import { inGarment } from './logos.js';

const SCALE = 6;
const COLORS = 16;
const OUTLINE_L = 0.14;
const SHADE = 0.6; // შაბლონის ჩრდილების სიძლიერე ქსოვილზე (რბილი, რომ ნივთის ფერი არ გაუმუქდეს)

const tplCache = {};
async function loadTemplate(key, long = false) {
  const id = key + (long ? `:${long}` : '');
  if (tplCache[id]) return tplCache[id];
  const { data, w, h: h0 } = await decodeRgba(TEMPLATES[key].src);
  if (!long || !TEMPLATES[key].stretch) return (tplCache[id] = { data, w, h: h0 });
  const rows = stretchRows(key, h0, long); // სხვა სიგრძე
  const out = new Uint8Array(w * rows.length * 4);
  rows.forEach((sy, y) => out.set(data.subarray(sy * w * 4, (sy + 1) * w * 4), y * w * 4));
  return (tplCache[id] = { data: out, w, h: rows.length });
}

function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hslToRgb([h, s, l]) {
  if (!s) return [l, l, l].map(v => Math.round(v * 255));
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(v => Math.round(v * 255));
}
const hueDist = (a, b) => { const d = Math.abs(a - b); return Math.min(d, 1 - d); };

// ბრტყელი ნახატის მთავარი ფერი: ყველაზე ხშირი; კონტური (#1b1b1b) მხოლოდ მაშინ, თუ ნივთი მართლა ასეთი შავია
function mainFill(rgb, mask) {
  const cnt = new Map(); let n = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) {
    const k = (rgb[i * 3] << 16) | (rgb[i * 3 + 1] << 8) | rgb[i * 3 + 2]; cnt.set(k, (cnt.get(k) || 0) + 1); n++;
  }
  const top = [...cnt].sort((a, b) => b[1] - a[1]).slice(0, 2);
  if (!top.length) return null;
  const best = top[0][0] === 0x1b1b1b && top[0][1] < n * 0.35 && top[1] ? top[1] : top[0];
  return best[1] < n * 0.1 ? null : [best[0] >> 16, (best[0] >> 8) & 255, best[0] & 255];
}

// AI-ს ნახატი: შავი კონტური (#1b1b1b) და მისი ბუნდოვანი კიდე ნივთის ფერი არ არის (ადრე ნაცრისფერ ლაქებად გადმოდიოდა).
// null: ნივთი თვითონაა შავი, კონტურს ვერ გამოვარჩევთ
function noStrokes({ rgb, mask, w }) {
  const ink = i => rgb[i * 3] < 62 && rgb[i * 3 + 1] < 62 && rgb[i * 3 + 2] < 62 && Math.max(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]) - Math.min(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]) < 16;
  const out = new Uint8Array(mask.length); let all = 0, n = 0, dark = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) {
    all++; if (ink(i)) { dark++; continue; }
    if ([1, -1, w, -w].some(d => !mask[i + d] || ink(i + d))) continue;
    out[i] = 1; n++;
  }
  return dark > all * 0.4 || n < all * 0.25 ? null : out;
}
// ფოტოს/ნახატის პატარა კვადრატის ყველაზე ხშირი ფერი (ნახატი სუფთა ფერებისგან შედგება: საშუალო მათ ურევდა)
function modeRgb(list) {
  const n = new Map(); for (const c of list) { const k = c.map(v => v >> 3).join(); const b = n.get(k) || { n: 0, c }; b.n++; n.set(k, b); }
  let best = null; for (const b of n.values()) if (!best || b.n > best.n) best = b;
  return best.c;
}

const chromaOf = ([, s, l]) => s * (1 - Math.abs(2 * l - 1));

// src: { rgb (3 არხი), w, h, mask, x0, y0, bw, bh } — ამოჭრილი ნივთი. აბრუნებს PNG-ს (data: URL).
// fur: ნივთს ბეწვი აქვს (შაბლონის ბეწვის პიქსელები, alpha 254, ფერს ცალკე იღებს ფოტოს იმავე ადგილიდან);
// false: ბეწვის ადგილი ჩვეულებრივი ქსოვილია
export async function paintOnTemplate(src, key, texts = [], { colors = [], graphics = [], fur = false, look = null, fromIcon = false, long = false, photo } = {}) {
  const meta = TEMPLATES[key];
  const { rgb, w, mask, x0, y0, bw, bh } = src;
  const tpl = await loadTemplate(key, long);
  const { w: tw, h: th, data: td } = tpl;
  const strokes = photo === false ? noStrokes(src) : null;
  const lb = rgbToHsl(meta.base)[2];

  // ფერს ვიღებთ მხოლოდ ნივთის შიგნიდან: კიდეზე ფოტოს პიქსელები ფონთან არეულია (თეთრი ლაქები კიდეებზე და სახელოებზე).
  // ძველი ხატულიდან გადახატვისას (fromIcon) კიდე სუფთაა. კიდის უჯრებს ქვემოთ უახლოესი შევსებული უჯრა ავსებს.
  const inner = fromIcon ? mask : strokes || innerMask(mask, w, src.h || Math.round(mask.length / w));
  // 1) შაბლონის თითო პიქსელს ვუსაბამებთ ფოტოს შესაბამის ნაწილს (ნივთის ჩარჩო -> შაბლონის ჩარჩო)
  const cell = new Float64Array(tw * th * 3), has = new Uint8Array(tw * th);
  for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
    const t = ty * tw + tx;
    if (!td[t * 4 + 3]) continue;
    const sy0 = y0 + Math.floor(ty * bh / th), sy1 = Math.max(sy0 + 1, y0 + Math.floor((ty + 1) * bh / th));
    const sx0 = x0 + Math.floor(tx * bw / tw), sx1 = Math.max(sx0 + 1, x0 + Math.floor((tx + 1) * bw / tw));
    let r = 0, g = 0, b = 0, n = 0; const list = [];
    for (let y = sy0; y < sy1; y++) for (let x = sx0; x < sx1; x++) {
      const i = y * w + x; if (!inner[i]) continue;
      if (strokes) { list.push([rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]]); continue; }
      r += rgb[i * 3]; g += rgb[i * 3 + 1]; b += rgb[i * 3 + 2]; n++;
    }
    if (list.length) { has[t] = 1; cell.set(modeRgb(list), t * 3); }
    if (n) { has[t] = 1; cell[t * 3] = r / n; cell[t * 3 + 1] = g / n; cell[t * 3 + 2] = b / n; }
  }
  // შაბლონის ფორმა ზოგან ფოტოს ფორმაზე ფართოა: ცარიელ პიქსელებს ვავსებთ უახლოესი შევსებულით (იმავე რიგში, მერე სვეტში)
  for (let pass = 0; pass < 2; pass++) {
    const copy = has.slice();
    for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
      const t = ty * tw + tx;
      if (!td[t * 4 + 3] || copy[t]) continue;
      for (let d = 1; d < Math.max(tw, th); d++) {
        const cand = pass === 0 ? [[tx - d, ty], [tx + d, ty]] : [[tx, ty - d], [tx, ty + d]];
        const hit = cand.find(([x, y]) => x >= 0 && y >= 0 && x < tw && y < th && copy[y * tw + x]);
        if (hit) {
          // კიდის გარეთ ნახატი სარკისებურად გრძელდება (d პიქსელით შიგნიდან): ზოლი და უჯრა ლაქად არ იწელება
          const mx = hit[0] + Math.sign(hit[0] - tx) * (d - 1), my = hit[1] + Math.sign(hit[1] - ty) * (d - 1);
          const ok = mx >= 0 && my >= 0 && mx < tw && my < th && copy[my * tw + mx];
          const s2 = ok ? my * tw + mx : hit[1] * tw + hit[0]; has[t] = 1; for (let c = 0; c < 3; c++) cell[t * 3 + c] = cell[s2 * 3 + c]; break; }
      }
    }
  }
  const seen = look || {}; // ნივთის ნამდვილი ფერები ფოტოდან (photoLook): ქსოვილი, ბეწვი, სარჩული
  const isFur = t => fur && td[t * 4 + 3] === 254;
  const isLining = t => td[t * 4 + 3] === 250; // გახსნილი ქურთუკის შიგნითა მხარე: ქსოვილის ფერი, ჩრდილში
  const idx = []; for (let t = 0; t < tw * th; t++) if (has[t] && !isFur(t) && !isLining(t)) idx.push(t);
  if (idx.length < 50) throw new Error('garment too small');
  // ბეწვის ფერი: ფოტოს ფერების მედიანა ბეწვის ადგილებში; შაბლონის ბეწვის ტექსტურა (სიკაშკაშე) ზემოდან
  let furHsl = null, furTplL = 0;
  if (fur) {
    const ft = []; for (let t = 0; t < tw * th; t++) if (has[t] && isFur(t)) ft.push(t);
    if (ft.length) {
      const med = k => seen.fur ? seen.fur[k] : ft.map(t => cell[t * 3 + k]).sort((a, b) => a - b)[ft.length >> 1];
      furHsl = rgbToHsl([med(0), med(1), med(2)]);
      // ძველ ნახატში ღია ბეწვი ხშირად ნაცრისფერია (ფოტოს ჩრდილი): ბუნებრივ კრემისფერს ვუბრუნებთ
      if (fromIcon && !seen.fur && furHsl[2] > 0.72 && furHsl[1] < 0.25) furHsl = [0.11, 0.5, Math.max(0.88, furHsl[2])];
      furTplL = ft.map(t => rgbToHsl([td[t * 4], td[t * 4 + 1], td[t * 4 + 2]])[2]).sort((a, b) => a - b)[ft.length >> 1];
    }
  }

  // 2) ფერების შემცირება. მთავარი ქსოვილის ფერი = ყველაზე დიდი ჯგუფი; მისი ღია/მუქი ვარიანტები
  //    (ფოტოს ჩრდილები) ერთ ფერად ვაქცევთ, ჩრდილს შაბლონი ხატავს. სხვა ფერები (წარწერა, ნახატი, ზოლები) რჩება.
  const px = new Float64Array(idx.length * 3);
  idx.forEach((t, i) => { px[i * 3] = cell[t * 3]; px[i * 3 + 1] = cell[t * 3 + 1]; px[i * 3 + 2] = cell[t * 3 + 2]; });
  const { cents, lab } = kmeans(px, COLORS);
  const count = cents.map(() => 0); for (const l of lab) count[l]++;
  // ქსოვილის ნამდვილი ფერი: ფოტოს ფერი იმ ადგილებში, სადაც შაბლონი ბაზისურ ტონშია (ბრტყელი, განათებული ტანი)
  const flat = [];
  idx.forEach((t, i) => { if (Math.abs(rgbToHsl([td[t * 4], td[t * 4 + 1], td[t * 4 + 2]])[2] - lb) < 0.05) flat.push(i); });
  const pick = flat.length > 30 ? flat : idx.map((_, i) => i);
  // AI-ს ნახატი (photo: false) სუფთა ფერებითაა შევსებული: ვიღებთ ყველაზე დიდ ფერს. მედიანა ნახატის შავ ხაზებსაც
  // ურევდა და ნივთი ხანდახან ფოტოზე ნაცრისფერი და მუქი გამოდიოდა
  const fabricRgb = seen.fabric || (photo === false && mainFill(rgb, inner))
    || [0, 1, 2].map(k => pick.map(i => px[i * 3 + k]).sort((x, y) => x - y)[pick.length >> 1]);
  const fh = rgbToHsl(fabricRgb);
  // მომხმარებელმა სხვა ფერი აირჩია (colors.js): ქსოვილი იხატება არჩეული ფერით, ფოტოს ფერი მხოლოდ ამოცნობისთვისაა
  // თუ ფოტოს ფერი არჩეულის მკრთალი ვარიანტია (ღია ხაკი და „ზეთისხილისფერი“), ფოტოს ფერი რჩება: სხვა ფერი არ აურჩევია
  const pick1 = chosenFabric(fabricRgb, colors), ph = pick1 && rgbToHsl(pick1);
  const paler = ph && seen.fabric && ph[1] > 0.15 && fh[1] > 0.07 && hueDist(ph[0], fh[0]) < 0.09 && Math.abs(ph[2] - fh[2]) < 0.3;
  const want = paler ? null : pick1, oh = want ? rgbToHsl(want) : fh;
  // ქსოვილის ღია/მუქი ვარიანტები (ფოტოს ჩრდილები) ერთ ფერად ვაქცევთ, ჩრდილს შაბლონი ხატავს
  // ფოტოს ჩრდილი ხშირად მუქი და ნაცრისფერი/ყავისფერია (ყვითელი ჩრდილში -> მუქი ზეთისხილისფერი), ის ქსოვილია და არა ახალი ფერი
  const oneColor = colors.length === 1 && colors[0] !== 'multicolor';
  const dist = c => Math.hypot(c[0] - fabricRgb[0], c[1] - fabricRgb[1], c[2] - fabricRgb[2]);
  const darkShade = !colors.some(c => /black|navy|charcoal|dark|multicolor/.test(c));
  const isFabric = cents.map((c, i) => {
    if (seen.plain) return true; // ქურთუკის ქსოვილი ერთი ფერისაა: სხვა ყველაფერი (სარჩული, ეტიკეტი, ფონი) ნახატზე არ გადადის
    const h = rgbToHsl(c);
    // AI-ს ნახატზე შემთხვევითი ლაქა არ არის: ყვავილი, ზოლი და ბლოკი ნამდვილია, ქსოვილის ჩრდილი კი იგივე ტონის მუქი/ღია ვარიანტია
    if (strokes) return dist(c) < 16 || (chromaOf(fh) < 0.08 ? chromaOf(h) < 0.08 && Math.abs(h[2] - fh[2]) < 0.16 : hueDist(h[0], fh[0]) < 0.04 && chromaOf(h) > 0.12 && Math.abs(h[2] - fh[2]) < 0.24);
    // ერთფეროვანი ნივთი: ყველაფერი ქსოვილია, გარდა პატარა და აშკარად სხვა ფერის ლაქისა (ლოგო, წარწერა, ნახატი)
    // ან ღია ზოლისა მუქ ქსოვილზე. დიდ მუქ ადგილებს ჩრდილად ვთვლით (ფოტოს ჩრდილი ნახატზე არ გადმოდის)
    if (oneColor) {
      // იგივე ფერი ჩრდილში. თეთრ/ნაცრისფერ ქსოვილს ტონი არ აქვს: ჩრდილი მხოლოდ ღია ნაცრისფერია, ფერადი ან მუქი ლაქა ლოგოა
      const shade = fh[1] < 0.15
        ? h[1] < 0.2 && h[2] < fh[2] && h[2] > fh[2] - 0.35
        : h[2] < fh[2] && h[2] > 0.12 && (hueDist(h[0], fh[0]) < 0.1 || h[1] < 0.35);
      return shade || !(dist(c) > 90 && count[i] < idx.length * 0.06);
    }
    // თეთრი/ნაცრისფერი ქსოვილის ჩრდილი ფერადი არ არის: ლურჯი ზოლი ან უჯრა თეთრ პერანგზე ნამდვილი ფერია (თუნდაც ტონი ემთხვეოდეს)
    const chr = c2 => c2[1] * (1 - Math.abs(2 * c2[2] - 1));
    if (chr(fh) < 0.1 && chr(h) > 0.22) return false;
    // დიდი მუქი უფერო ლაქა (ფოტოს ჩრდილი, გახსნილი ქურთუკის შიგნით ჩანს მოდელის შავი ტანსაცმელი):
    // თუ ნივთის ფერებში შავი/მუქი არ არის, ეს ქსოვილია ჩრდილში და არა ახალი შავი ფერი
    if (darkShade && h[2] < fh[2] - 0.12 && h[2] < 0.3 && h[1] * (1 - Math.abs(2 * h[2] - 1)) < 0.12 && count[i] > idx.length * 0.015) return true;
    // ფოტოს განათების ლაქა: ფერით ძალიან ახლოსაა ქსოვილთან (მუქ ქსოვილზე ტონი არამდგრადია, ამიტომ RGB მანძილით)
    if (dist(c) < 48 && Math.abs(h[2] - fh[2]) < 0.2) return true;
    const grey = h[1] < 0.15 && fh[1] < 0.15;
    if (grey) return Math.abs(h[2] - fh[2]) < 0.25;
    const sameHue = hueDist(h[0], fh[0]) < 0.08;
    const shadow = h[2] < fh[2] && (sameHue || h[1] < 0.3) && count[i] > idx.length * 0.02; // იგივე ფერი, ოღონდ ჩრდილში
    return shadow || (sameHue && Math.abs(h[1] - fh[1]) < 0.25 && Math.abs(h[2] - fh[2]) < 0.3);
  });
  // ნარევი ფერები (მაგ. ვარდისფერი თეთრ წარწერასა და წითელ ქსოვილს შორის) ვაკუთვნებთ უახლოეს „სუფთა“ ფერს
  const owner = cents.map((_, i) => i);
  cents.forEach((c, i) => {
    if (strokes || isFabric[i] || count[i] > idx.length * 0.03) return; // დიდი ფერი (მაგ. გრადიენტის ზოლი) ნამდვილია, არ ვეხებით
    let best = null;
    cents.forEach((p, j) => {
      if (j === i || isFabric[j]) return;
      const dv = [0, 1, 2].map(k => p[k] - fabricRgb[k]), len = dv.reduce((a, v) => a + v * v, 0);
      if (len < 2500) return;
      const a = [0, 1, 2].reduce((acc, k) => acc + (c[k] - fabricRgb[k]) * dv[k], 0) / len;
      if (a < 0.15 || a > 0.85) return;
      const res = Math.hypot(...[0, 1, 2].map(k => c[k] - (fabricRgb[k] + a * dv[k])));
      if (res < 22 && (!best || res < best.res)) best = { res, j, a };
    });
    if (best) { if (best.a < 0.35) isFabric[i] = true; else owner[i] = best.j; }
  });
  const hsl = cents.map((c, i) => isFabric[i] ? { c: oh, fabric: true } : { c: rgbToHsl(cents[owner[i]]), fabric: false });

  hsl.push({ c: oh, fabric: true }); const FABRIC = hsl.length - 1;
  // ბადე: ქსოვილის ყველა ვარიანტი ერთი ნომერია; შაბლონის კონტური ნივთს არ ეკუთვნის (-1)
  const grid = new Int32Array(tw * th).fill(-1);
  idx.forEach((t, i) => {
    const tl = rgbToHsl([td[t * 4], td[t * 4 + 1], td[t * 4 + 2]])[2];
    if (tl >= OUTLINE_L) grid[t] = isFabric[lab[i]] ? FABRIC : lab[i];
  });
  // ნაგვის მოშორება: ეტიკეტები, ფონის ნარჩენები, ცალკეული წერტილები (cleanup.js)
  const fam = (a, b) => { const p = hsl[a].c, q = hsl[b].c;
    if (p[1] < 0.15 && q[1] < 0.15) return Math.abs(p[2] - q[2]) < 0.2;
    return p[1] >= 0.15 && q[1] >= 0.15 && hueDist(p[0], q[0]) < 0.08 && Math.abs(p[2] - q[2]) < 0.35; };
  // ფოტოს ფონის ნარჩენი (თეთრი/ღია ნაცრისფერი ლაქა ნივთის კიდეზე, მაგ. მხრებთან და ბოლოში): ფერად ნივთს, რომლის
  // ფერებშიც თეთრი არ არის, კიდესთან მიმდგარი ღია უფერო ლაქა ქსოვილია. ლოგო და წარწერა კიდეზე იშვიათად ზის
  // ღია ფერებიან ნივთს (მაგ. ბეჟი ბეწვი) მხოლოდ თითქმის თეთრი ლაქა ვაქცევთ ქსოვილად
  const lightNamed = colors.some(c => /white|cream|beige|ivory|grey|gray|silver/.test(c));
  // უფერო (ნაცრისფერი, მკრთალი ზეთისხილისფერი) ქსოვილზეც: მხოლოდ თითქმის თეთრი და თუ ქსოვილი თვითონ ღია არ არის
  const strict = lightNamed || fh[1] < 0.15;
  if (!strokes && (fh[1] >= 0.15 || fh[2] < 0.65) && !colors.some(c => /white|ivory|silver/.test(c))) {
    const pale = l => { const c = hsl[l].c, ch = c[1] * (1 - Math.abs(2 * c[2] - 1));
      return !hsl[l].fabric && (strict ? c[2] > Math.max(0.8, fh[2] + 0.3) && ch < 0.08 : c[2] > 0.5 && ch < 0.2); };
    const solid = t => td[t * 4 + 3] > 0;
    const edge = t => { const x = t % tw, y = (t / tw) | 0;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= tw || Y >= th || !solid(Y * tw + X)) return true; }
      return false; };
    const seen = new Uint8Array(tw * th);
    for (let t0 = 0; t0 < tw * th; t0++) {
      if (seen[t0] || grid[t0] < 0 || !pale(grid[t0])) continue;
      const comp = [t0], st = [t0]; seen[t0] = 1; let touches = false;
      while (st.length) {
        const t = st.pop(); if (edge(t)) touches = true;
        const x = t % tw, y = (t / tw) | 0;
        for (const [X, Y] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
          const n = Y * tw + X;
          if (X < 0 || Y < 0 || X >= tw || Y >= th || seen[n] || grid[n] < 0 || !pale(grid[n])) continue;
          seen[n] = 1; comp.push(n); st.push(n);
        }
      }
      // ძველი ხატულიდან გადახატვისას (fromIcon) დიდი თეთრი ლაქა შიგნითაც ძველი ხატვის ნარჩენია
      if (touches || (fromIcon && comp.length > idx.length * 0.004)) for (const t of comp) grid[t] = FABRIC;
    }
  }
  cleanLabels(grid, tw, th, { isFabric: l => l === FABRIC, fabric: FABRIC, boxes: gridBoxes(strokes ? [{ x: 0, y: 0, w: 1, h: 1 }] : graphics, tw, th), similar: fam });
  const byT = new Map(); for (let t = 0; t < tw * th; t++) if (grid[t] >= 0) byT.set(t, grid[t]);
  // წარწერის ადგილს ვასუფთავებთ (ფოტოდან ბუნდოვანი ასოები), ზემოდან ბრაუზერი წერს მკაფიო ტექსტს
  for (const tx of texts) {
    const bx0 = Math.max(0, Math.floor(tx.x * tw) - 1), by0 = Math.max(0, Math.floor(tx.y * th) - 1);
    const bx1 = Math.min(tw - 1, Math.ceil((tx.x + tx.w) * tw)), by1 = Math.min(th - 1, Math.ceil((tx.y + tx.h) * th));
    const ring = new Map();
    for (let y = by0 - 1; y <= by1 + 1; y++) for (let x = bx0 - 1; x <= bx1 + 1; x++) {
      if (y >= by0 && y <= by1 && x >= bx0 && x <= bx1) continue;
      const t = y * tw + x; if (x < 0 || y < 0 || x >= tw || y >= th || !byT.has(t)) continue;
      ring.set(byT.get(t), (ring.get(byT.get(t)) || 0) + 1);
    }
    if (!ring.size) continue;
    const bg = [...ring].sort((a, b) => b[1] - a[1])[0][0];
    for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) if (byT.has(y * tw + x)) byT.set(y * tw + x, bg);
  }

  // 3) შაბლონის ჩრდილების დადება: შაბლონის პიქსელის სიკაშკაშის სხვაობა ბაზისურ ფერთან -> იგივე სხვაობა ნივთის ფერზე
  const out = new Uint8Array(tw * th * 4);
  for (let t = 0; t < tw * th; t++) {
    if (!td[t * 4 + 3]) continue;
    const tc = [td[t * 4], td[t * 4 + 1], td[t * 4 + 2]], tl = rgbToHsl(tc)[2];
    let o;
    if (isLining(t)) {
      const [h, sat, l] = seen.lining ? rgbToHsl(seen.lining) : oh, nl = Math.min(0.9, Math.max(0.05, Math.min(0.9, Math.max(seen.lining ? 0.12 : 0.2, l + (seen.lining ? 0.12 : 0))) + (tl - lb) * 0.8));
      o = hslToRgb([h, sat * 0.85, nl]);
      out[t * 4] = o[0]; out[t * 4 + 1] = o[1]; out[t * 4 + 2] = o[2]; out[t * 4 + 3] = 250;
      continue;
    } else if (isFur(t) && furHsl && tl >= OUTLINE_L) {
      const [h, sat, l] = furHsl, nl = Math.min(0.97, Math.max(0.04, l + (tl - furTplL) * (l < 0.25 ? 0.6 : 1)));
      o = hslToRgb([h, Math.min(sat, 0.7), nl]);
    } else if (tl < OUTLINE_L || !byT.has(t)) o = tc; // კონტური უცვლელი
    else {
      const { c: [h, s, l], fabric: isFab } = hsl[byT.get(t)];
      const lt = isFab ? Math.min(0.9, Math.max(0.2, l)) : l;
      const kDark = Math.max(0.15, Math.min(1, (lt - 0.05) / (lb - 0.16))), kLight = Math.max(0, Math.min(1, (0.97 - lt) / 0.1));
      const d = tl - lb, k = isFab ? SHADE : 0.5; // წარწერაზე ჩრდილი რბილად, რომ კარგად იკითხებოდეს
      const nl = Math.min(0.98, Math.max(0.03, lt + d * k * (d < 0 ? kDark : kLight)));
      // ქრომა (ფერის „სიძლიერე“) იგივე რჩება: თეთრი ქსოვილი ჩრდილში ნაცრისფერი ხდება და არა იისფერი
      const chroma = s * (1 - Math.abs(2 * l - 1)), ns = Math.min(s, chroma / Math.max(0.02, 1 - Math.abs(2 * nl - 1)));
      o = hslToRgb([h, ns * (nl < 0.25 ? 0.8 : 1), nl]);
    }
    out[t * 4] = o[0]; out[t * 4 + 1] = o[1]; out[t * 4 + 2] = o[2]; out[t * 4 + 3] = isFur(t) && tl >= OUTLINE_L ? 254 : 255; // 254: კაცუნა ბეწვს ცნობს (man3d.js)
  }
  return { png: encodePng(out, tw, th, SCALE), texts: texts.filter(t => t.text || t.logo) };
}

// AI-ს დასახელებული ფერები (ai.js garmentBox look: #rrggbb): ტონი AI-სა და ფოტოს შორისაა (ფოტოს განათება ფერს ცვლის, მაგ.
// ხაკი ნაცრისფრად გამოდის, AI კი ზედმეტად ასწორებს), სიკაშკაშე ფოტოდან: ნივთის ჩარჩოში იმ ფერთან ახლოს მყოფი პიქსელების მედიანა.
// img: ნივთის საკუთარი ფოტო; box: [ymin, xmin, ymax, xmax] 0..1000
export async function photoLook(img, box, look) {
  if (!look) return null;
  const { rgb, w, h } = await decodeRgb(img, 400), [y0, x0, y1, x1] = (box || [0, 0, 1000, 1000]).map((v, i) => Math.round(v / 1000 * (i % 2 ? w : h)));
  const area = (x1 - x0) * (y1 - y0);
  const real = (hex, near = 36) => { // near: ქსოვილს ნაკეცებში ბევრი ჩრდილი აქვს, ამიტომ მისთვის განიერია
    if (!hex) return undefined;
    const ai = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); let c = ai;
    for (let k = 0; k < 5; k++) { // ნაბიჯ-ნაბიჯ იქით, სადაც ამ ფერის პიქსელები ყველაზე მეტია
      const hit = [];
      for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) {
        const i = (y * w + x) * 3; if (Math.hypot(rgb[i] - c[0], rgb[i + 1] - c[1], rgb[i + 2] - c[2]) < near) hit.push(i);
      }
      if (hit.length < area * 0.004) break;
      c = [0, 1, 2].map(q => hit.map(i => rgb[i + q]).sort((a, b) => a - b)[hit.length >> 1]);
    }
    const as = rgbToHsl(ai)[1], [, cs, l] = rgbToHsl(c), [hh] = rgbToHsl(ai.map((v, q) => v * 0.35 + c[q] * 0.65)), s = as < 0.06 ? as : Math.max(as, cs);
    return Math.abs(l - rgbToHsl(ai)[2]) > 0.2 ? ai : hslToRgb([hh, s, l]);
  };
  let fur = real(look.fur);
  const pale = look.fur && rgbToHsl([1, 3, 5].map(i => parseInt(look.fur.slice(i, i + 2), 16)))[2] > 0.8; // „ნაცრისფერი“, მაგრამ ასე ღია: კრემისფერია ჩრდილში
  if (fur && (['cream', 'white'].includes(look.furName) || pale)) { // ღია ბეწვი ჩრდილში ნაცრისფრად იღებება: თავის ფერს ვუბრუნებთ
    const l = Math.min(0.93, Math.max(0.86, rgbToHsl(fur)[2]));
    fur = hslToRgb(look.furName !== 'white' ? [0.11, 0.5, l] : [0.11, 0.12, Math.max(0.91, l)]);
  }
  return { plain: !!look.plain && !!look.fabric, fabric: real(look.fabric, 64), fur, lining: real(look.lining) };
}

// ფოტოდან (ან AI-ს მიერ დახატული სრული ნივთიდან)
// opts.photo: img არის ნივთის საკუთარი ფოტო (და არა AI-ს ნახატი): ლოგოები ფოტოს ნიღბით ზუსტდება
export async function photoOnTemplate(img, key, texts = [], opts = {}) {
  const src = await cutout(img, { holes: opts.photo !== false }); // AI-ს ნახატზე თეთრი ზოლიც ნივთია და არა ფონი
  return { ...(await paintOnTemplate(src, key, opts.photo ? inGarment(texts, src) : texts, opts)), how: src.how };
}

// ძველი პიქსელური ხატულიდან (როცა ინტერნეტის ფოტო აღარ ინახება): ვაშორებთ საკიდს და შავ კონტურს
export async function iconOnTemplate(iconSrc, key, hanger, opts = {}) {
  const { data, w, h } = await decodeRgba(iconSrc);
  const rgb = new Uint8Array(w * h * 3), mask = new Uint8Array(w * h);
  const skipTop = hanger ? 10 * 6 : 0; // საკიდი ზედა 10 პიქსელშია (pixel.js, SCALE 6)
  for (let i = 0; i < w * h; i++) {
    rgb[i * 3] = data[i * 4]; rgb[i * 3 + 1] = data[i * 4 + 1]; rgb[i * 3 + 2] = data[i * 4 + 2];
    // კონტური: pixel.js-ის (27,27,27) ან შაბლონის (26,22,37); გახსნილი ქურთუკის სარჩული (alpha 250) ქსოვილი არ არის
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2], a = data[i * 4 + 3];
    const outline = (r === 27 && g === 27 && b === 27) || (r === 26 && g === 22 && b === 37);
    mask[i] = a > 0 && a !== 250 && !outline && Math.floor(i / w) >= skipTop ? 1 : 0;
  }
  // ლოგო და წარწერა ცალკე ინახება (icon_texts): ახალ ფორმაზეც იმავე ადგილას გადადის
  const box = maskBox(mask, w, h), { x0, y0, bw, bh } = box;
  const texts = (opts.texts || []).map(t => ({ ...t, x: (t.x * w - x0) / bw, y: (t.y * h - y0) / bh, w: t.w * w / bw, h: t.h * h / bh })).filter(t => t.x > -0.05 && t.y > -0.05 && t.x + t.w < 1.05 && t.y + t.h < 1.05);
    return paintOnTemplate({ rgb, w, h, mask, ...box }, key, texts, { ...opts, fromIcon: true });
}

// უკვე შაბლონზე დახატული ხატულის დაგრძელება (AI-ს და ფოტოს გარეშე): იგივე რიგების გამეორება, რაც შაბლონს აქვს.
// აბრუნებს { png, texts } ან null, თუ ხატულა ამ შაბლონის მოკლე ვარიანტი არ არის
export async function relength(iconSrc, key, texts = []) {
  const { data, w, h } = await decodeRgba(iconSrc), t = await loadTemplate(key);
  if (w !== t.w * SCALE || h !== t.h * SCALE) return null;
  const rows = stretchRows(key, t.h), out = new Uint8Array(t.w * rows.length * 4);
  rows.forEach((sy, y) => { for (let x = 0; x < t.w; x++) { const o = ((sy * SCALE + 3) * w + x * SCALE + 3) * 4; out.set(data.subarray(o, o + 4), (y * t.w + x) * 4); } });
  // წარწერის/ლოგოს ადგილი: შუა წერტილი თავის რიგს მიჰყვება, ზომა პიქსელებში იგივეა
  const moved = texts.map(x => { const mid = (x.y + x.h / 2) * t.h, ny = Math.max(0, rows.indexOf(Math.min(t.h - 1, Math.floor(mid)))) + mid % 1, hh = x.h * t.h / rows.length;
    return { ...x, h: hh, y: Math.max(0, ny / rows.length - hh / 2) }; });
  return { png: encodePng(out, t.w, rows.length, SCALE), texts: moved };
}
