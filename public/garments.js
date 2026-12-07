// პიქსელური ტანსაცმლის შაბლონები: თითო ტიპს (ჰუდი, მაისური...) ერთი ნახატი აქვს,
// ნივთის ფერი და ლოგო მასზე ეწყობა. ჩრდილები და მუქი კონტური შაბლონიდან რჩება.
// სტილის წესები: public/clothes/STYLE.md

// სერვერის template.js-ის TEMPLATE_ICON_VER-ს უნდა ემთხვეოდეს: ამ ვერსიის ხატულა უკვე შაბლონზეა დახატული
export const TEMPLATE_ICON_VER = 8;

export const TEMPLATES = {
  // თბილი ქურთუკი / ბუმბულის კურტკა (მდგომი საყელო, ელვა, ჰორიზონტალური „ბალიშები“, ფუმფულა სახელოები,
  // ირიბი ჯიბეები, რეზინის მანჟეტები და ბოლო). მხოლოდ outer კატეგორიაში; ჯინსის, ტყავის, ბლეიზერის,
  // პალტოს, ქარსაცავის და ჟილეტისთვის არა (მათ თავისი ჩონჩხი სჭირდებათ). ნახატი: tools/draw-jacket.py
  jacket: {
    src: '/clothes/jacket.png',
    base: [219, 198, 171],
    cats: ['outer'],
    chest: { x: 51, y: 28, w: 11, h: 5 },               // პატარა ლოგო მარცხენა მკერდზე
    back: [[42, 1, 5, 102], [26, 70, 10, 13], [53, 70, 10, 13]], // ზურგიდან: ელვა და ჯიბეები არ ჩანს
    match: /jacket|coat|puffer|parka|\bdown\b|anorak|padded|quilted|ქურთუკ|კურტკ|პუხოვ|ბუმბულ|პარკა|ანორაკ/i,
    not: /blazer|suit|denim|jean|leather|trench|rain|wind|vest|gilet|sleeveless|cardigan|shirt|over.?coat|wool|hoodie|პიჯაკ|ბლეიზერ|ჯინს|ტყავ|ტრენჩ|ქარსაცავ|წვიმ|ჟილეტ|უსახელო|პალტო|კარდიგან|ჰუდ/i,
  },
  hoodie: {
    src: '/clothes/hoodie.png',
    base: [219, 198, 171],                 // შაბლონის მთავარი (ტანის) ფერი
    chest: { x: 30, y: 44, w: 21, h: 9 },  // ლოგოს ადგილი მკერდზე
    back: [[27, 3, 27, 15], [34, 17, 14, 28], [20, 52, 41, 21, 'v']], // ზურგიდან არ ჩანს: კაპიუშონის ღიობი, ზონრები, ჯიბე
    match: /hood|ჰუდ|კაპიუშონ/i,
  },
  // თბილი სვიტერი / ჯემპრი / გრძელსახელოიანი (მრგვალი საყელო, სწორი სახელოები). ჰუდი ზემოთაა, ამიტომ ჯერ ის მოწმდება.
  sweater: {
    src: '/clothes/sweater.png',
    base: [219, 198, 171],
    chest: { x: 28, y: 18, w: 25, h: 12 },
    match: /sweater|sweatshirt|jumper|pullover|crew.?neck|long.?sleeve|knit|roll.?neck|turtle.?neck|სვიტ[ე]?რ|სვიტშოტ|ჯემპრ|პულოვერ|ნაქსოვ|გრძელსახელო|ბადლონ/i,
  },
  // მოკლემკლავიანი მაისური (ფუტბოლკა). სვიტერის შემდეგ მოწმდება, ამიტომ „გრძელსახელოიანი“ იქ რჩება
  tshirt: {
    src: '/clothes/tshirt.png',
    base: [219, 198, 171],
    cats: ['top'],
    chest: { x: 22, y: 18, w: 25, h: 14 },
    match: /t.?shirt|tee\b|short.?sleeve|polo|მაისურ|ფუტბოლკ|პოლო/i,
    not: /long.?sleeve|გრძელსახელო/i,
  },
  // შარვალი / ჯინსი (ქამრის ადგილი, ღილი, ჯიბეები, ნაკერები). ნახატი მუხლს ქვემოთამდეა; გრძელი შარვლისთვის
  // სერვერი ფეხებს აგრძელებს (stretch: ეს რიგები მეორდება, სანამ სიმაღლე long-მდე მივა). შორტი და ქვედაბოლო არა.
  pants: {
    src: '/clothes/pants.png',
    base: [219, 198, 171],
    cats: ['bottom'],
    match: /jean|trouser|pant|chino|cargo|jogger|slack|denim|შარვალ|ჯინს|ჩინოს|კარგო|ჯოგერ/i,
    not: /short|skirt|შორტ|ქვედაბოლო|ბრიჯ/i,
    stretch: { from: 48, to: 77, long: 130, minRatio: 1.75 },
  },
};

// ნივთისთვის შესაფერისი შაბლონი (ან null)
export function templateFor(it) {
  const text = `${it.subtype || ''} ${it.name || ''}`;
  for (const [key, tpl] of Object.entries(TEMPLATES)) {
    if (tpl.cats && it.category && !tpl.cats.includes(it.category)) continue;
    if (tpl.match.test(text) && !(tpl.not && tpl.not.test(text))) return key;
  }
  return null;
}

const hexToRgb = hex => {
  let h = String(hex).replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  return Number.isFinite(n) ? [n >> 16 & 255, n >> 8 & 255, n & 255] : null;
};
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

const OUTLINE_L = 0.14; // ამაზე მუქი პიქსელები კონტურია და არ იცვლება
const images = {};
function loadImage(src) {
  return images[src] ||= new Promise((ok, fail) => {
    const img = new Image(); img.onload = () => ok(img); img.onerror = fail; img.src = src;
  });
}

// შაბლონის გადაღებვა: სიკაშკაშე (ჩრდილები) შაბლონიდან, ტონი და გაჯერება ნივთის ფერიდან.
// logo: არასავალდებულო სურათი (Image/canvas/URL), მკერდზე პატარა პიქსელურად დაჯდება.
export async function paintGarment(key, color, { logo } = {}) {
  const tpl = TEMPLATES[key]; if (!tpl) return null;
  const img = await loadImage(tpl.src);
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, cv.width, cv.height), px = data.data;
  const target = hexToRgb(color);
  if (target) {
    const [ht, st, ltRaw] = rgbToHsl(target);
    const lt = Math.min(0.9, Math.max(0.2, ltRaw));    // შავსა და თეთრზეც რომ ჩრდილი ჩანდეს
    const lb = rgbToHsl(tpl.base)[2];
    const kDark = Math.min(1, (lt - 0.05) / (lb - 0.16)); // შაბლონის ყველაზე მუქი ჩრდილი ~0.16
    const kLight = Math.min(1, (0.97 - lt) / 0.1);
    const memo = new Map();
    for (let i = 0; i < px.length; i += 4) {
      if (!px[i + 3]) continue;
      const k = px[i] << 16 | px[i + 1] << 8 | px[i + 2];
      let out = memo.get(k);
      if (!out) {
        const l = rgbToHsl([px[i], px[i + 1], px[i + 2]])[2];
        if (l < OUTLINE_L) out = [px[i], px[i + 1], px[i + 2]];
        else {
          const d = l - lb, nl = Math.min(0.98, Math.max(0.03, lt + d * (d < 0 ? kDark : kLight)));
          const chroma = st * (1 - Math.abs(2 * ltRaw - 1)), ns = Math.min(st, chroma / Math.max(0.02, 1 - Math.abs(2 * nl - 1)));
          out = hslToRgb([ht, ns * (nl < 0.25 ? 0.8 : 1), nl]);
        }
        memo.set(k, out);
      }
      px[i] = out[0]; px[i + 1] = out[1]; px[i + 2] = out[2];
    }
    ctx.putImageData(data, 0, 0);
  }
  if (logo && tpl.chest) {
    const src = typeof logo === 'string' ? await loadImage(logo) : logo;
    const { x, y, w, h } = tpl.chest, sw = src.width || w, sh = src.height || h;
    const s = Math.min(w / sw, h / sh), lw = Math.max(1, Math.round(sw * s)), lh = Math.max(1, Math.round(sh * s));
    const small = document.createElement('canvas'); small.width = lw; small.height = lh;
    const sc = small.getContext('2d'); sc.drawImage(src, 0, 0, lw, lh);
    const ld = sc.getImageData(0, 0, lw, lh);
    for (let i = 3; i < ld.data.length; i += 4) ld.data[i] = ld.data[i] > 110 ? 255 : 0; // მკვეთრი პიქსელები
    sc.putImageData(ld, 0, 0);
    ctx.drawImage(small, x + Math.round((w - lw) / 2), y + Math.round((h - lh) / 2));
  }
  return cv;
}

const cache = new Map();
export function garmentUrl(key, color) {
  const id = `${key}|${color}`;
  if (!cache.has(id)) cache.set(id, paintGarment(key, color).then(cv => cv.toDataURL('image/png')));
  return cache.get(id);
}

// ნივთის წარწერა (AI-მ ფოტოდან ზუსტად ამოიკითხა) იწერება ხატულაზე ჩვეულებრივი, მკაფიო შრიფტით.
// texts: [{ text, x, y, w, h, color }], ადგილი სურათის 0..1 ნაწილებში.
export async function drawTexts(src, texts) {
  const img = await loadImage(src);
  const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.drawImage(img, 0, 0);
  for (const t of texts) {
    const bw = t.w * cv.width, bh = t.h * cv.height, cx = (t.x + t.w / 2) * cv.width, cy = (t.y + t.h / 2) * cv.height;
    // ასოების ნამდვილი სიმაღლე ყუთს უნდა ავსებდეს (შრიფტის ზომა ასოზე დიდია)
    ctx.font = `800 100px system-ui, "Noto Sans Georgian", "Segoe UI", Arial, sans-serif`;
    const mm = ctx.measureText(t.text), glyphH = (mm.actualBoundingBoxAscent + mm.actualBoundingBoxDescent) || 72;
    let size = Math.max(8, bh * 100 / glyphH);
    const font = s => `800 ${s}px system-ui, "Noto Sans Georgian", "Segoe UI", Arial, sans-serif`;
    ctx.font = font(size);
    const tw = ctx.measureText(t.text).width;
    if (tw > bw * 1.05) { size = Math.max(7, size * bw * 1.05 / tw); ctx.font = font(size); }
    ctx.fillStyle = t.color || '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const m2 = ctx.measureText(t.text);
    ctx.fillText(t.text, cx, cy + (m2.actualBoundingBoxAscent - m2.actualBoundingBoxDescent) / 2);
  }
  return cv.toDataURL('image/png');
}

// გვერდზე ყველა <img data-tpl="hoodie" data-color="#hex"> თავისით იღებება, <img data-texts> კი წარწერას იღებს
function hydrate(root) {
  root.querySelectorAll?.('img[data-texts]:not([data-painted])').forEach(img => {
    img.dataset.painted = '1';
    let texts; try { texts = JSON.parse(img.dataset.texts); } catch { return; }
    drawTexts(img.getAttribute('src'), texts).then(url => { img.src = url; }).catch(() => {});
  });
  root.querySelectorAll?.('img[data-tpl]:not([data-painted])').forEach(img => {
    img.dataset.painted = '1';
    garmentUrl(img.dataset.tpl, img.dataset.color).then(url => { img.src = url; img.classList.add('ready'); }).catch(() => {});
  });
}
export function watchGarments(root = document.body) {
  hydrate(root);
  new MutationObserver(muts => muts.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && hydrate(n.matches?.('img[data-tpl], img[data-texts]') ? n.parentNode : n))))
    .observe(root, { childList: true, subtree: true });
}
