// პიქსელური კაცუნა და მასზე ტანსაცმლის ჩაცმა.
// კაცუნა (public/man/*.png, ხატავს tools/draw-man.py) დახატულია sweater.png-ის პიქსელის ზომაზე, ამიტომ
// შაბლონის ტანსაცმელი (ჰუდი, სვიტერი, შარვალი) ზუსტად ჯდება. სხვა ნივთები (მაისური, ქურთუკი, შორტი...)
// თავისი პიქსელური ხატულით ჯდება სხეულის შესაბამის ადგილას.
// ჩაცმისას ტანსაცმლის პიქსელები ზემოდან ცვივა და კაცუნაზე აეწყობა.
import { templateFor, paintGarment, drawTexts, TEMPLATE_ICON_VER } from './garments.js';
import { shoeShape, shoeColors, drawShoes, colorOf } from './shoes.js';

const OX = 3, OY = 44, MW = 87, MH = 254; // sweater.png-ის (0,0) კაცუნას ტილოზე; ტილოს ზომა

// შაბლონის ტანსაცმლის ადგილი (sweater-ის პიქსელებში): x, y, ზომის მასშტაბი sx, sy
const TPL_FIT = {
  sweater: () => ({ x: 0, y: 0, sx: 1, sy: 1 }),
  hoodie: () => ({ x: 0, y: 5 - 17 * 83 / 68, sx: 1, sy: 83 / 68 }), // მხრები 17 -> 5, ბოლო 85 -> 88
  pants: h => ({ x: 40 - 30.5 * 0.9, y: 62, sx: 0.9, sy: h > 100 ? 138 / h : 1 }), // გრძელი: წელიდან ტერფამდე
};
// შაბლონის გარეშე ნივთები: ყუთი, სადაც ხატულა ეტევა (პროპორციის დაცვით)
const BOX = {
  top: { x: -1, y: -1, w: 83, h: 90, al: 'top' },
  outer: { x: -3, y: -4, w: 87, h: 106, al: 'top' },
  dress: { x: 4, y: -1, w: 72, h: 152, al: 'top' },
  bottom: { x: 15, y: 62, w: 50, h: 142, al: 'top' },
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

// ნივთის პიქსელური სურათი + ადგილი კაცუნაზე. აბრუნებს { cv, cell, x, y, w, h } (x..h sweater-ის პიქსელებში) ან null
export async function garmentArt(it) {
  if (!ORDER[it.category]) return null;               // აქსესუარი სხეულზე არ ჩანს
  if (it.category === 'shoes') return shoeArt(it);
  const key = templateFor(it);
  let cv, cell;
  if (key && it.icon_url && it.icon_ver >= TEMPLATE_ICON_VER) {
    const src = it.icon_texts?.length ? await drawTexts(it.icon_url, it.icon_texts) : it.icon_url;
    cv = toCanvas(await loadImg(src)); cell = 6;
  } else if (key) {
    cv = await paintGarment(key, COLOR[(it.colors || [])[0]] || ''); cell = 1;
  } else if (it.icon_url) {
    const src = it.icon_texts?.length ? await drawTexts(it.icon_url, it.icon_texts) : it.icon_url;
    cv = trim(toCanvas(await loadImg(src)), HANGER.includes(it.category) ? 60 : 0); cell = 6;
    if (!cv) return null;
  } else return null;
  const gw = cv.width / cell, gh = cv.height / cell;
  if (key) {
    const f = TPL_FIT[key](gh);
    return { cv, cell, x: f.x, y: f.y, w: gw * f.sx, h: gh * f.sy, cat: it.category, warmth: it.warmth || 3 };
  }
  const b = BOX[it.category], s = Math.min(b.w / gw, b.h / gh), w = gw * s, h = gh * s;
  return { cv, cell, x: b.x + (b.w - w) / 2, y: b.al === 'bottom' ? b.y + b.h - h : b.y, w, h, cat: it.category, warmth: it.warmth || 3 };
}
// ფეხსაცმელი: ორივე ფეხზე, წინიდან (shoes.js); ფერები ნივთის ხატულიდან. ტერფების ქვედა კიდე ტილოზე: y 251
// მარცხენა ტერფის ცენტრი x 27, მარჯვენასი 59 (ტილოს პიქსელებში)
async function shoeArt(it) {
  let colors = null;
  if (it.icon_url) {
    try { const cv = trim(toCanvas(await loadImg(it.icon_url))); if (cv) colors = shoeColors(cv, 6); } catch { /* ფერი ნივთიდან */ }
  }
  if (!colors) {
    const [a, b] = (it.colors || []).map(c => colorOf(COLOR[c] || ''));
    colors = { upper: a || [120, 120, 120], sole: [236, 232, 224], accent: b && it.colors[1] !== 'white' ? b : null };
  }
  const shape = shoeShape(it), cv = drawShoes(shape, colors, 11);
  return { cv, cell: 1, x: 17 - OX, y: 252 - shape.length - OY, w: cv.width, h: cv.height, cat: it.category, warmth: it.warmth || 3 };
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
  const box = man.querySelector('.pm-clothes');
  const have = new Map([...box.children].filter(i => i.dataset.id).map(i => [i.dataset.id, i]));
  const keepIds = new Set(items.map(it => String(it.id ?? '')).filter(id => id && have.has(id)));
  const fresh = items.filter(it => !keepIds.has(String(it.id ?? '')));
  const arts = (await Promise.all(fresh.map(async it => {
    const a = await garmentArt(it).catch(() => null);
    return a && Object.assign(a, { id: String(it.id ?? '') });
  }))).filter(Boolean);
  const old = [...box.children].filter(i => !keepIds.has(i.dataset.id));
  const imgs = arts.map(a => {
    const img = document.createElement('img');
    img.className = 'pm-cloth'; img.alt = ''; img.dataset.cell = a.cell; img.dataset.id = a.id;
    img.dataset.cat = a.cat; img.dataset.warmth = a.warmth; img.src = a.cv.toDataURL('image/png');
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
