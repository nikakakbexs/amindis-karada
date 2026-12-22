// პიქსელური კაცუნა და მასზე ტანსაცმლის ჩაცმა.
// კაცუნა (public/man/*.png, ხატავს tools/draw-man.py) დახატულია sweater.png-ის პიქსელის ზომაზე, ამიტომ
// შაბლონის ტანსაცმელი (ჰუდი, სვიტერი, შარვალი) ზუსტად ჯდება. სხვა ნივთები (მაისური, ქურთუკი, შორტი...)
// თავისი პიქსელური ხატულით ჯდება სხეულის შესაბამის ადგილას.
// ჩაცმისას ტანსაცმლის პიქსელები ზემოდან ცვივა და კაცუნაზე აეწყობა.
import { templateFor, paintGarment, drawTexts, tplIconVer, TEMPLATES, furFor, legsLong } from './garments.js';
import { shoeShape, shoeColors, drawShoes, drawShoesFromSide, colorOf } from './shoes.js';

const OX = 3, OY = 44, MW = 87, MH = 254; // sweater.png-ის (0,0) კაცუნას ტილოზე; ტილოს ზომა

// შაბლონის ტანსაცმლის ადგილი (sweater-ის პიქსელებში): x, y, ზომის მასშტაბი sx, sy
const TPL_FIT = {
  sweater: () => ({ x: 0, y: 0, sx: 1, sy: 1 }),
  turtleneck: () => ({ x: 0, y: -8, sx: 1, sy: 1 }), // სვიტერის ფორმა, ყელი 8 პიქსელით ზემოთ (კისერს ფარავს)
  zipneck: () => ({ x: 0, y: -8, sx: 1, sy: 1 }), // ელვიანი ყელიანი: იგივე ფორმა
  shirt: () => ({ x: 0, y: -6, sx: 1, sy: 1 }), // პერანგი: სვიტერის ფორმა, საყელო 6 პიქსელით ზემოთ
  tshirt: () => ({ x: 6, y: 0, sx: 1, sy: 1 }), // იგივე საყელო, მოკლე სახელოები (ტილო 12 პიქსელით ვიწროა)
  hoodie: () => ({ x: 0, y: 5 - 17 * 83 / 68, sx: 1, sy: 83 / 68 }), // მხრები 17 -> 5, ბოლო 85 -> 88
  // ქურთუკები: სვიტერის ფორმაზეა დახატული, 4 პიქსელით ფართო; y = -(საყელოს/კაპიუშონის სიმაღლე) (tools/draw-coats.py PY)
  parka: () => ({ x: -4, y: -21, sx: 1, sy: 1 }),
  hooded: () => ({ x: -4, y: -21, sx: 1, sy: 1 }),
  sherpa: () => ({ x: -4, y: -7, sx: 1, sy: 1 }),
  bomber: () => ({ x: -4, y: -6, sx: 1, sy: 1 }),
  zipup: () => ({ x: -4, y: -5, sx: 1, sy: 1 }),
  leather: () => ({ x: -4, y: -6, sx: 1, sy: 1 }),
  coat: () => ({ x: -4, y: -8, sx: 1, sy: 1 }),
  jacket: () => ({ x: -4, y: -10, sx: 1, sy: 1 }), // სვიტერის ფორმაზეა დახატული, 4 პიქსელით ფართო, საყელო 10-ით მაღლა
  pants: h => ({ x: 40 - 30.5 * 0.9, y: 62, sx: 0.9, sy: h > 100 ? 128 / h : 1 }), // გრძელი: წელიდან ტერფის თავამდე (ფეხსაცმელი ჩანს)
  shorts: () => ({ x: 12, y: 62, sx: 1, sy: 1 }), // წელიდან მუხლს ზემოთ
};
// შაბლონის გარეშე ნივთები: ყუთი, სადაც ხატულა ეტევა (პროპორციის დაცვით)
const BOX = {
  top: { x: -1, y: -1, w: 83, h: 90, al: 'top' },
  outer: { x: -3, y: -4, w: 87, h: 106, al: 'top' },
  dress: { x: 4, y: -1, w: 72, h: 152, al: 'top' },
  bottom: { x: 15, y: 62, w: 50, h: 130, al: 'top' }, // ფეხსაცმელს არ ფარავს
  shoes: { x: 13, y: 186, w: 54, h: 22, al: 'bottom' },
};
const ORDER = { shoes: 1, bottom: 2, dress: 3, top: 3, outer: 4 };
const HANGER = ['top', 'outer', 'dress']; // pixel.js ხატულას ზემოთ საკიდი აქვს (10 პიქსელი x 6)

const loadImg = src => new Promise((ok, fail) => {
  const im = new Image(); im.onload = () => ok(im); im.onerror = fail; im.src = src;
});
const toCanvas = (im, w = im.naturalWidth || im.width, h = im.naturalHeight || im.height) => {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  cv.getContext('2d').drawImage(im, 0, 0); return cv;
};
// გამჭვირვალე კიდეების მოჭრა (და საკიდის მოშორება)
function trim(cv, skipTop = 0) {
  const { width: w, height: h } = cv, d = cv.getContext('2d').getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = skipTop; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) return null;
  const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

// გახსნილი ქურთუკის ღიობში დახატული შიგნითა მხარე (alpha ~250, tools/draw-coats.py) სიაში ჩანს, კაცუნაზე კი
// ქრება, რომ ქვეშ ჩაცმული გამოჩნდეს (ზურგიდან backOf ისევ ავსებს)
function noLining(cv) {
  const ctx = cv.getContext('2d'), im = ctx.getImageData(0, 0, cv.width, cv.height), d = im.data;
  let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] >= 240 && d[i] <= 252) { d[i] = 0; n++; }
  if (n) ctx.putImageData(im, 0, 0);
  return cv;
}
// კაცუნას მხრები შაბლონის მხრებზე 2 პიქსელით მაღალია: ზედა ტანსაცმლის მხრები იმავე ზომით იწევს (საყელო და ტანი ადგილზე რჩება)
const ramp = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
function liftShoulders(cv, cell, { x, y, sx, sy }) {
  const { width: w, height: h } = cv, out = toCanvas(cv), ctx = out.getContext('2d'), src = cv.getContext('2d').getImageData(0, 0, w, h), im = ctx.createImageData(w, h);
  const s = new Uint32Array(src.data.buffer), d = new Uint32Array(im.data.buffer);
  for (let px = 0; px < w; px++) {
    const up = 2 * ramp(9, 18, Math.abs(x + (Math.floor(px / cell) + 0.5) * sx - 40));
    for (let py = 0; py < h; py++) {
      const n = Math.round(up * (1 - ramp(10, 34, y + (Math.floor(py / cell) + 0.5) * sy)) / sy) * cell;
      d[py * w + px] = s[Math.min(h - 1, py + n) * w + px];
    }
  }
  ctx.putImageData(im, 0, 0);
  return out;
}
// ნივთის პიქსელური სურათი + ადგილი კაცუნაზე. აბრუნებს { cv, cell, x, y, w, h } (x..h sweater-ის პიქსელებში) ან null
export async function garmentArt(it) {
  const a = await flatArt(it);
  if (!a || !HANGER.includes(a.cat)) return a;
  const f = { x: a.x, y: a.y, sx: a.w * a.cell / a.cv.width, sy: a.h * a.cell / a.cv.height }, same = a.back === a.cv;
  a.cv = liftShoulders(a.cv, a.cell, f); a.back = same ? a.cv : a.back && liftShoulders(a.back, a.cell, f);
  return a;
}
// ბეწვის ფერები ნახატიდან (alpha 254, pix/template.js): 3D კაპიუშონს კიდე და შიგნითა მხარე ამ ფერებით ეხატება. null: ბეწვი არ აქვს
function furColors(cv, cell) {
  const { data } = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height), px = new Uint32Array(data.buffer), out = [], c = cell >> 1;
  for (let y = c; y < cv.height; y += cell) for (let x = c; x < cv.width; x += cell) { const v = px[y * cv.width + x]; if (v >>> 24 === 254) out.push((v | 0xff000000) >>> 0); }
  return out.length > 20 ? out : null;
}
async function flatArt(it) {
  if (!ORDER[it.category]) return null;               // აქსესუარი სხეულზე არ ჩანს
  if (it.category === 'shoes') return shoeArt(it);
  const key = templateFor(it);
  let cv, cell, back; // back: იგივე ნივთი ზურგიდან (წარწერის და წინა დეტალების გარეშე), 3D ტრიალისთვის
  if (key && it.icon_url && it.icon_ver >= tplIconVer(it)) {
    const raw = noLining(toCanvas(await loadImg(it.icon_url)));
    cv = it.icon_texts?.length ? noLining(toCanvas(await loadImg(await drawTexts(it.icon_url, it.icon_texts)))) : raw; cell = 6;
    back = backOf(raw, cell, key);
  } else if (key) {
    cv = noLining(await paintGarment(key, COLOR[(it.colors || [])[0]] || '', { fur: furFor(it), long: legsLong(it) })); cell = 1;
    back = backOf(cv, cell, key);
  } else if (it.icon_url) {
    const skip = HANGER.includes(it.category) ? 60 : 0;
    const raw = toCanvas(await loadImg(it.icon_url));
    cv = it.icon_texts?.length ? trim(toCanvas(await loadImg(await drawTexts(it.icon_url, it.icon_texts))), skip) : trim(raw, skip); cell = 6;
    if (!cv) return null;
    back = it.icon_texts?.length ? trim(raw, skip) : cv;
    if (!back || back.width !== cv.width || back.height !== cv.height) back = cv;
  } else return null;
  const gw = cv.width / cell, gh = cv.height / cell;
  if (key) {
    const f = TPL_FIT[key](gh);
    return { cv, back, cell, x: f.x, y: f.y, w: gw * f.sx, h: gh * f.sy, cat: it.category, warmth: it.warmth || 3,
      open: !!TEMPLATES[key].open, hood: key === 'hoodie' || key === 'parka' || key === 'hooded', fur: furColors(cv, cell), quilt: key === 'jacket' || key === 'hooded' }; // ზურგიდან ელვა და კაპიუშონის ღიობი არ ჩანს (man3d.js)
  }
  const b = BOX[it.category], s = Math.min(b.w / gw, b.h / gh), w = gw * s, h = gh * s;
  return { cv, back, cell, x: b.x + (b.w - w) / 2, y: b.al === 'bottom' ? b.y + b.h - h : b.y, w, h, cat: it.category, warmth: it.warmth || 3 };
}
// ვერტიკალური ზოლების/უჯრების ბიჯი უჯრებში (0: ნივთი ერთფეროვანია ან ბიჯი ვერ მოიძებნა). ვზომავთ ტანის შუა ნაწილზე
function patternPeriod(d, W, H, cell) {
  const gw = Math.floor(W / cell), gh = Math.floor(H / cell), get = (x, y) => { const o = (Math.floor((y + 0.5) * cell) * W + Math.floor((x + 0.5) * cell)) * 4; return d[o + 3] < 128 || d[o] + d[o + 1] + d[o + 2] < 110 ? null : [d[o], d[o + 1], d[o + 2]]; };
  const diff = s => { let n = 0, bad = 0;
    for (let y = Math.floor(gh * 0.35); y < gh * 0.85; y++) for (let x = Math.floor(gw * 0.28) + s; x < gw * 0.72; x++) {
      const a = get(x, y), b = get(x - s, y); if (!a || !b) continue;
      n++; if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 85) bad++;
    }
    return n ? bad / n : 1; };
  const v = Array.from({ length: 17 }, (_, s) => (s < 3 ? 1 : diff(s)));
  if (Math.max(...v.slice(3)) < 0.2) return 0;
  const s = v.indexOf(Math.min(...v)); return v[s] < 0.15 ? s : 0;
}
// ნივთი ზურგიდან: შაბლონის წინა დეტალები (ლოგოს ადგილი, ჰუდის ზონრები/ჯიბე/კაპიუშონის ღიობი) ქსოვილით ივსება:
// თითო რიგში მარცხენა და მარჯვენა კიდის ფერებს შორის
function backOf(src, cell, key) {
  const tpl = TEMPLATES[key], rects = [...(tpl?.back || []), ...(tpl?.chest ? [[tpl.chest.x, tpl.chest.y, tpl.chest.w, tpl.chest.h, 'v']] : [])];
  const cv = toCanvas(src, src.width, src.height);
  if (!rects.length && !tpl?.open) return cv;
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, im = ctx.getImageData(0, 0, W, H), d = im.data;
  const at = (x, y) => (Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))) * 4;
  const dark = o => d[o + 3] < 128 || 0.3 * d[o] + 0.59 * d[o + 1] + 0.11 * d[o + 2] < 60;
  // ზოლიანი/უჯრედიანი ნივთი: წინა დეტალების ადგილას ნახატი თავისი ბიჯით გრძელდება (და არა ერთი ფერით)
  const period = rects.length ? patternPeriod(d, W, H, cell) : 0;
  for (const [rx, ry, rw, rh, mode] of rects) {
    if (period) {
      for (let gx = rx; gx < rx + rw; gx++) for (let gy = ry; gy < ry + rh; gy++) {
        let k = period; while (gx - k >= rx) k += period;
        const c = v => Math.floor((v + 0.5) * cell), S = at(c(gx - k), c(gy));
        if (d[S + 3] < 128) continue;
        const col = [d[S], d[S + 1], d[S + 2]];
        for (let y = gy * cell; y < (gy + 1) * cell; y++) for (let x = gx * cell; x < (gx + 1) * cell; x++) {
          const o = at(x, y); if (d[o + 3] >= 128) for (let i = 0; i < 3; i++) d[o + i] = col[i];
        }
      }
      continue;
    }
    if (mode === 'v') { // ზედა რიგის ქსოვილი ქვემოთ მეორდება (სვეტების ჩრდილი რჩება)
      const sy = Math.max(0, Math.floor((ry - 1.5) * cell));
      for (let x = Math.floor(rx * cell); x < Math.ceil((rx + rw) * cell) && x < W; x++) {
        const S = at(x, sy);
        if (d[S + 3] < 128) continue;
        for (let y = Math.floor(ry * cell); y < Math.ceil((ry + rh) * cell) && y < H; y++) {
          const o = at(x, y);
          if (d[o + 3] >= 128) for (let c = 0; c < 3; c++) d[o + c] = d[S + c];
        }
      }
      continue;
    }
    for (let gy = ry; gy < ry + rh; gy++) {
      const y = Math.floor((gy + 0.5) * cell);
      // უახლოესი ქსოვილის (არა მუქი, არა გამჭვირვალე) პიქსელი მარცხნივ და მარჯვნივ
      let l = Math.floor(rx * cell) - 1, r = Math.ceil((rx + rw) * cell);
      while (l > 0 && dark(at(l, y)) && l > (rx - 8) * cell) l--;
      while (r < W - 1 && dark(at(r, y)) && r < (rx + rw + 8) * cell) r++;
      if (dark(at(l, y)) && dark(at(r, y))) continue;
      if (dark(at(l, y))) l = r; else if (dark(at(r, y))) r = l;
      const L = at(l, y), R = at(r, y);
      if (l === r) { l = Math.floor(rx * cell) - 1; r = Math.ceil((rx + rw) * cell); }
      for (let x = l + 1; x < r; x++) for (let yy = Math.floor(gy * cell); yy < Math.floor((gy + 1) * cell); yy++) {
        const o = at(x, yy);
        if (d[o + 3] < 128) continue;
        const k = Math.round((x - l) / (r - l) * 3) / 3; // 4 ტონი, პიქსელ-არტივით
        for (let c = 0; c < 3; c++) d[o + c] = Math.round(d[L + c] * (1 - k) + d[R + c] * k);
      }
    }
  }
  // პერანგის საყელო ზურგიდან: ერთიანი გადმოკეცილი ზოლი (წინა წვერების და შიდა მხარის გარეშე), ქვემოთ მუქი კიდით
  if (tpl?.backCollar) {
    const { x: cx, y: cy, w: cw, h: ch } = tpl.backCollar, S = at(Math.floor((cx + cw / 2) * cell), Math.floor((cy + ch + 4.5) * cell));
    const col = [d[S], d[S + 1], d[S + 2]], solid = (gx, gy) => d[at(Math.floor((gx + 0.5) * cell), Math.floor((gy + 0.5) * cell)) + 3] >= 128;
    const paint = (gx, gy, c) => { for (let y = gy * cell; y < (gy + 1) * cell; y++) for (let x = gx * cell; x < (gx + 1) * cell; x++) { const o = at(x, y); for (let k = 0; k < 3; k++) d[o + k] = c[k]; d[o + 3] = 255; } };
    const todo = [];
    for (let gy = cy; gy < cy + ch; gy++) for (let gx = cx; gx < cx + cw; gx++) {
      if (!solid(gx, gy)) continue;
      const mid = cx + (cw - 1) / 2, u = Math.abs(gx - mid) / (cw / 2);
      const inC = u <= 0.7 + 0.3 * (gy - cy) / ch, low = gy === cy + ch - 1 - Math.round(u * 1.5); // ძირი კიდეებთან ოდნავ მაღლა
      const below = gy > cy + ch - 1 - Math.round(u * 1.5);
      const edge = gy === cy || !solid(gx - 1, gy) || !solid(gx + 1, gy) || !solid(gx, gy - 1);
      const k = 1.05 - 0.16 * u * u - (gy < cy + 3 ? 0 : 0.02) - (gy === cy + ch - 2 ? 0.05 : 0);
      let c = col;
      if (period) { // საყელოზეც იგივე ზოლი/უჯრა: ფერი ქვემოდან, ბიჯის ჯერადი დაშორებით
        let yy = gy; while (yy < cy + ch + 1) yy += period;
        const o = at(Math.floor((gx + 0.5) * cell), Math.floor((yy + 0.5) * cell)); if (d[o + 3] >= 128 && d[o] + d[o + 1] + d[o + 2] > 110) c = [d[o], d[o + 1], d[o + 2]];
      }
      todo.push([gx, gy, edge || (low && inC) ? [26, 22, 37] : c.map(v => Math.min(255, Math.round(v * (below ? 0.88 : k))))]);
    }
    todo.forEach(t => paint(...t));
  }
  // გამჭვირვალე ადგილი წინ (პალტოს V საყელოში): ზურგიდან ქსოვილია. თითო რიგში ცარიელი მონაკვეთი ივსება
  // მარცხენა და მარჯვენა ქსოვილის ფერებს შორის
  for (const [rx, ry, rw, rh] of tpl?.open || []) {
    for (let y = Math.floor(ry * cell); y < Math.ceil((ry + rh) * cell) && y < H; y++) {
      let x = Math.floor(rx * cell);
      const xe = Math.min(W - 1, Math.ceil((rx + rw) * cell));
      while (x <= xe) {
        if (d[at(x, y) + 3] >= 128) { x++; continue; }
        let e = x; while (e + 1 <= xe && d[at(e + 1, y) + 3] < 128) e++;
        // კიდე = გამჭვირვალე ან კონტურის ფერი (მუქი ქსოვილი, მაგ. შავი ბომბერი, კიდე არ არის)
        const edgeAt = o => d[o + 3] < 128 || Math.abs(d[o] - 26) + Math.abs(d[o + 1] - 22) + Math.abs(d[o + 2] - 37) < 24;
        const find = (from, step, lim) => {
          let any = -1;
          for (let k = from, n = 0; k >= 0 && k < W && n < lim; k += step, n++) {
            const o = at(k, y);
            if (d[o + 3] >= 128 && any < 0) any = k;
            if (!edgeAt(o)) return k;
          }
          return any;
        };
        let l = find(x - 1, -1, 6 * cell), r = find(e + 1, 1, 6 * cell);
        if (l >= 0 || r >= 0) {
          if (l < 0) l = r; else if (r < 0) r = l;
          const L = at(l, y), R = at(r, y);
          for (let xx = x; xx <= e; xx++) {
            const o = at(xx, y), k = r === l ? 0 : Math.round((xx - l) / (r - l) * 3) / 3;
            for (let c = 0; c < 3; c++) d[o + c] = Math.round(d[L + c] * (1 - k) + d[R + c] * k);
            d[o + 3] = 255;
          }
        }
        x = e + 1;
      }
    }
  }
  ctx.putImageData(im, 0, 0);
  return cv;
}
// ფეხსაცმელი: ორივე ფეხზე, წინიდან (shoes.js); ფერები ნივთის ხატულიდან. ტერფების ქვედა კიდე ტილოზე: y 251
// მარცხენა ტერფის ცენტრი x 27, მარჯვენასი 59 (ტილოს პიქსელებში)
async function shoeArt(it) {
  let colors = null, side = null; // side: ნივთის საკუთარი გვერდითი ხატულა, 3D-ში ფეხსაცმლის გვერდებზე ჩანს
  if (it.icon_url) {
    try { const cv = trim(toCanvas(await loadImg(it.icon_url))); if (cv) { colors = shoeColors(cv, 6); side = cv; } } catch { /* ფერი ნივთიდან */ }
  }
  if (!colors && templateFor(it)) { // ხატულა ჯერ არ არის: შაბლონი ნივთის ფერში (ხატულის ზომაზე, 6x)
    const cv = await paintGarment(templateFor(it), COLOR[(it.colors || [])[0]] || '');
    side = document.createElement('canvas'); side.width = cv.width * 6; side.height = cv.height * 6;
    const c = side.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(cv, 0, 0, side.width, side.height);
    colors = shoeColors(side, 6);
  }
  if (!colors) {
    const [a, b] = (it.colors || []).map(c => colorOf(COLOR[c] || ''));
    colors = { upper: a || [120, 120, 120], sole: [236, 232, 224], accent: b && it.colors[1] !== 'white' ? b : null };
  }
  const shape = shoeShape(it), cv = side ? drawShoesFromSide(shape, side, colors, 11) : drawShoes(shape, colors, 11);
  return { cv, side, cell: 1, x: 17 - OX, y: 252 - shape.length - OY, w: cv.width, h: cv.height, cat: it.category, warmth: it.warmth || 3 };
}
let COLOR = {};
export function setColors(map) { COLOR = map; }

export function manHtml() {
  return `<div class="pxman"><img class="pm-body" src="/man/body.png" alt="">
    <div class="pm-clothes"></div><img class="pm-head" src="/man/head.png" alt=""><img class="pm-blink" src="/man/blink.png" alt=""></div>`;
}

const pct = (v, of) => `${(v / of * 100).toFixed(4)}%`;
function place(img, a) {
  img.style.left = pct(a.x + OX, MW); img.style.top = pct(a.y + OY, MH);
  img.style.width = pct(a.w, MW); img.style.height = pct(a.h, MH);
}

let headMask = null;
async function getHeadMask() {
  if (headMask) return headMask;
  const cv = toCanvas(await loadImg('/man/head.png'));
  return (headMask = { w: cv.width, h: cv.height, d: cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data });
}

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// კაცუნას ჩაცმა. man: .pxman ელემენტი; stage: ელემენტი, რომლის თავზეც პიქსელები ცვივა (მაგ. სცენა)
// უკვე ჩაცმული ნივთები (id-ით) რჩება ადგილზე; მოხსნილი იშლება და ძირს ცვივა, ახალი ზემოდან ჩამოდის.
export async function dressMan(man, items, { stage = man.parentElement, animate = true } = {}) {
  try { return await dressMan2(man, items, { stage, animate }); } finally { man._3d?.refresh(); }
}
async function dressMan2(man, items, { stage, animate }) {
  const box = man.querySelector('.pm-clothes');
  const have = new Map([...box.children].filter(i => i.dataset.id).map(i => [i.dataset.id, i]));
  const keepIds = new Set(items.map(it => String(it.id ?? '')).filter(id => id && have.has(id)));
  const fresh = items.filter(it => !keepIds.has(String(it.id ?? '')));
  const arts = (await Promise.all(fresh.map(async it => {
    const a = await garmentArt(it).catch(() => null);
    return a && Object.assign(a, { id: String(it.id ?? '') });
  }))).filter(Boolean);
  const old = [...box.children].filter(i => !keepIds.has(i.dataset.id));
  if (man._3d && (arts.length || old.length)) await man._3d.turnTo(0); // ჩაცმა წინიდან ჩანს
  const imgs = arts.map(a => {
    const img = document.createElement('img');
    img.className = 'pm-cloth'; img.alt = ''; img.dataset.cell = a.cell; img.dataset.id = a.id;
    img.dataset.cat = a.cat; img.dataset.warmth = a.warmth; img.src = a.cv.toDataURL('image/png'); img._art = a;
    place(img, a); return img;
  });
  const order = () => [...box.children].sort((a, b) => ORDER[a.dataset.cat] - ORDER[b.dataset.cat] || a.dataset.warmth - b.dataset.warmth)
    .forEach(i => box.append(i));
  imgs.forEach(i => box.append(i));
  man.classList.toggle('dressed', box.children.length - old.length > 0);
  if (!animate || reduced() || !stage || (!imgs.length && !old.length)) {
    old.forEach(o => o.remove()); imgs.forEach(i => i.classList.add('on')); order();
    return box.children.length;
  }
  await Promise.all(imgs.map(i => i.decode?.().catch(() => {})));
  order();
  const sorted = arts.map((a, n) => [a, imgs[n]]).sort((x, y) => ORDER[x[0].cat] - ORDER[y[0].cat] || x[0].warmth - y[0].warmth);
  await pixelRain(man, stage, sorted.map(x => x[0]), sorted.map(x => x[1]), old);
  return box.children.length;
}

// ---------- პიქსელების წვიმა ----------
async function pixelRain(man, stage, arts, imgs, old) {
  const hm = await getHeadMask();
  const sr = stage.getBoundingClientRect(), mr = man.getBoundingClientRect();
  const dpr = Math.min(2, devicePixelRatio || 1);
  const fx = document.createElement('canvas');
  fx.className = 'pm-fx'; fx.width = Math.round(sr.width * dpr); fx.height = Math.round(sr.height * dpr);
  stage.append(fx);
  const ctx = fx.getContext('2d'); ctx.scale(dpr, dpr);
  const rnd = Math.random;
  const parts = []; // { c, x0, y0, x1, y1, s, d, T, layer, kind }
  const cellsOf = (cv, cell, rect, layer, kind) => {
    const gw = Math.round(cv.width / cell), gh = Math.round(cv.height / cell);
    const data = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    const sw = rect.width / gw, sh = rect.height / gh;
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
      const sx = Math.min(cv.width - 1, Math.floor((gx + 0.5) * cell)), sy = Math.min(cv.height - 1, Math.floor((gy + 0.5) * cell));
      const o = (sy * cv.width + sx) * 4;
      if (data[o + 3] < 128) continue;
      const x = rect.left - sr.left + gx * sw, y = rect.top - sr.top + gy * sh;
      if (kind === 'in') { // თავის ქვეშ მოხვედრილი პიქსელები არ ჩანს
        const mx = Math.floor((x + sw / 2 - (mr.left - sr.left)) / mr.width * hm.w), my = Math.floor((y + sh / 2 - (mr.top - sr.top)) / mr.height * hm.h);
        if (mx >= 0 && my >= 0 && mx < hm.w && my < hm.h && hm.d[(my * hm.w + mx) * 4 + 3] > 0) continue;
      }
      parts.push({ c: `rgb(${data[o]},${data[o + 1]},${data[o + 2]})`, x, y, s: Math.max(sw, sh) + 0.6, gy: gy / gh, layer, kind,
        r1: rnd(), r2: rnd(), r3: rnd() });
    }
  };
  // ძველი ტანსაცმელი იშლება და ძირს ცვივა
  const outGone = old.length ? 0.55 : 0;
  for (const o of old) {
    const cv = toCanvas(o, o.naturalWidth, o.naturalHeight);
    cellsOf(cv, +o.dataset.cell || 1, o.getBoundingClientRect(), -1, 'out');
    o.remove();
  }
  // ახალი: ფენა-ფენა, ქვედა რიგები ჯერ (ზემოდან ცვივა და ქვემოდან აეწყობა)
  const layerEnd = [];
  arts.forEach((a, n) => {
    const start = outGone + n * 0.6;
    const before = parts.length;
    cellsOf(a.cv, a.cell, imgs[n].getBoundingClientRect(), n, 'in');
    let end = start;
    for (let i = before; i < parts.length; i++) {
      const p = parts[i];
      p.d = start + (1 - p.gy) * 0.75 + p.r1 * 0.35;
      p.T = 0.45 + p.r2 * 0.25;
      p.x0 = p.x + (p.r3 - 0.5) * 60; p.y0 = -20 - p.r2 * sr.height * 0.35;
      end = Math.max(end, p.d + p.T);
    }
    layerEnd[n] = end;
  });
  parts.sort((a, b) => (a.c < b.c ? -1 : a.c > b.c ? 1 : 0));
  const total = Math.max(outGone, ...layerEnd, 0) + 0.05;
  const shown = new Set();
  await new Promise(done => {
    const t0 = performance.now();
    const frame = now => {
      const t = (now - t0) / 1000;
      ctx.clearRect(0, 0, sr.width, sr.height);
      let fill = '';
      for (const p of parts) {
        let x, y, a = 1;
        if (p.kind === 'out') {
          if (t > outGone) continue;
          const k = t / outGone;
          x = p.x + (p.r3 - 0.5) * 50 * k; y = p.y + (p.r1 * 40 + 160 * k) * k; a = 1 - k;
        } else {
          if (shown.has(p.layer) || t < p.d) continue;
          const k = Math.min(1, (t - p.d) / p.T);
          x = p.x0 + (p.x - p.x0) * (1 - (1 - k) ** 2); y = p.y0 + (p.y - p.y0) * k * k;
          a = Math.min(1, k * 4);
        }
        if (p.c !== fill) { fill = p.c; ctx.fillStyle = fill; }
        ctx.globalAlpha = a;
        ctx.fillRect(x, y, p.s, p.s);
      }
      ctx.globalAlpha = 1;
      layerEnd.forEach((e, n) => { if (t >= e && !shown.has(n)) { shown.add(n); imgs[n].classList.add('on'); } });
      if (t < total) requestAnimationFrame(frame);
      else { imgs.forEach(i => i.classList.add('on')); fx.remove(); done(); }
    };
    requestAnimationFrame(frame);
  });
}
