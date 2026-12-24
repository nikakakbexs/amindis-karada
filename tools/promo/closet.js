// გარდერობის შიგნიდან დანახული კადრი: წინ ნამდვილი ტანსაცმელი ჰკიდია (საიტის ნახატები), ქვემოთ ფეხსაცმელი დგას, კარი კი ოთახისკენ იღება.
import { Bmp, hex, mix, clamp, fbm, tone } from '/landscape-art.js';
import { garmentArt } from '/pxman.js';
import { W, H, hash, mk } from './cam.js';

const pal = a => a.map(hex), INK = hex('#1a1625'), css = (c, a = 1) => `rgba(${c.map(Math.round).join()},${a})`;
const WOOD = pal(['#24140d', '#3d2415', '#5a3519', '#7a4b28', '#9a6338', '#b07445']); // ლოგოს კაკლის ფერები (icon.svg)

const smoothUp = (cv, n) => { const [c, g] = mk(Math.round(cv.width * n), Math.round(cv.height * n)); g.drawImage(cv, 0, 0, c.width, c.height); return c; };
const soft = (cv, blur) => { if (!blur) return cv; const [c, g] = mk(cv.width, cv.height); g.filter = `blur(${blur}px)`; g.drawImage(cv, 0, 0); return c; };
const over = (cv, paint) => { const [c, g] = mk(cv.width, cv.height); g.drawImage(cv, 0, 0); g.globalCompositeOperation = 'source-atop'; paint(g, c.width, c.height); return c; };

// ნივთის ნახატი საკიდით და სარჩულით, ნახატის პიქსელებში. აბრუნებს { cv, hook: [x, y] }
export async function sprite(it, { hook = true } = {}) {
  const a = await garmentArt(it), P = 8, T = hook ? 26 : 4, [cv, g] = mk(Math.ceil(a.w) + P * 2, Math.ceil(a.h) + T + P), src = mk(Math.ceil(a.w), Math.ceil(a.h)); src[1].drawImage(a.cv, 0, 0, Math.ceil(a.w), Math.ceil(a.h));
  const d = src[1].getImageData(0, 0, src[0].width, src[0].height), w = d.width, cx = w / 2, on = (x, y) => d.data[(y * w + x) * 4 + 3] > 127;
  if (hook) { // ლითონის კაუჭი და ხის საკიდი
    const X = Math.round(P + cx), dot = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
    for (let i = 0; i < 40; i++) { const t = -0.35 + i / 39 * 4.4, x = Math.round(X + Math.cos(t) * 5), y = Math.round(6 - Math.sin(t) * 5); dot(x, y, '#5d666e'); dot(x - 1, y, t > 1.6 ? '#eef2f3' : '#b9c3c8'); }
    g.fillStyle = '#b9c3c8'; g.fillRect(X - 1, 10, 1, 22); g.fillStyle = '#5d666e'; g.fillRect(X, 10, 1, 22);
    for (let x = -21; x <= 21; x++) { const y = T + Math.max(0, -a.y) + 7 + Math.round(Math.abs(x) * 0.3); g.fillStyle = '#b07445'; g.fillRect(X + x, y - 1, 1, 2); g.fillStyle = '#5a3519'; g.fillRect(X + x, y + 1, 1, 2); }
  }
  if (a.open) { // ღია ქურთუკში სარჩული ჩანს
    let r = 0, q = 0, b = 0, n = 0; for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3] > 127) { r += d.data[i]; q += d.data[i + 1]; b += d.data[i + 2]; n++; } const base = [r / n, q / n, b / n];
    for (let y = 6; y < d.height; y++) { let l = Math.floor(cx), e = l; if (on(l, y)) continue; while (l > 0 && !on(l, y)) l--; while (e < w - 1 && !on(e, y)) e++; if (l <= cx - 26 || e >= cx + 26 || l === 0) continue; for (let x = l + 1; x < e; x++) { const u = (x - l) / (e - l); g.fillStyle = css(mix(base, INK, 0.56 + 0.16 * Math.sin(u * 9 + 1) + (y < 26 ? 0.14 : 0))); g.fillRect(P + x, T + y, 1, 1); } }
  }
  g.drawImage(src[0], P, T);
  return { cv, hook: [P + cx, 1.5], art: a, pad: [P, T] };
}

// ერთი დაკიდებული ნივთი ეკრანის ზომაში. z: ნახატის პიქსელი ეკრანზე, phi: რამდენად არის მობრუნებული (გრადუსი), side: -1 მარცხნივ, 1 მარჯვნივ
async function hanging({ it, x, near = W / 2, z = 8, phi = 48, side = -1, d = 1.6, blur = 2.5, dark = 0.2, id = '' }) {
  const s = await sprite(it), up = smoothUp(s.cv, z), c = Math.cos(phi * Math.PI / 180), k = Math.sin(phi * Math.PI / 180) * 0.1 * -side, w = Math.ceil(up.width * c) + 24, h = Math.ceil(up.height + Math.abs(k) * up.width) + 24;
  const [cv, g] = mk(w, h), hx = s.hook[0] * z * c + 12, hy = 12 + (k < 0 ? -k * up.width : 0); g.imageSmoothingEnabled = true; g.setTransform(c, k, 0, 1, 12, hy); g.drawImage(up, 0, 0);
  const shaded = q => soft(over(cv, (g, w, h) => { // ოთახის მხარე ნათელია, კუთხისკენ და ქვემოთ მუქდება
    const l = g.createLinearGradient(side < 0 ? w : 0, 0, side < 0 ? 0 : w, 0); l.addColorStop(0, css(INK, q * 0.35)); l.addColorStop(0.4, css(INK, q)); l.addColorStop(1, css(INK, Math.min(1, q * 2.3))); g.fillStyle = l; g.fillRect(0, 0, w, h);
    const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, css(INK, 0.5)); v.addColorStop(0.16, css(INK, 0)); v.addColorStop(0.75, css(INK, 0)); v.addColorStop(1, css(INK, q)); g.fillStyle = v; g.fillRect(0, 0, w, h);
  }), blur);
  return { cv: shaded(dark), night: shaded(Math.min(0.94, dark + 0.66)), hx, hy: hy + s.hook[1] * z, x, near, side, d, id, seed: hash(x, z) * 6 };
}
// ფეხსაცმელი გარდერობის ძირზე
async function floorShoes({ it, x, y, z = 7, d = 1.5, blur = 2, dark = 0.24, id = '' }) { const s = await sprite(it, { hook: false }), up = smoothUp(s.cv, z), cv = q => soft(over(up, (g, w, h) => { const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, css(INK, q * 0.5)); v.addColorStop(1, css(INK, Math.min(1, q * 1.8))); g.fillStyle = v; g.fillRect(0, 0, w, h); }), blur); return { cv: cv(dark), night: cv(Math.min(0.94, dark + 0.66)), x, y, d, id }; }

export class Closet {
  // hang: hanging-ის აღწერები უკნიდან წინ; shoes: floorShoes-ის; rail: ძელის სიმაღლე პიქსელებში
  static async make({ hang, shoes = [], rail = 74, d = 1.6 }) { const c = new Closet(); Object.assign(c, { rail, d, hang: await Promise.all(hang.map(hanging)), shoes: await Promise.all(shoes.map(floorShoes)) }); c.frame(); return c; }
  frame() { // ძელი, ზედა ფიცარი, გვერდები და ძირი (პიქსელებით, ოდნავ გაბუნდოვნებული: ახლოსაა)
    const n = 6, w = Math.ceil(W / n) + 20, h = Math.ceil(H / n) + 20, b = new Bmp(w, h), O = 10, ry = Math.round(this.rail / n) + O;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = x - O, Y = y - O, side = Math.min(X, w - 2 * O - 1 - X), top = Y, bot = h - 2 * O - 1 - Y; let t = -1;
      if (top < 5) t = 0.34 + (fbm(x / 26, y / 2.4, 4, 3) - 0.5) * 0.7 - (top === 4 ? 0.3 : 0); else if (bot < 9) t = 0.5 + (fbm(x / 26, y / 2.4, 9, 3) - 0.5) * 0.7 + (bot === 8 ? 0.4 : bot === 7 ? 0.1 : -0.12); else if (side < 4) t = 0.3 + (fbm(x / 2.4, y / 26, 6, 3) - 0.5) * 0.7 + (side === 3 ? 0.3 : 0);
      if (t >= 0) b.set(x, y, tone(WOOD, clamp(t, 0, 1), x, y, 0.6));
    }
    const METAL = pal(['#4c565e', '#8f9ba2', '#e4eaec', '#b7c1c6', '#6b767e']); for (let x = 0; x < w; x++) METAL.forEach((c, i) => b.set(x, ry - 2 + i, i === 2 && hash(x >> 2, 3) > 0.9 ? [255, 255, 255] : c));
    this.fr = soft(smoothUp(b.canvas(), n), 2); this.off = -O * n; this.nightFr = over(this.fr, (g, w, h) => { g.fillStyle = css(INK, 0.66); g.fillRect(0, 0, w, h); });
  }
  // t: წამი; spread: 0 = ტანსაცმელი შუაში ფარავს, 1 = გაწეულია; light: 0 ბნელა, 1 კარი ღიაა; gone: რა აიღო უკვე; kicks: [[დრო, ძალა, მხარე?], ...] როდის შეირხა
  draw(cam, t, { spread = 1, light = 1, gone = [], kicks = [], a = 1 } = {}) {
    const G = cam.G, two = (p, f) => { if (light < 1) f(p.night, a); if (light > 0) f(p.cv, light * a); };
    cam.set(this.d); G.imageSmoothingEnabled = true; if (light < 1) { G.globalAlpha = a; G.drawImage(this.nightFr, this.off, this.off); } G.globalAlpha = light * a; G.drawImage(this.fr, this.off, this.off);
    for (const p of this.shoes) if (!gone.includes(p.id)) two(p, (cv, al) => { cam.set(p.d); G.globalAlpha = al; G.drawImage(cv, p.x - cv.width / 2, p.y - cv.height); });
    for (const p of this.hang) {
      if (gone.includes(p.id)) continue;
      let r = (Math.sin(t * 1.5 + p.seed) * 0.35 + Math.sin(t * 2.3 + p.seed * 2) * 0.2) * 0.02;
      for (const [t0, f, s] of kicks) { const q = t - t0; if (q > 0 && (!s || s === p.side)) r += f * p.side * Math.exp(-q * 1.9) * Math.sin(q * 5.2 + 0.2); }
      const x = p.near + (p.x - p.near) * spread;
      two(p, (cv, al) => { cam.set(p.d); G.globalAlpha = al; G.translate(x, this.rail); G.rotate(-r); G.drawImage(cv, -p.hx, -p.hy); });
    }
    cam.reset();
  }
}

// ---------- კარი ----------
let leaf = null;
function door() { // შიდა მხარე: ჩარჩო და ორი ფიცარი
  const w = 64, h = 256, b = new Bmp(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const e = Math.min(x, w - 1 - x, y / 1.4, (h - 1 - y) / 1.4, Math.abs(y - h * 0.42) / 1.2), g = fbm(x / 3, y / 34, 8, 3) - 0.5; b.set(x, y, tone(WOOD, e < 1 ? 0.95 : e < 8 ? 0.62 + g * 0.5 : e < 9.4 ? 0.12 : 0.46 + g * 0.6, x, y)); }
  return b;
}
// open: 0 = დაკეტილი, 1 = ბოლომდე ღია; კარი გარეთ იღება, ამიტომ თავისუფალი კიდე შორდება და პატარავდება. g: უჯრების ტილო
export function doors(g, open, lit = open) {
  const W = g.canvas.width, H = g.canvas.height, cx = W / 2, half = W / 2 + 2, Dist = W * 0.72, th = open * 119 * Math.PI / 180, im = g.getImageData(0, 0, W, H), d = im.data, lf = (leaf ||= door());
  for (const s of [-1, 1]) {
    const X = q => -half + half * q * Math.cos(th), Z = q => half * q * Math.sin(th), sx = q => cx + s * -X(q) * (Dist / (Dist + Z(q))), a = sx(0), e = sx(1), lo = Math.min(a, e), hi = Math.max(a, e);
    for (let x = Math.max(0, Math.floor(lo)); x < Math.min(W, Math.ceil(hi)); x++) {
      let l = 0, r = 1; for (let i = 0; i < 14; i++) { const m = (l + r) / 2; if ((sx(m) - x - 0.5) * (e - a) < 0) l = m; else r = m; } // ეკრანის სვეტი -> ადგილი კარზე
      const q = (l + r) / 2, f = Dist / (Dist + Z(q)), h2 = (H / 2 + 8) * f, y0 = H / 2 - h2, y1 = H / 2 + h2, tx = Math.min(lf.w - 1, Math.floor(q * lf.w)), shade = 0.3 + 0.5 * lit * (0.5 + 0.5 * q);
      for (let y = Math.max(0, Math.round(y0)); y < Math.min(H, y1); y++) { const ty = clamp(Math.floor((y - y0) / (y1 - y0) * lf.h), 0, lf.h - 1), i = (ty * lf.w + tx) * 4, o = (y * W + x) * 4; d[o] = lf.d[i] * shade; d[o + 1] = lf.d[i + 1] * shade; d[o + 2] = lf.d[i + 2] * (shade + 0.04); d[o + 3] = 255; }
    }
  }
  g.putImageData(im, 0, 0);
}
