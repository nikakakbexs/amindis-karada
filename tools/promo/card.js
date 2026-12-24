// წარწერები, ამინდის ბარათი და ბოლო კადრი (ლოგო). წარწერა გლუვი შრიფტითაა, ხატულები პიქსელებით.
export const PAL = { ink: '#1a1625', bg: '#2f4858', cream: '#fffaf0', sun: '#ffd24a', warm: '#f2b84b' };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
// ზამბარა: 0-დან 1-მდე, პატარა გადახტომით. t კადრებში
export const spring = (t, len = 9, over = 1.7) => { if (t <= 0) return 0; if (t >= len) return 1; const k = t / len - 1; return 1 + (over + 1) * k * k * k + over * k * k; };

export async function loadFonts() {
  for (const w of [700, 900]) for (const [s, r] of [['georgian', 'U+10A0-10FF, U+1C90-1CBF, U+2D00-2D2F'], ['latin', 'U+0000-00FF, U+2000-206F, U+2212']]) document.fonts.add(await new FontFace('Gardari', `url(/fonts/${s}-${w}.woff2)`, { weight: String(w), unicodeRange: r }).load());
  await Promise.all([document.fonts.load('900 40px Gardari', 'გარდარი −7°'), document.fonts.load('700 40px Gardari', 'გარდარი −7°')]);
}

// წარწერა: სიტყვა-სიტყვით ამოხტება. words: [[სიტყვა, დაწყების კადრი, ფერი?], ...] ან '\n'; t: კადრი; out: გაქრობის კადრი
let soft = null;
export function caption(g, words, { x = 540, y, size = 112, t, out = 1e9, shake = 0, lead = 1.18, weight = 900, flat = false, max = 950 }) {
  if (t >= out) return;
  const gone = clamp((t - out + 5) / 5, 0, 1); // ბოლო 5 კადრში ქრება: ჯერ მთლიანად იხატება ცალკე ტილოზე, თორემ კონტურები ერთმანეთში გამოჩნდებოდა
  if (gone > 0) { if (!soft) { soft = document.createElement('canvas'); soft.width = 1080; soft.height = 1920; } const s = soft.getContext('2d'); s.clearRect(0, 0, 1080, 1920); caption(s, words, { x, y, size, t, shake, lead, weight, flat, max }); g.save(); g.globalAlpha = 1 - gone * gone; g.drawImage(soft, 0, 0); g.restore(); return; }
  g.save(); g.font = `${weight} ${size}px Gardari`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  const lines = [[]]; for (const w of words) if (w === '\n') lines.push([]); else lines.at(-1).push(w);
  const wide = Math.max(...lines.map(ln => ln.reduce((a, w) => a + g.measureText(w[0]).width, 0) + size * 0.34 * (ln.length - 1))) + (flat ? 0 : size * 0.27); if (wide > max) { size *= max / wide; g.font = `${weight} ${size}px Gardari`; } // უსაფრთხო ზოლში რომ ჩაეტიოს
  const gap = size * 0.34;
  lines.forEach((ln, li) => {
    const ws = ln.map(w => g.measureText(w[0]).width), W = ws.reduce((a, b) => a + b, 0) + gap * (ln.length - 1); let cx = x - W / 2;
    ln.forEach(([w, at = 0, color = '#fff'], i) => {
      const k = Math.min(spring(t - at, 8, 2.2), 1 + 1.8 * gap / ws[i]), ox = cx + ws[i] / 2, oy = y + li * size * lead - size * 0.32; cx += ws[i] + gap; if (k <= 0) return;
      g.save(); g.translate(ox + (shake ? Math.round(Math.sin(t * 2.6 + i * 2) * shake) : 0), oy + (shake ? Math.round(Math.cos(t * 3.4 + i) * shake * 0.6) : 0) + (1 - k) * size * 0.25);
      g.rotate((1 - k) * (i & 1 ? 0.09 : -0.09)); g.scale(0.55 + 0.45 * k, 0.55 + 0.45 * k);
      const px = -ws[i] / 2, py = size * 0.32;
      if (!flat) { g.lineWidth = size * 0.27; g.strokeStyle = PAL.ink; g.strokeText(w, px, py + size * 0.055); g.strokeText(w, px, py); } g.fillStyle = color; g.fillText(w, px, py); g.restore();
    });
  });
  g.restore();
}

// ---------- ამინდის ბარათი ----------
const K = { '.': null, w: '#ffffff', b: '#9fd0f2', d: '#4f93cf', n: '#2b5c94', y: '#ffd24a', o: '#f39c2d', g: '#c9d4dd', G: '#93a4b3', p: '#f6a6c1', P: '#e06f98', c: '#5fa35a', m: '#fff0b8', M: '#e8cf86', r: '#d9632f', R: '#a8431f', k: '#1a1625' };
const ICONS = {
  snow: ['.......dd.......', '....d..dd..d....', '.....d.dd.d.....', '..d...dddd...d..', '..dd...dd...dd..', '.ddd...dd...ddd.', '....dd.dd.dd....', 'ddddddddddddddd.', 'ddddddddddddddd.', '....dd.dd.dd....', '.ddd...dd...ddd.', '..dd...dd...dd..', '..d...dddd...d..', '.....d.dd.d.....', '....d..dd..d....', '.......dd.......'],
  rain: ['.....gggg.......', '....gwwwwgg.....', '...gwwwwwwwgg...', '..gwwwwwwwwwwg..', '.ggwwwwwwwwwwgg.', 'gwwwwwwwwwwwwwwg', 'gggwwwwwwwwwwggg', '.GGGGGGGGGGGGGG.', '................', '..d...d...d...d.', '.dd..dd..dd..dd.', '.d...d...d...d..', '................', '...d...d...d....', '..dd..dd..dd....', '..d...d...d.....'],
  wind: ['...........rr...', '..........rRr...', '.dddd....rRrr...', 'd....d..rRrr....', '.....d..rRr.....', '..ddd..R........', '................', 'dddddddddddd....', '............d...', '............d...', '..........dd....', '................', '.ddddddddd......', '..........d.....', '..........d.....', '........dd......'],
  sun: ['.......oo.......', '..o....oo....o..', '...o........o...', '......yyyy......', '....yyyyyyyy....', '....yymmyyyy....', '...yymmyyyyyy...', 'oo.yymyyyyyyy.oo', 'oo.yyyyyyyyyy.oo', '...yyyyyyyyyy...', '....yyyyyyyo....', '....yyyyyoo.....', '......oooo......', '...o........o...', '..o....oo....o..', '.......oo.......'],
  bloom: ['......pppp......', '.....pppppp.....', '.....ppPPpp.....', '..pp..pPPp..pp..', '.pppp.pPPp.pppp.', '.ppppppyyppppppp', '.pppPPyyyyPPppp.', '..ppPPyooyPPpp..', '...ppPyyyyPpp...', '....pppyyppp....', '...pppPppPppp...', '...ppPPppPPpp...', '...ppPp..pPpp...', '....ppp..ppp....', '.........c......', '..........cc....'],
  moon: ['......mmmm......', '....mmmmM.......', '...mmmmM....w...', '..mmmmM.........', '..mmmM.....w....', '.mmmmM..........', '.mmmmM.......w..', '.mmmmM..........', '.mmmmmM.........', '.mmmmmmM.....M..', '..mmmmmmMMMMmM..', '..mmmmmmmmmmmM..', '...mmmmmmmmmM...', '....mmmmmmmM....', '......mmmm......', '................'],
};
Object.assign(ICONS, {
  fog: ['................', '.....gggg.......', '....gwwwwgg.....', '...gwwwwwwwgg...', '..gwwwwwwwwwwg..', '.ggwwwwwwwwwwgg.', 'gwwwwwwwwwwwwwwg', '.GGGGGGGGGGGGGG.', '................', '..bbbbbbbbbbb...', '................', 'bbbbb..bbbbbbbbb', '................', '...bbbbbbbbbb...', '................', '..bbbbb..bbbb...'],
  partly: ['.......oo.......', '...o........o...', '.....yyyyy......', '....yyymmyy.....', '.o..ymmyyyy..o..', '....yyyyygggg...', '....yyyygwwwwg..', '.....yygwwwwwwg.', '...ggggwwwwwwwwg', '..gwwwwwwwwwwwwg', '.gwwwwwwwwwwwwwg', '.gwwwwwwwwwwwwgG', '..GGGGGGGGGGGGG.', '................', '................', '................'],
  clock: ['.....kkkkkk.....', '...kkwwwwwwkk...', '..kwwwwwwwwwwk..', '.kwwwwwkwwwwwwk.', '.kwwwwwkwwwwwwk.', 'kwwwwwwkwwwwwwwk', 'kwwwwwwkwwwwwwwk', 'kwwwwwwkkkkwwwwk', 'kwwwwwwwwwwwwwwk', 'kwwwwwwwwwwwwwwk', 'kwwwwwwwwwwwwwwk', '.kwwwwwwwwwwwwk.', '.kwwwwwwwwwwwwk.', '..kwwwwwwwwwwk..', '...kkwwwwwwkk...', '.....kkkkkk.....'],
});
const cache = {};
export function icon(name) {
  if (cache[name]) return cache[name];
  const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d');
  ICONS[name].forEach((row, y) => [...row].forEach((ch, x) => { if (K[ch]) { g.fillStyle = K[ch]; g.fillRect(x, y, 1, 1); } }));
  return (cache[name] = c);
}
const plate = (g, X, Y, w, h) => { const box = (a, b, c, d, col) => { g.fillStyle = col; g.fillRect(a + 2, b, c - 4, d); g.fillRect(a + 1, b + 1, c - 2, d - 2); g.fillRect(a, b + 2, c, d - 4); }; box(X - 1, Y - 1, w + 2, h + 4, PAL.ink); box(X, Y + 1, w, h + 1, '#cfc4b2'); box(X, Y, w, h, PAL.cream); };
// ამინდის ბარათი. x, y: შუა წერტილი; kind: ICONS-ის სახელი, temp: „−7°“; time: „09:00“ (თუ საჭიროა); cell: უჯრის ზომა ეკრანზე, t: კადრი გამოჩენიდან; hot: 0..1 რიცხვი წითლდება
export function chip(g, { x, y, kind, kind2, mix = 0, temp, time, cell = 5, t = 99, hot = 0, pulse = 0 }) {
  if (t < 0) return;
  const w = time ? 132 : 68, h = 26, k = spring(t + 2, 9, 2.2), s = (0.5 + 0.5 * k) * (1 + pulse * 0.08);
  g.save(); g.translate(x, y + (1 - k) * 60); g.scale(s, s); g.globalAlpha = clamp((t + 2) / 3, 0, 1); g.save(); g.imageSmoothingEnabled = s !== 1; g.scale(cell, cell); const X = -w / 2, Y = -h / 2;
  plate(g, X, Y, w, h); let q = X + 5; if (time) { g.drawImage(icon('clock'), q, Y + 5); q += 66; g.fillStyle = '#d9cdb8'; g.fillRect(q - 5, Y + 5, 1, 16); }
  g.globalAlpha *= 1 - mix; g.drawImage(icon(kind), q, Y + 5); if (kind2) { g.globalAlpha = mix; g.drawImage(icon(kind2), q, Y + 5); } g.restore();
  g.font = `900 ${cell * 16}px Gardari`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = PAL.ink; if (time) g.fillText(time, (X + 44.5) * cell, (Y + 18.8) * cell); const H = [26, 22, 37], R = [214, 52, 30]; g.fillStyle = `rgb(${H.map((v, i) => Math.round(v + (R[i] - v) * hot)).join()})`; g.fillText(temp, (q + 39) * cell, (Y + 18.8) * cell); g.restore();
}

// ღილაკი ბოლო კადრზე: ყვითელი, პიქსელებიანი კიდეებით. x, y: შუა; t: კადრი გამოჩენიდან; beat: 0..1 მსუბუქი „გულისცემა“; shine: 0..1 ბზინვარება მარცხნიდან მარჯვნივ
const ROUND = [5, 3, 2, 1, 1], btn = document.createElement('canvas'), bq = btn.getContext('2d');
export function button(g, { x, y, text, t = 99, size = 64, cell = 6, beat = 0, shine = -1 }) {
  if (t < 0) return; g.save(); g.font = `900 ${size}px Gardari`; const w = Math.ceil((g.measureText(text).width + size * 1.9) / cell), h = Math.round(size * 1.72 / cell), k = spring(t + 1, 10, 2), s = (0.4 + 0.6 * k) * (1 + beat * 0.055);
  btn.width = w + 2; btn.height = h + 6; const row = (yy, hh, col, X = 1) => { bq.fillStyle = col; for (let i = 0; i < hh; i++) { const r = ROUND[Math.min(i, hh - 1 - i)] ?? 0; bq.fillRect(X + r, yy + i, w - 2 * r, 1); } };
  row(0, h + 6, PAL.ink); bq.globalCompositeOperation = 'source-atop'; row(1, h + 4, '#c98414'); row(1, h, PAL.sun); bq.fillStyle = '#ffe58f'; bq.fillRect(6, 1, w - 10, 1); bq.fillRect(4, 2, 2, 1); bq.fillStyle = '#f7bd36'; bq.fillRect(2, h - 1, w - 2, 1); bq.fillRect(2, h - 2, w - 2, 1);
  if (shine > 0 && shine < 1) for (let i = 2; i < h - 2; i++) { const q = Math.round(-16 + shine * (w + 32) - i * 0.6); bq.fillStyle = 'rgba(255,255,255,.72)'; bq.fillRect(q, i, 6, 1); bq.fillRect(q + 8, i, 2, 1); }
  bq.globalCompositeOperation = 'source-over'; g.translate(x, y + (1 - k) * 70); g.scale(s, s); g.globalAlpha = clamp((t + 1) / 3, 0, 1); g.imageSmoothingEnabled = s !== 1; g.imageSmoothingQuality = 'high'; g.drawImage(btn, -(w + 2) / 2 * cell, -h / 2 * cell - cell, (w + 2) * cell, (h + 6) * cell);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = PAL.ink; g.fillText(text, 0, size * 0.27); g.restore();
}

// ---------- ლოგო ----------
// public/icon.svg დაშლილია ფენებად: ხე ფანჯრის ადგილას ღიაა, რომ იქ ვიდეოს კადრი გამოჩნდეს, ზემოდან ფანჯრის ჩასვა და სახელურები
export const WIN = { x: 40.3, y: 24.5, r: 6.3 };
export async function loadLogo() {
  const src = await (await fetch('/icon.svg')).text(), body = src.slice(src.indexOf('>') + 1, src.lastIndexOf('</svg>')).replace(/<rect width="64" height="64"[^>]*\/>/, '');
  const a = body.indexOf('<defs>'), e = body.indexOf('</defs>') + 7, z = body.indexOf('<circle cx="40.3" cy="24.5" r="7"'); if (a < 0 || z < 0) throw new Error('icon.svg შეიცვალა: card.js loadLogo');
  const img = async s => { const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">${s}</svg>`); await i.decode(); return i; };
  return { wood: await img(`<mask id="h"><rect width="64" height="64" fill="#fff"/><circle cx="${WIN.x}" cy="${WIN.y}" r="${WIN.r}"/></mask><g mask="url(#h)">${body.slice(0, a)}</g>`), pane: await img(body.slice(a, z)), rim: await img(body.slice(z)), defs: e };
}
// k: 0 = ფანჯარა მთელ ეკრანზეა, 1 = ლოგო თავის ადგილას (cx, cy = კარადის შუა). scene: კადრი, რომელიც ფანჯარაში ჩანს; ეკრანზე უფრო დიდია,
// რომ უკან დახევისას კიდეებიც ჩანდეს: { cv, x, y } = ტილო და რომელი წერტილი დგას ეკრანის შუაში
export function logoZoom(g, logo, scene, k, { s1 = 13, cx = 540, cy = 700, W = 1080, H = 1920, behind } = {}) {
  const s0 = Math.hypot(W, H) / 2 / WIN.r * 1.02, s = s0 * (s1 / s0) ** k, p = smooth(0, 0.92, k), q = smooth(0, 1, k); // კამერა ფანჯრიდან კარადის შუისკენ გადადის
  const X = W / 2 + (cx - W / 2) * q + (WIN.x - 32) * p * s, Y = H / 2 + (cy - H / 2) * q + (WIN.y - 34) * p * s, r = WIN.r * s;
  g.fillStyle = PAL.bg; g.fillRect(0, 0, W, H); behind?.();
  if (scene) { const m = s / s0; g.save(); g.beginPath(); g.arc(X, Y, r, 0, 7); g.clip(); g.imageSmoothingEnabled = m < 0.999; g.imageSmoothingQuality = 'high'; g.drawImage(scene.cv, X - scene.x * m, Y - scene.y * m, scene.cv.width * m, scene.cv.height * m); g.restore(); }
  const put = (im, a = 1) => { g.globalAlpha = a; g.drawImage(im, X - WIN.x * s, Y - WIN.y * s, 64 * s, 64 * s); g.globalAlpha = 1; };
  put(logo.pane, scene ? smooth(0.72, 0.97, k) : 1); put(logo.wood); put(logo.rim);
}
