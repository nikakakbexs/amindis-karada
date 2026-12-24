// კამერა და შუქი: უჯრებში დახატული ფენები ეკრანზე მკვეთრ პიქსელებად დიდდება, კამერა კი რბილად მოძრაობს (ახლოვდება, იძვრის),
// ამიტომ წინა და უკანა ფენა სხვადასხვა სიჩქარით მიდის. აქვეა ნათება, ჩრდილი კიდეებზე, მზის სხივები და მტვერი შუქში.
export const W = 1080, H = 1920;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ramp = (f, a, b) => clamp((f - a) / (b - a));
export const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
export const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };

const ups = new Map(), fixed = new WeakMap();
const grow = (cv, n, c, g) => { g.globalCompositeOperation = 'copy'; g.drawImage(cv, 0, 0, cv.width * n, cv.height * n); return c; };
function bigger(cv, n, still) { // უჯრა -> n x n პიქსელი
  if (still) { const m = fixed.get(cv) || fixed.set(cv, new Map()).get(cv); if (!m.has(n)) m.set(n, grow(cv, n, ...mk(cv.width * n, cv.height * n))); return m.get(n); }
  const key = `${cv.width}x${cv.height}x${n}`; if (!ups.has(key)) ups.set(key, mk(cv.width * n, cv.height * n)); return grow(cv, n, ...ups.get(key));
}

// x, y: რამდენი პიქსელით გადაიწია კამერა; z: მიახლოება; r: დახრა (რადიანი); cx, cy: რა წერტილს უახლოვდება
export class Cam {
  constructor(G, { x = 0, y = 0, z = 1, r = 0, cx = W / 2, cy = H / 2 } = {}) { Object.assign(this, { G, x, y, z, r, cx, cy }); }
  set(d = 1) { // d: ფენის სიღრმე (0 = არ იძვრის, 1 = კაცუნა, 2 = სულ წინ)
    const { G, cx, cy } = this, s = 1 + (this.z - 1) * d; G.setTransform(1, 0, 0, 1, 0, 0); G.translate(cx - this.x * d, cy - this.y * d); if (this.r) G.rotate(this.r * d); G.scale(s, s); G.translate(-cx, -cy);
  }
  reset() { this.G.setTransform(1, 0, 0, 1, 0, 0); this.G.globalAlpha = 1; this.G.globalCompositeOperation = 'source-over'; }
  // cv: უჯრების ტილო; n: უჯრის ზომა ეკრანზე; x, y: ზედა მარცხენა კუთხე ეკრანზე, როცა კამერა უძრავია
  put(cv, { n = 5, x = 0, y = 0, d = 1, a = 1, still = false, flip = false } = {}) {
    const { G } = this, s = 1 + (this.z - 1) * d, crisp = !this.r && s === 1 && Number.isInteger(x - this.x * d) && Number.isInteger(y - this.y * d);
    this.set(d); G.globalAlpha = a; G.imageSmoothingEnabled = !crisp; G.imageSmoothingQuality = 'low';
    if (flip) { G.translate(x * 2 + cv.width * n, 0); G.scale(-1, 1); }
    if (crisp) G.drawImage(cv, x, y, cv.width * n, cv.height * n); else G.drawImage(bigger(cv, n, still), x, y);
    this.reset();
  }
  // ეკრანის წერტილი ამ სიღრმეზე
  at(x, y, d = 1) { const s = 1 + (this.z - 1) * d, X = (x - this.cx) * s, Y = (y - this.cy) * s, c = Math.cos(this.r * d), q = Math.sin(this.r * d); return [this.cx - this.x * d + X * c - Y * q, this.cy - this.y * d + X * q + Y * c]; }
}

// ---------- შუქი ----------
const once = new Map(), memo = (k, f) => { if (!once.has(k)) once.set(k, f()); return once.get(k); };
const [glow, gg] = mk(135, 240), [glow2, g2] = mk(34, 60);
// ნათელი ადგილები რბილად ანათებს
export function bloom(G, k = 0.25, c = null) {
  gg.globalCompositeOperation = 'copy'; gg.imageSmoothingEnabled = true; gg.imageSmoothingQuality = 'medium'; gg.drawImage(G.canvas, 0, 0, 135, 240); gg.globalCompositeOperation = 'multiply'; gg.drawImage(glow, 0, 0); gg.drawImage(glow, 0, 0);
  if (c) { gg.fillStyle = c; gg.fillRect(0, 0, 135, 240); }
  g2.globalCompositeOperation = 'copy'; g2.imageSmoothingEnabled = true; g2.drawImage(glow, 0, 0, 34, 60);
  G.save(); G.globalCompositeOperation = 'screen'; G.imageSmoothingEnabled = true; G.imageSmoothingQuality = 'medium'; G.globalAlpha = k * 0.55; G.drawImage(glow, 0, 0, W, H); G.globalAlpha = k * 0.75; G.drawImage(glow2, 0, 0, W, H); G.restore();
}
// კიდეები ოდნავ მუქდება; k: სიძლიერე
export function vignette(G, k = 0.4, c = '18,12,34') {
  const im = memo('v' + c, () => { const [cv, g] = mk(270, 480), q = g.createRadialGradient(135, 226, 90, 135, 240, 292); q.addColorStop(0, `rgba(${c},0)`); q.addColorStop(0.55, `rgba(${c},.16)`); q.addColorStop(1, `rgba(${c},1)`); g.fillStyle = q; g.fillRect(0, 0, 270, 480); return cv; });
  G.save(); G.globalAlpha = k; G.imageSmoothingEnabled = true; G.imageSmoothingQuality = 'medium'; G.drawImage(im, 0, 0, W, H); G.restore();
}
// მთელი კადრის ფერი: mode = 'soft-light' | 'multiply' | 'screen' | 'overlay'
export function grade(G, c, a, mode = 'soft-light') { if (a <= 0) return; G.save(); G.globalCompositeOperation = mode; G.globalAlpha = a; G.fillStyle = c; G.fillRect(0, 0, W, H); G.restore(); }
export function flash(G, a, c = '#fff') { if (a > 0) { G.save(); G.globalAlpha = Math.min(1, a); G.fillStyle = c; G.fillRect(0, 0, W, H); G.restore(); } }

// ფანჯრიდან შემოსული შუქის სვეტი: ოთხკუთხედი [[x,y]x4], რბილი კიდეებით
export function beam(G, id, pts, c, a, t = 0) {
  const im = memo('beam' + id, () => { const [cv, g] = mk(270, 480), q = g.createLinearGradient(pts[0][0] / 4, pts[0][1] / 4, pts[2][0] / 4, pts[2][1] / 4); q.addColorStop(0, `rgba(${c},.95)`); q.addColorStop(0.55, `rgba(${c},.5)`); q.addColorStop(1, `rgba(${c},0)`); g.filter = 'blur(5px)'; g.fillStyle = q; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x / 4, y / 4) : g.moveTo(x / 4, y / 4))); g.fill(); return cv; });
  G.save(); G.globalCompositeOperation = 'screen'; G.globalAlpha = a * (0.92 + 0.08 * Math.sin(t * 1.3)); G.imageSmoothingEnabled = true; G.imageSmoothingQuality = 'medium'; G.drawImage(im, 0, 0, W, H); G.restore();
}
// მტვრის ნაწილაკები შუქში: box [x0, y0, x1, y1]
export function motes(G, t, [x0, y0, x1, y1], n = 26, c = '255,244,214', k = 1) {
  for (let i = 0; i < n; i++) {
    const w = x1 - x0, h = y1 - y0, x = x0 + ((hash(i, 1) * w + t * (6 + 12 * hash(i, 2)) + Math.sin(t * 0.7 + i) * 14) % w + w) % w, y = y0 + ((hash(i, 3) * h - t * (5 + 10 * hash(i, 4)) + Math.cos(t * 0.5 + i * 2) * 10) % h + h) % h;
    const a = (0.25 + 0.75 * Math.sin(t * (0.8 + hash(i, 5)) + i * 3) ** 2) * k, s = hash(i, 6) > 0.7 ? 6 : 4; G.fillStyle = `rgba(${c},${0.55 * a})`; G.fillRect(x, y, s, s);
  }
}
// მზის სხივები წერტილიდან (x, y); k: სიძლიერე, len: სიგრძე
export function rays(G, x, y, t, k = 0.5, len = 1500, c = '255,240,190') {
  if (k <= 0) return; const im = memo('rays' + c, () => { const [cv, g] = mk(480, 480); g.translate(240, 240); g.filter = 'blur(2px)'; for (let i = 0; i < 17; i++) { const a = i / 17 * 6.283 + hash(i, 7) * 0.25, w = 0.035 + 0.06 * hash(i, 8), q = g.createRadialGradient(0, 0, 14, 0, 0, 236 * (0.62 + 0.38 * hash(i, 9))); q.addColorStop(0, `rgba(${c},.85)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - w) * 240, Math.sin(a - w) * 240); g.lineTo(Math.cos(a + w) * 240, Math.sin(a + w) * 240); g.fill(); } return cv; });
  G.save(); G.globalCompositeOperation = 'screen'; G.imageSmoothingEnabled = true; G.imageSmoothingQuality = 'medium'; G.translate(x, y);
  for (const [s, r, a] of [[1, t * 0.1, 1], [0.78, -t * 0.07 + 1, 0.7]]) { G.save(); G.rotate(r); G.globalAlpha = k * a; G.drawImage(im, -len * s, -len * s, len * 2 * s, len * 2 * s); G.restore(); }
  const h = G.createRadialGradient(0, 0, 0, 0, 0, len * 0.42); h.addColorStop(0, `rgba(${c},${0.8 * k})`); h.addColorStop(0.35, `rgba(${c},${0.25 * k})`); h.addColorStop(1, `rgba(${c},0)`); G.fillStyle = h; G.fillRect(-len, -len, len * 2, len * 2); G.restore();
}
