// ლოგოები და ემბლემები: ნივთის ფოტოდან ვჭრით ნამდვილ ლოგოს (პიქსელებად არ ვაქცევთ) და ქსოვილის ფონს ვაქრობთ.
// ხატულაზე ბრაუზერი მას ზუსტად იმ ადგილას სვამს, სადაც ფოტოზეა (garments.js drawTexts, entry.logo).
import { loadImage } from './codec.js';

const MAX = 220;          // შენახული ლოგოს უდიდესი მხარე (პიქსელები)
const NEAR = 26, FAR = 62; // ქსოვილის ფერიდან დაშორება: NEAR-მდე გამჭვირვალე, FAR-იდან სრულად ჩანს

// მთელ ნივთზე გაშლილი ნახატი (ზოლები, უჯრები, დიდი პრინტი): პიქსელებად რჩება და ლაქების წმენდა მას არ ეხება
export const isPattern = g => g.w > 0.6 || g.h > 0.45 || g.w * g.h > 0.18;

const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x))
  * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

// src: ნივთის ორიგინალი ფოტო. box: ნივთის ჩარჩო ფოტოზე [ymin, xmin, ymax, xmax] 0..1000 (AI).
// graphics: ლოგოების ადგილი ნივთის ჩარჩოს მიმართ (0..1). texts: AI-მ ამოკითხული წარწერები (ისინი შრიფტით იწერება).
// აბრუნებს [{ logo: data:URL, x, y, w, h }] იმავე 0..1 სისტემაში, რაც texts-ს აქვს.
export async function cutLogos(src, box, graphics = [], texts = []) {
  if (!Array.isArray(box) || box.length !== 4 || !graphics.length) return [];
  const img = await loadImage(src);
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
  const bx = box[1] / 1000 * W, by = box[0] / 1000 * H, bw = (box[3] - box[1]) / 1000 * W, bh = (box[2] - box[0]) / 1000 * H;
  if (bw < 20 || bh < 20) return [];
  const out = [];
  for (const g of graphics) {
    // მთელ ნივთზე გაშლილი ნახატი (ზოლები, უჯრები, ყვავილები) პიქსელურად რჩება; აქ მხოლოდ ლოგო/ემბლემაა
    if (isPattern(g)) continue;
    // ძირითადად წარწერაა, რომელიც AI-მ ზუსტად ამოიკითხა: ის მკაფიო შრიფტით იწერება
    if (texts.some(t => t.text && overlap(t, g) > 0.6 * g.w * g.h)) continue;
    const px = bx + g.x * bw, py = by + g.y * bh, pw = g.w * bw, ph = g.h * bh;
    if (pw < 10 || ph < 10) continue;
    const m = Math.max(4, Math.round(Math.max(pw, ph) * 0.15)); // გარშემო ზოლი: იქ ქსოვილის ფერს ვზომავთ
    const sx = Math.max(0, Math.floor(px - m)), sy = Math.max(0, Math.floor(py - m));
    const ex = Math.min(W, Math.ceil(px + pw + m)), ey = Math.min(H, Math.ceil(py + ph + m));
    const s = Math.min(2, MAX / Math.max(pw, ph));
    const cw = Math.max(1, Math.round((ex - sx) * s)), ch = Math.max(1, Math.round((ey - sy) * s));
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, ex - sx, ey - sy, 0, 0, cw, ch);
    const im = ctx.getImageData(0, 0, cw, ch), d = im.data;
    // ლოგოს ჩარჩო ამ ტილოზე
    const ix0 = Math.max(0, Math.round((px - sx) * s)), iy0 = Math.max(0, Math.round((py - sy) * s));
    const ix1 = Math.min(cw, Math.round((px + pw - sx) * s)), iy1 = Math.min(ch, Math.round((py + ph - sy) * s));
    if (ix1 - ix0 < 6 || iy1 - iy0 < 6) continue;
    // ქსოვილის ფერი = ჩარჩოს გარშემო ზოლის მედიანა
    const ring = [[], [], []];
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      if (x >= ix0 && x < ix1 && y >= iy0 && y < iy1) continue;
      const i = (y * cw + x) * 4; ring[0].push(d[i]); ring[1].push(d[i + 1]); ring[2].push(d[i + 2]);
    }
    if (ring[0].length < 20) continue;
    const fab = ring.map(a => a.sort((p, q) => p - q)[a.length >> 1]);
    // ქსოვილის მსგავსი პიქსელები ქრება, ლოგოს ფერები რჩება (კიდეებზე რბილად)
    const lw = ix1 - ix0, lh = iy1 - iy0;
    const lc = document.createElement('canvas'); lc.width = lw; lc.height = lh;
    const lctx = lc.getContext('2d'), li = lctx.createImageData(lw, lh), ld = li.data;
    let cover = 0, x0 = lw, y0 = lh, x1 = -1, y1 = -1;
    for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
      const i = ((y + iy0) * cw + x + ix0) * 4, o = (y * lw + x) * 4;
      const dist = Math.hypot(d[i] - fab[0], d[i + 1] - fab[1], d[i + 2] - fab[2]);
      const a = Math.max(0, Math.min(1, (dist - NEAR) / (FAR - NEAR)));
      ld[o] = d[i]; ld[o + 1] = d[i + 1]; ld[o + 2] = d[i + 2]; ld[o + 3] = Math.round(a * 255);
      cover += a;
      if (a > 0.5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    // თითქმის ცარიელი (AI-მ ნაკეცი ან ჩრდილი ჩათვალა ლოგოდ)
    if (cover / (lw * lh) < 0.04 || x1 - x0 < 3 || y1 - y0 < 3) continue;
    lctx.putImageData(li, 0, 0);
    // გამჭვირვალე კიდეებს ვჭრით, ადგილი ზუსტად ლოგოს ნამდვილ საზღვრებზე რჩება
    const pad = 1, tx0 = Math.max(0, x0 - pad), ty0 = Math.max(0, y0 - pad);
    const tw = Math.min(lw, x1 + pad + 1) - tx0, th = Math.min(lh, y1 + pad + 1) - ty0;
    const fc = document.createElement('canvas'); fc.width = tw; fc.height = th;
    fc.getContext('2d').drawImage(lc, tx0, ty0, tw, th, 0, 0, tw, th);
    const x = g.x + tx0 / lw * g.w, y = g.y + ty0 / lh * g.h, w = tw / lw * g.w, h = th / lh * g.h;
    out.push({
      logo: fc.toDataURL('image/png'), x, y, w, h,
      // ადგილი მთელი ფოტოს მიმართ (0..1): ნახატზე ნივთის ნამდვილი საზღვრებით ზუსტდება (inGarment)
      abs: { x: (bx + x * bw) / W, y: (by + y * bh) / H, w: w * bw / W, h: h * bh / H },
    });
    if (out.length >= 4) break;
  }
  return out;
}

// ლოგოს ადგილი ამოჭრილი ნივთის ჩარჩოს მიმართ (AI-ს ჩარჩო ზოგჯერ ოდნავ აცდენილია, ფოტოს ნიღაბი ზუსტია).
// src: cutout()-ის შედეგი ({ w, h, x0, y0, bw, bh, how }) იმავე ფოტოდან.
export function inGarment(texts, src) {
  if (src?.how !== 'flood') return texts;
  return texts.map(t => (t.abs ? { ...t, x: (t.abs.x * src.w - src.x0) / src.bw, y: (t.abs.y * src.h - src.y0) / src.bh,
    w: t.abs.w * src.w / src.bw, h: t.abs.h * src.h / src.bh } : t));
}
