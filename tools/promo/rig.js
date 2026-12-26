// კაცუნას და ქალუნას მოძრაობა ვიდეოსთვის: საიტის იგივე 3D სხეული და ტანსაცმელი (public/body3d.js, man3d.js) სახსრებით
// მოძრაობს: მხარი, იდაყვი, მაჯა, თეძო, მუხლი, კოჭი, წელი, კისერი. დახატვაც ისეთივეა: იგივე ფერები, შუქი და მუქი კონტური,
// ამიტომ უძრავად მდგომი კაცუნა ზუსტად საიტისას ჰგავს. 1 უჯრა = ნახატის 1 პიქსელი.
import { MW, MH, S, OX, OY, CX, MAT, PART, Cloud, bodyCloud, setFigure, joined, LINE, RAMPS_MAN, RAMPS_WOMAN } from '/body3d.js';
import { buildModel, grid, sideTex } from '/man3d.js';
import { garmentArt, setColors, setMan } from '/pxman.js';
import { B, D, HANDS, JOINTS, MID, apply, bonesOf } from './bones.js';
import { PHONE, YARN, KNIT, HATP, isHand, brim, hands, hat, scarf, phone } from './wear.js';
export { REST, GRIP } from './bones.js';
export { face } from './faces.js';

export const COLOR_HEX = { black: '#111111', white: '#ffffff', gray: '#9a9a9a', beige: '#d9c7a7', brown: '#7a5232', navy: '#1d2b4f', blue: '#2f6fd1', lightblue: '#9cc8ec', green: '#3c8a4a', olive: '#7a7a3a',
  red: '#c8302c', burgundy: '#6e1f2c', pink: '#ec9cbc', purple: '#7a4aa8', yellow: '#efcb3a', orange: '#e8833a' }; // app.js COLOR_HEX
setColors(COLOR_HEX);

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };

// ---------- მოდელი: სხეული + ტანსაცმელი ----------
const bodies = {};
async function body(name) {
  if (bodies[name]) return bodies[name];
  const im = new Image(); im.src = name === 'woman' ? '/man/w-body.png' : '/man/body.png'; await im.decode();
  return (bodies[name] = grid(im));
}
// ნივთების სია (საიტის ნივთის ველებით) -> ჩაცმული მოდელი, რომელსაც სახსრები აქვს
// extra: { phone, hat, scarf } = რა უჭირავს ან ახურავს გარდა საიტის ტანსაცმლისა
export async function makeModel(name, items, extra = {}) {
  const art = await body(name); setMan(name); setFigure(name); bodyCloud(art);
  const arts = [];
  for (const it of items) { const a = await garmentArt(it); if (a) arts.push(a); }
  const ORD = { shoes: 1, bottom: 2, dress: 3, top: 3, outer: 4 }; arts.sort((a, b) => ORD[a.cat] - ORD[b.cat]);
  setMan(name); setFigure(name); // ხატვის დროს სხვა მოდელი შეიძლებოდა ჩართულიყო
  const gs = arts.map(a => {
    const rect = { x: a.x + OX, y: a.y + OY, w: a.w, h: a.h };
    return { front: a.cat === 'outer' ? unzip(grid(a.cv, rect)) : grid(a.cv, rect), back: grid(a.back || a.cv, rect), cat: a.cat, open: a.open, hood: a.hood, fur: a.fur, quilt: a.quilt, skirt: a.skirt, side: a.side && sideTex(a.side), closed: a.closed, mid: a.mid };
  });
  const bare = bodyCloud(art), cl = new Cloud(400000); cl.append(gs.length ? buildModel(gs) : bare);
  caps(cl); slim(name, cl); fluff(cl, gs); const n0 = cl.n, X = [];
  const put = (q, n, o) => { cl.push(0, q[0], q[2], n[0], n[1], n[2], o.mat ?? MAT.SKIN, o.part, o.lid ?? 1, true, o.ao ?? 1, o.c || 0, o.c || 0); X.push([q[1], o.b, o.b2 ?? o.b, o.w || 0]); };
  hands(put, name); if (extra.hat) hat(put); if (extra.scarf) scarf(put, frontOf(cl)); if (extra.phone) phone(put);
  const m = rigged(name, cl, gs, arts, n0, extra.hat, extra.sit); X.forEach(([y, a, b, w], i) => { m.Y[n0 + i] = y; m.b0[n0 + i] = a; m.b1[n0 + i] = b; m.w1[n0 + i] = w; });
  return m;
}

// ქურთუკის გულზე ჩახატული წვრილი ელვა მოძრაობისას წყდება და ნაფხაჭნს ჰგავს: ასეთი ცალკე მდგომი ვიწრო ხაზი ქსოვილის ფერს იღებს (ღილები რჩება)
function unzip(g) {
  const ink = v => v >>> 24 > 127 && (v & 255) + (v >> 8 & 255) + (v >> 16 & 255) < 130, seen = new Uint8Array(g.length);
  for (let i = MW + 1; i < g.length - MW - 1; i++) {
    if (seen[i] || !ink(g[i])) continue; const list = [i]; let edge = false, x0 = i % MW, x1 = x0; seen[i] = 1;
    for (let k = 0; k < list.length; k++) for (const d of [-1, 1, -MW, MW, -MW - 1, -MW + 1, MW - 1, MW + 1]) { const q = list[k] + d; if (!(g[q] >>> 24)) edge = true; else if (!seen[q] && ink(g[q])) { seen[q] = 1; list.push(q); x0 = Math.min(x0, q % MW); x1 = Math.max(x1, q % MW); } }
    if (!edge && list.length > 5 && x1 - x0 < 3) for (const p of list) { let a = p; while (ink(g[a])) a--; g[p] = g[a]; }
  }
  return g;
}

const GONE = 99; // წერტილი, რომელიც არ იხატება
const rowY = r => (r + 0.5) / S - OY;
// ვიდეოში ხელები მაღლა იწევა და მხარი გვერდიდანაც ჩანს: ბიცეფსი აქ უფრო თხელია, ვიდრე საიტზე. სახელოც მასთან ერთად ვიწროვდება
function slim(name, cl) {
  if (name !== 'man') return; const J = JOINTS.man, f = cl.f;
  for (let i = 0; i < cl.n; i++) {
    const p = cl.part[i], y = rowY(cl.row[i]); if ((p !== PART.ARM_L && p !== PART.ARM_R) || y < 8 || y > 84) continue;
    const k = smooth(7, 19, y) * (1 - 0.62 * smooth(33, 46, y)), q = clamp((y - J.shoulder[1]) / (J.elbow[1] - J.shoulder[1]), 0, 1), cx = (p === PART.ARM_L ? 1 : -1) * (J.shoulder[0] - 1 + (J.elbow[0] - J.shoulder[0] + 0.6) * q) + MID, skin = cl.lid[i] === 1;
    if (y < 44) f.x[i] = cx + (f.x[i] - cx) * (1 - (skin ? 0.17 : 0.13) * k);
    const cz = -2.2 + 3.6 * smooth(44, 76, y); f.z[i] = cz + (f.z[i] - cz) * (1 - (skin ? 0.31 : 0.26) * k);
  }
}
// კაპიუშონის ბეწვი გვერდიდანაც ბეწვის ფერია
function fluff(cl, gs) {
  const L = v => (v & 255) * 0.3 + (v >> 8 & 255) * 0.59 + (v >> 16 & 255) * 0.11, rim = y => -9 + 20 * clamp((y + 20) / 28, 0, 1) ** 1.35;
  gs.forEach((g, k) => { if (g.fur) for (let i = 0; i < cl.n; i++) {
    const y = rowY(cl.row[i]); if (cl.lid[i] !== k + 2 || cl.part[i] !== PART.TORSO || y > 8 || L(cl.c2[i]) > 120) continue;
    if (L(cl.c[i]) > 150) cl.c2[i] = cl.c[i]; else if (y < 2 + 2.5 * Math.sin(cl.f.x[i] * 1.7) && cl.f.z[i] > rim(y) - 6 && Math.abs(cl.f.x[i]) > 8) cl.c2[i] = g.fur[Math.floor(hash(i, 3) * g.fur.length * 0.6 + g.fur.length * 0.4)];
  } });
}
// რამდენად წინ დგას ჩაცმული ტანი: (x, y) -> z
function frontOf(cl) {
  const z = new Float32Array(MW * MH).fill(-99);
  for (let i = 0; i < cl.n; i++) { const o = Math.floor(cl.row[i] / S) * MW + clamp(Math.floor(cl.f.x[i] + CX), 0, MW - 1); if (cl.part[i] === PART.TORSO && cl.f.z[i] > z[o]) z[o] = cl.f.z[i]; }
  return (x, y) => { let v = -99; const r = clamp(Math.floor(y + OY), 1, MH - 2), c = clamp(Math.floor(x + CX), 1, MW - 2); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) v = Math.max(v, z[(r + a) * MW + c + b]); return v < -90 ? 9 : v; };
}

// საიტზე კეფა და ძირი ღია მილებია (იქ არ ჩანს). აქ მათ თავსახური ემატება
function caps(cl) {
  const f = cl.f, ends = new Map();
  for (let i = 0; i < cl.n; i++) {
    const p = cl.part[i], down = p >= PART.FOOT_L && p <= PART.FOOT_R; if (!down && p !== PART.HAIR) continue;
    const k = p * 256 + cl.lid[i], e = ends.get(k), r = cl.row[i];
    if (!e || (down ? r > e.r : r < e.r)) ends.set(k, { r, down, list: [i] }); else if (r === e.r) e.list.push(i);
  }
  for (const { r, down, list } of ends.values()) {
    let X = 0, Z = 0; for (const i of list) { X += f.x[i]; Z += f.z[i]; } X /= list.length; Z /= list.length;
    for (let q = 0.94; q > 0; q -= 0.07) for (const i of list) cl.push(r, X + (f.x[i] - X) * q, Z + (f.z[i] - Z) * q, 0, down ? 1 : -1, 0, cl.mat[i], cl.part[i], cl.lid[i], true, down ? 0.92 : f.ao[i], cl.mat[i] === MAT.CLOTH ? cl.c2[i] : 0, cl.c2[i], f.bias[i]);
  }
}
function rigged(name, cl, gs, arts, n0, hatOn, sit) { // sit: მჯდომარე ფიგურა, კაბა ბარძაყებსა და მუხლებს მიჰყვება
  const n = cl.n, f = cl.f, b0 = new Uint8Array(n), b1 = new Uint8Array(n), w1 = new Float32Array(n), Y = new Float32Array(n), art = new Int32Array(n), part = cl.part.slice(0, n), J = JOINTS[name];
  const [ky, ay] = [J.knee[1], J.ankle[1]];
  const top = gs.some(g => (g.cat === 'top' || g.cat === 'dress') && !g.open), bot = gs.find(g => g.cat === 'bottom' || g.skirt); // ქსოვილის ქვეშ სხეული არ იხატება (მოძრაობისას გამოჩნდებოდა)
  let hem = 0; if (bot) for (let y = 0; y < MH; y++) if (bot.front[y * MW + Math.floor(CX + J.knee[0] + MID)] >>> 24 > 127) hem = y - OY;
  const over = gs.find(g => g.cat === 'top' && !g.open); let topHem = 0; if (over) for (let y = 0; y < MH; y++) if (over.front[y * MW + Math.floor(CX + MID + 8)] >>> 24 > 127) topHem = y - OY;
  for (let i = 0; i < n0; i++) {
    const y = Y[i] = rowY(cl.row[i]), x = f.x[i] - MID, p = part[i], lid = cl.lid[i], g = lid >= 2 && lid < 255 ? gs[lid - 2] : null;
    art[i] = Math.floor(cl.row[i] / S) * MW + clamp(Math.floor(f.x[i] + CX), 0, MW - 1);
    const L = x < 0, [T, SH, FT] = L ? [B.THL, B.SHL, B.FTL] : [B.THR, B.SHR, B.FTR], [U, F, H] = L ? [B.UPL, B.FOL, B.HAL] : [B.UPR, B.FOR, B.HAR];
    const set = (a, b, w) => { b0[i] = a; b1[i] = b; w1[i] = w; };
    const leg = () => { if (y > ay - 6 && p >= PART.FOOT_L && p <= PART.FOOT_R) set(SH, FT, smooth(ay - 5, ay + 1, y)); else set(T, SH, smooth(ky - 8, ky + 8, y)); };
    if (lid === 1 && ((p === PART.TORSO && ((top && y > 11 && y < 64) || (bot && y > 63))) || (p >= PART.LEG_L && p <= PART.LEG_R && y < hem - 1.5))) { part[i] = GONE; continue; }
    if (topHem && g && g.cat === 'bottom' && y < topHem - 5) { part[i] = GONE; continue; } // შარვლის წელი მაისურის ქვეშაა
    if ((p === PART.ARM_L || p === PART.ARM_R) && lid === 1 && y > HANDS[name].y) { part[i] = GONE; continue; } // მტევანი ცალკეა (wear.js)
    if (hatOn && p === PART.HAIR && y < brim(Math.atan2(x, f.z[i] + 1.6)) - 2) { part[i] = GONE; continue; } // თმა ქუდის ქვეშაა
    if (p === PART.HEAD || p === PART.EAR || p === PART.HAIR) set(B.HEAD, B.HEAD, 0);
    else if (p === PART.LOCK) set(B.HEAD, B.SPINE, smooth(-8, 10, y));
    else if (p === PART.BACK) set(B.HEAD, B.SPINE, smooth(-8, 8, y));
    else if (p === PART.NECK) set(B.HEAD, B.SPINE, smooth(-12, 0, y));
    else if ((p === PART.ARM_L || p === PART.ARM_R) && !(g && g.skirt && y > 33)) { // კაბის სახელო მოკლეა: ქვემოთ უკვე წელია
      const sh = J.shoulder[1], el = J.elbow[1], wr = J.wrist[1], [U2, F2, H2] = p === PART.ARM_L ? [B.UPL, B.FOL, B.HAL] : [B.UPR, B.FOR, B.HAR];
      if (y < sh + 14) set(B.SPINE, U2, smooth(sh - 7, sh + 9, y)); else if (y < el + 12) set(U2, F2, smooth(el - 5, el + 5, y)); else set(F2, H2, g ? 0 : smooth(wr - 3, wr + 3, y)); // მანჟეტი წინამხარს მიჰყვება
    } else if (g && g.skirt && p !== PART.TORSO && y > 33) { set(B.PELVIS, B.PELVIS, 0); part[i] = GONE; }
    else if (p >= PART.LEG_L && p <= PART.FOOT_R) { if (y < 100) set(B.PELVIS, T, smooth(79, 95, y)); else leg(); }
    else if (g && g.cat === 'bottom' && !g.skirt) { // შარვლის ტოტები ცალ-ცალკე მოძრაობს
      if (y < 100) set(B.PELVIS, T, smooth(79, 95, y)); else leg();
      if (y > 88) part[i] = L ? PART.LEG_L : PART.LEG_R;
    } else if (sit && g && g.skirt && y > 78) { if (f.z[i] < 8 && y > 92) { part[i] = GONE; continue; } if (y < 112) set(B.PELVIS, T, smooth(79, 95, y)); else set(T, SH, smooth(ky - 14, ky + 2, y)); } // უკანა ნახევარი სავარძელზეა
   
    else if (y > 78) set(B.PELVIS, T, (g && g.skirt ? 0.75 : 0.6) * smooth(80, 118, y) * smooth(1, 13, Math.abs(x))); // კალთა, პალტოს ბოლო
    else set(B.SPINE, B.PELVIS, smooth(J.waist[1] - 14, J.waist[1] + 14, y));
  }
  cuffs(cl, part, Y, n0);
  const skirt = gs.findIndex(g => g.skirt);
  const coat = gs.findIndex(g => g.cat === 'outer');
  return { name, coat: coat < 0 ? 0 : coat + 2, skirt: skirt < 0 ? 0 : skirt + 2, cl, n, b0, b1, w1, Y, art, part, gs, arts, ramps: name === 'woman' ? RAMPS_WOMAN : RAMPS_MAN, props: [] };
}

// მოკლე სახელოს ბოლო ტანის კიდესაც ეწერება; როცა ხელი შორდება, იქ პატარა კბილი რჩებოდა: ვასწორებთ და კიდეს ქსოვილის ფერს ვუბრუნებთ
function cuffs(cl, part, Y, n) {
  const H = 80, w = [new Float32Array(H), new Float32Array(H)], f = cl.f, on = i => cl.lid[i] >= 2 && cl.lid[i] < 255 && part[i] === PART.TORSO && Y[i] >= 6 && Y[i] < H;
  for (let i = 0; i < n; i++) if (on(i)) { const x = f.x[i] - MID, s = x < 0 ? 0 : 1, y = Y[i] | 0; w[s][y] = Math.max(w[s][y], Math.abs(x)); }
  const run = (a, fn, r) => a.map((_, y) => { let v = a[y]; for (let k = Math.max(6, y - r); k <= Math.min(H - 1, y + r); k++) v = fn(v, a[k]); return v; });
  const open = w.map(a => run(run(a, Math.min, 4), Math.max, 4));
  const sum = v => (v & 255) + (v >> 8 & 255) + (v >> 16 & 255), dim = v => sum(v) < 150, votes = new Map(); // ქსოვილის ყველაზე ხშირი ფერი თითო ნივთზე
  for (let i = 0; i < n; i++) if (on(i)) { const m = votes.get(cl.lid[i]) || votes.set(cl.lid[i], new Map()).get(cl.lid[i]); m.set(cl.c2[i], (m.get(cl.c2[i]) || 0) + 1); }
  const cloth = new Map([...votes].map(([k, m]) => [k, [...m].sort((a, b) => b[1] - a[1])[0][0]]));
  for (let i = 0; i < n; i++) if (on(i)) {
    const x = Math.abs(f.x[i] - MID), lim = open[f.x[i] < MID ? 0 : 1][Y[i] | 0], v = cl.c[i];
    if (x > lim + 0.05) f.x[i] = MID + (f.x[i] < MID ? -lim : lim);
    if (Y[i] > 20 && Y[i] < 44 && sum(cl.c2[i]) < sum(cloth.get(cl.lid[i])) * 0.72 && Math.abs(f.nx[i]) > 0.5) cl.c2[i] = cloth.get(cl.lid[i]);
    if (Y[i] < 44 && x > lim - 3.5 && dim(v)) cl.c[i] = cl.c2[i];
  }
}

// ---------- დახატვა ----------
const LX = -0.42, LY = -0.6, LZ = 0.68;
const rgba = (r, g, b) => ((255 << 24) | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r)) >>> 0;
const tint = (v, c, k) => rgba((v & 255) + (c[0] - (v & 255)) * k, (v >> 8 & 255) + (c[1] - (v >> 8 & 255)) * k, (v >> 16 & 255) + (c[2] - (v >> 16 & 255)) * k);
// სიცივე: კანი ლურჯდება, ცხვირი, ლოყები და ყურები კი წითლდება
const ICE = [[52, 74, 118], [96, 136, 186], [146, 190, 226], [206, 234, 250]]; // გალურჯებული კანი: ჩრდილიდან სინათლისკენ
const freeze = (v, k, red) => { // k: 0..1 სიცივე; red: ცხვირი, ლოყები და ყურები წითლდება
  const r = v & 255, g = v >> 8 & 255, b = v >> 16 & 255;
  if (red) return rgba(r + (232 - r) * k * red, g + (84 - g) * k * red, b + (92 - b) * k * red);
  const l = clamp(((r * 0.3 + g * 0.59 + b * 0.11) - 88) / 128, 0, 1) * 3, n = Math.min(2, l | 0), f = l - n, m = c => ICE[n][c] + (ICE[n + 1][c] - ICE[n][c]) * f, q = k * 0.86;
  return rgba(r + (m(0) - r) * q, g + (m(1) - g) * q, b + (m(2) - b) * q);
};
// კანის ფერები [r,g,b] მუქიდან ღიამდე (თითებისთვის ტელეფონის კადრში); cold, hot: სიცივე და სიცხე 0..1
export const skinRamp = (cold = 0, hot = 0) => Array.from(RAMPS_MAN[MAT.SKIN], v => (cold ? freeze(v, cold, 0) : hot ? flush(v, hot, 0) : v)).map(v => [v & 255, v >> 8 & 255, v >> 16 & 255]);
// სიცხე: კანი წითლდება (ლოყები, ცხვირი და ყურები უფრო)
const FLUSH = [[118, 34, 34], [196, 62, 50], [238, 108, 82], [255, 168, 134]];
const flush = (v, k, more) => {
  const r = v & 255, g = v >> 8 & 255, b = v >> 16 & 255, l = clamp(((r * 0.3 + g * 0.59 + b * 0.11) - 84) / 132, 0, 1) * 3, n = Math.min(2, l | 0), f = l - n, m = c => FLUSH[n][c] + (FLUSH[n + 1][c] - FLUSH[n][c]) * f, q = k * (0.74 + 0.2 * more);
  return rgba(r + (m(0) - r) * q, g + (m(1) - 26 * more - g) * q, b + (m(2) - 16 * more - b) * q);
};
const dark = (v, k) => rgba((v & 255) * k, (v >> 8 & 255) * k, (v >> 16 & 255) * k);
const SNOW = [rgba(172, 194, 222), rgba(206, 222, 240), rgba(236, 244, 252), rgba(255, 255, 255)];

const NB8 = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
export class Stage { // ფიგურის ტილო უჯრებში: w x h; ox, oy = სად არის (0, ძირი) წერტილი
  constructor(w, h) {
    this.w = w; this.h = h; const n = w * h;
    this.z = new Float32Array(n); this.zn = new Float32Array(n); this.d = new Float32Array(n); this.idx = new Int32Array(n); this.cnt = new Uint8Array(n); this.own = new Uint8Array(n);
    this.cv = new OffscreenCanvas(w, h); this.ctx = this.cv.getContext('2d'); this.img = this.ctx.createImageData(w, h); this.out = new Uint32Array(this.img.data.buffer);
  }
  // figs: [{ model, pose, face, x, y, k (ზომა), cold, hot, snow, hide, light: [r,g,b,a], rim: { d: [x,y], c: [r,g,b], k } }]; ყველა ერთ სიღრმეში იხატება
  draw(figs) {
    const { w, h, z, d, idx, cnt, own, out } = this;
    z.fill(-1e9); idx.fill(-1); out.fill(0); cnt.fill(0);
    const F = this.F = figs.map((q, fi) => this.place(q, fi));
    for (const q of F) this.splat(q, true);
    d.fill(1e9);
    F.forEach((q, fi) => this.splat(q, false, fi));
    for (let o = 0; o < idx.length; o++) if (idx[o] >= 0 && cnt[o] < 2) idx[o] = -1; // ნახევრად ცარიელი უჯრა კიდეზე
    for (let i = F.some(q => q.m.skirt) ? 5 : 2; i--;) this.patch(F);
    this.plug();
    this.shade(F); this.lines(F);
    this.ctx.putImageData(this.img, 0, 0);
    return this.cv;
  }
  // ბოლო კადრში სად არის ფიგურის წერტილი: ძვალი (B.HEAD...) და ადგილი მოსვენებულ მდგომარეობაში -> უჯრა
  at(fi, bone, p) { const q = this.F[fi], [x, y, z] = apply(q.M[bone], p), k = q.k ?? 1; return [q.x + (x + 0.5) * k, q.y + (y - 206) * k, z]; }
  // წერტილებს შორის დარჩენილი ღრეჩოები: ცარიელი უჯრა, ან უჯრა, საიდანაც წინა ზედაპირის მიღმა უკანა ჩანს
  patch(F) {
    const { w, h, z, idx, own } = this, todo = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const o = y * w + x, e = idx[o] < 0; let n = 0, best = -1, near = 1e9;
      const side = [0, 0, 0, 0];
      for (let k = 0; k < 8; k++) {
        const p = o + NB8[k][0] + NB8[k][1] * w; if (idx[p] < 0 || (!e && z[p] < z[o] + 3.5)) continue;
        n++; if (k < 4) { side[k] = 1; if (z[p] < near) { near = z[p]; best = p; } }
      }
      const skirt = e && n >= 5 && best >= 0 && F[own[best]].m.skirt === F[own[best]].m.cl.lid[idx[best]]; // კაბა ნაბიჯის დროს იჭიმება
      if (best >= 0 && (n >= 6 || skirt || (e && ((side[0] && side[1]) || (side[2] && side[3])) && n >= 4))) todo.push(o, best);
    }
    for (let i = 0; i < todo.length; i += 2) { const o = todo[i], p = todo[i + 1]; idx[o] = idx[p]; own[o] = own[p]; z[o] = z[p]; }
  }
  // ხელსა და ტანს შორის დარჩენილი პაწაწინა ნახვრეტი (44 უჯრამდე) უკანა ზედაპირით ივსება, თორემ კონტურში ჩასმულ მძივს ჰგავს
  plug() {
    const { w, h, z, idx, own, cnt } = this, near = [-1, 1, -w, w]; cnt.fill(0); // 1 = ნახვრეტი, 2 = ღია ადგილი
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const s = y * w + x; if (idx[s] >= 0 || cnt[s] || idx[s - w] < 0) continue; const list = [s]; let open = false; cnt[s] = 1;
      for (let k = 0; k < list.length && !open; k++) for (const d of near) { const q = list[k] + d; if (idx[q] >= 0 || cnt[q] === 1) continue; const c = q % w; if (cnt[q] === 2 || q < w || q >= w * (h - 1) || c === 0 || c === w - 1 || list.length > 43) { open = true; break; } cnt[q] = 1; list.push(q); }
      if (open) { for (const p of list) cnt[p] = 2; continue; }
      for (const p of list) { let a = p, b = p; while (idx[a] < 0 && a > p - 44) a--; while (idx[b] < 0 && b < p + 44) b++; list[list.indexOf(p)] = [p, idx[b] < 0 || (idx[a] >= 0 && z[a] < z[b]) ? a : b]; }
      for (const [p, o] of list) { if (idx[o] < 0) continue; idx[p] = idx[o]; own[p] = own[o]; z[p] = z[o]; }
    }
  }
  place(q, fi) {
    const { model: m, pose = {}, x = this.w / 2, y = this.h - 8, k = 1 } = q, M = bonesOf(m.name, pose), n = m.n, f = m.cl.f;
    const buf = (m.buf ||= [])[fi] ||= new Float32Array(n * 6);
    const hy = Math.atan2(M[B.HEAD][2], M[B.HEAD][10]), hc = Math.max(0, Math.cos(hy)), nb = Math.cos(hy) > 0 ? Math.max(0, 1 - Math.abs(Math.sin(hy)) * 3) : 0;
    const stepF = Math.max(0, M[B.THL][9] - M[B.PELVIS][9], M[B.THR][9] - M[B.PELVIS][9]); // წინ გადადგმული ბარძაყი: პალტოს კალთა მის წინ უნდა დარჩეს
    for (let i = 0; i < n; i++) {
      const a = M[m.b0[i]], b = M[m.b1[i]], w = m.w1[i], v = 1 - w, X = f.x[i], Y = m.Y[i], Z = f.z[i], nx = f.nx[i], ny = f.ny[i], nz = f.nz[i], o = i * 6;
      let px = a[0] * X + a[1] * Y + a[2] * Z + a[3], py = a[4] * X + a[5] * Y + a[6] * Z + a[7], pz = a[8] * X + a[9] * Y + a[10] * Z + a[11];
      let qx = a[0] * nx + a[1] * ny + a[2] * nz, qy = a[4] * nx + a[5] * ny + a[6] * nz, qz = a[8] * nx + a[9] * ny + a[10] * nz;
      if (w > 0) {
        px = px * v + (b[0] * X + b[1] * Y + b[2] * Z + b[3]) * w; py = py * v + (b[4] * X + b[5] * Y + b[6] * Z + b[7]) * w; pz = pz * v + (b[8] * X + b[9] * Y + b[10] * Z + b[11]) * w;
        qx = qx * v + (b[0] * nx + b[1] * ny + b[2] * nz) * w; qy = qy * v + (b[4] * nx + b[5] * ny + b[6] * nz) * w; qz = qz * v + (b[8] * nx + b[9] * ny + b[10] * nz) * w;
      }
      const L = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1, bias = f.bias[i] * (m.cl.lid[i] === 255 ? hc : m.part[i] === PART.NECK ? nb : 1);
      buf[o] = x + (px + 0.5) * k; buf[o + 1] = y + (py - 206) * k; buf[o + 2] = pz * k + bias + (q.z || 0) + (stepF && m.cl.lid[i] === m.coat && m.Y[i] > 79 && qz > 0 ? stepF * (m.Y[i] - 79) * 1.15 * Math.min(1, 3 * qz / L) : 0); buf[o + 3] = qx / L; buf[o + 4] = qy / L; buf[o + 5] = qz / L;
    }
    // რამდენად მობრუნებულია თითო ძვალი: ნახატის წინა ფერი თუ გვერდის ფერი
    const turn = M.map(a => { const s = Math.hypot(a[2], a[10]) || 1; return a[10] > 0 ? Math.abs(a[2]) / s : 1; }), tilt = M.map(a => Math.sqrt(Math.max(0, 1 - (a[10] / Math.hypot(a[2], a[6], a[10])) ** 2)));
    const rel = M.map((a, i) => { if (i < 3) return 0; const s = M[i >= B.THL && i <= B.FTR ? B.PELVIS : B.SPINE]; return Math.acos(clamp((a[0] * s[0] + a[4] * s[4] + a[8] * s[8] + a[1] * s[1] + a[5] * s[5] + a[9] * s[9] + a[2] * s[2] + a[6] * s[6] + a[10] * s[10] - 1) / 2, -1, 1)) / D; });
    return { ...q, x, y, m, buf, M, turn, tilt, rel };
  }
  splat({ m, buf, hide }, first, fi = 0) {
    const { w, h, z, d, idx, cnt, own } = this, n = m.n, part = m.part;
    for (let i = 0; i < n; i++) {
      const o = i * 6, x = buf[o], y = buf[o + 1], cx = Math.floor(x), cy = Math.floor(y);
      if (cx < 0 || cy < 0 || cx >= w || cy >= h || part[i] === GONE || (hide && hide(part[i], m.Y[i], m.cl.lid[i]))) continue;
      const p = cy * w + cx, dz = buf[o + 2];
      if (first) { if (dz > z[p]) z[p] = dz; continue; }
      if (dz < z[p] - 1.3) continue;
      if (cnt[p] < 200) cnt[p]++;
      const e = (x - cx - 0.5) ** 2 + (y - cy - 0.5) ** 2 + (z[p] - dz) * 0.12;
      if (e < d[p]) { d[p] = e; idx[p] = i; own[p] = fi; }
    }
  }
  shade(F) {
    const { w, h, idx, own, out } = this;
    for (let o = 0; o < idx.length; o++) {
      const i = idx[o]; if (i < 0) continue;
      const q = F[own[o]], { m, buf } = q, cl = m.cl, b = m.w1[i] > 0.5 ? m.b1[i] : m.b0[i], f = cl.f, mt = cl.mat[i], j = i * 6, nx = buf[j + 3], ny = buf[j + 4], nz = buf[j + 5], dot = nx * LX + ny * LY + nz * LZ;
      const s = q.turn[b], rel = q.rel[b];
      let v;
      if (mt === MAT.CLOTH) {
        const kk = Math.min(1, Math.max(s, q.tilt[b] * 0.8, rel / 70) * 1.4), c = s > 0.26 || rel > 14 ? cl.c2[i] : cl.c[i], g = Math.round((1 - kk * 0.5 * clamp(0.86 - (0.42 + 0.58 * dot), 0, 1)) * 24) / 24;
        v = m.part[i] === PHONE ? cl.c[i] : dark(c, nz >= -0.25 ? g : m.gs[cl.lid[i] - 2]?.cat === 'bottom' ? 0.7 : g * 0.42); // ღია პალტოში სარჩული მუქ ჩრდილშია, შარვლის ტოტებს შორის კი უბრალოდ ოდნავ მუქია
      } else {
        let R = mt >= YARN ? KNIT[mt - YARN] : m.ramps[mt], n = R.length - 1, t = ((0.4 + 0.6 * dot) * f.ao[i] - 0.1) / 0.84 * n; v = 0;
        const own_ = q.face && cl.lid[i] === 255 && f.nz[i] > 0.05 && m.part[i] === PART.HEAD ? q.face.get(m.art[i]) : 0, p = own_ || cl.c[i];
        if (p) {
          const as = Math.max(s, Math.min(1, rel / 80)), wt = 1 - (1 - smooth(0.2, 0.65, f.nz[i])) * smooth(0, 0.5, as);
          if (p >>> 24 === 255) { if (wt > 0.5 || own_) v = p; } else {
            const T = p >> 8 & 255, u = (p & 255) + 0.5 * (dot - (f.nx[i] * LX + f.ny[i] * LY + f.nz[i] * LZ)) * (m.ramps[T].length - 1);
            if (T === mt) t = u * wt + t * (1 - wt); else if (wt > 0.5) { R = m.ramps[T]; n = R.length - 1; t = u; }
          }
        }
        const drawn = !!v; // თვალი, ტუჩი: ნახატის ზუსტი ფერი
        if (!v) v = R[clamp(Math.round(t), 0, n)];
        const cold = typeof q.cold === 'function' ? q.cold(m.Y[i]) : q.cold; // სიცივე შეიძლება სიმაღლეზეც იყოს დამოკიდებული (ფეხებიდან ადის)
        if (cold && R === m.ramps[MAT.SKIN]) {
          const pt = m.part[i], X = f.x[i] + 0.5, Y = m.Y[i], red = pt === PART.EAR ? 0.55 : pt === PART.HEAD && f.nz[i] > 0 ? (Math.hypot(X / 2.6, (Y + 17.6) / 2.6) < 1 ? 0.75 : Math.hypot((Math.abs(X) - 8.4) / 2.6, (Y + 16.4) / 1.7) < 1 ? 0.4 : 0) : 0;
          if (!drawn || pt !== PART.HEAD) v = freeze(v, cold, red);
        }
        const hot = typeof q.hot === 'function' ? q.hot(m.Y[i], m.part[i]) : q.hot;
        if (hot > 0 && R === m.ramps[MAT.SKIN]) {
          const pt = m.part[i], X = f.x[i] + 0.5, Y = m.Y[i], more = pt === PART.EAR ? 0.9 : pt === PART.HEAD && f.nz[i] > 0 ? Math.max(0.7 * smooth(1.3, 0.6, Math.hypot(X / 2.8, (Y + 17.6) / 3)), 0.8 * smooth(1.35, 0.4, Math.hypot((Math.abs(X) - 8.4) / 4.6, (Y + 16.8) / 3.4))) : 0;
          if (!drawn || pt !== PART.HEAD) v = flush(v, hot, more);
        }
      }
      if (q.snow) { // თოვლი ზემოთ მიმართულ ადგილებზე
        const x = o % w, y = o / w | 0, up = -ny + (hash(x >> 1, y >> 1, 3) - 0.5) * 0.35;
        if (up > 1.02 - q.snow * 0.62 && nz > -0.75) v = SNOW[clamp(Math.floor((dot + 0.35) * 2.6 + hash(x, y) * 0.7), 0, 3)];
      }
      if (q.rim) { const e = nx * q.rim.d[0] + ny * q.rim.d[1]; if (e > 0.5) v = tint(v, q.rim.c, q.rim.k * smooth(0.5, 0.92, e)); } // მზის ან ფანჯრის შუქი კიდეზე
      if (q.light) v = tint(v, q.light, q.light[3]);
      out[o] = v;
    }
  }
  lines(F) { // კონტურები, როგორც საიტზე (body3d.js render): გარე კიდე მუქი; შიგნით, სადაც ერთი ნაწილი მეორის წინაა
    const { w, h, idx, own, z, out } = this, edge = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = y * w + x, i = idx[o];
      if (i < 0) { // თითები წვრილია: მათი კონტური გარეთაა და არა თითზე
        for (let k = 0; k < 4; k++) { const p = k === 0 ? (x > 0 ? o - 1 : -1) : k === 1 ? (x < w - 1 ? o + 1 : -1) : k === 2 ? o - w : o + w; if (p >= 0 && p < idx.length && idx[p] >= 0 && isHand(F[own[p]].m.part[idx[p]])) { out[o] = LINE; break; } }
        continue;
      }
      const { m, turn, rel } = F[own[o]], cl = m.cl, li = cl.lid[i], pi = m.part[i], cloth = li >= 2 && li < 255, bone = m.w1[i] > 0.5 ? m.b1[i] : m.b0[i];
      let hit = 0; const hand = isHand(pi);
      for (let k = 0; k < 4 && hit < 2; k++) {
        const on = k === 0 ? x > 0 : k === 1 ? x < w - 1 : k === 2 ? y > 0 : y < h - 1, p = on ? o + (k === 0 ? -1 : k === 1 ? 1 : k === 2 ? -w : w) : -1, j = p < 0 ? i : idx[p];
        if (p < 0) continue;
        if (j < 0) { if (hand) continue; hit = 2; break; }
        if (own[p] !== own[o]) { if (z[p] > z[o]) hit = 2; continue; }
        const lj = cl.lid[j], pj = m.part[j], gap = z[p] - z[o];
        if (isHand(pj) && pj !== pi) { if (hand ? gap > 1 : gap > 1.6) hit = Math.max(hit, hand ? 1 : 2); continue; } // თითი თითის წინ ან ხელი ტანის წინ
        if (pi >= HATP && pj >= HATP) { if (pi !== pj && gap > 0.5) hit = Math.max(hit, 1); continue; }
        if (pi === PHONE && pj === PHONE) continue;
        if (cloth && lj < li && lj > 0) hit = 2;
        else if (cloth && pj >= PART.LOCK && gap > 0) hit = 1;
        else if (pi !== pj && !joined(pi, pj, cl.row[i]) && gap > (cloth ? 2 : 1.2) && (lj === li || (li === 1 && lj === 255))) hit = Math.max(hit, 1);
        else if (pi !== pj && joined(pi, pj, cl.row[i]) && gap > 5 && lj === li && pi < PART.EAR && pj < PART.EAR) hit = Math.max(hit, 1);
        else if (pi === pj && gap > 5.5 && lj === li && pi < PART.EAR && pi !== PART.HEAD) hit = Math.max(hit, 1); // კიდური თავისივე ნაწილის წინ (მოხრილი იდაყვი)
        else if (li === 1 && lj >= 2 && lj < 255 && gap > 2.5) hit = Math.max(hit, 1);
      }
      if (hit === 2 || (hit && !(cl.c[i] && !cloth && turn[bone] < 0.2 && rel[bone] < 6 && Math.abs(z[o]) < 40 && F[own[o]].still))) edge.push(o, hit, i);
    }
    for (let e = 0; e < edge.length; e += 3) { const o = edge[e]; out[o] = edge[e + 1] === 2 ? LINE : dark(out[o], F[own[o]].m.cl.mat[edge[e + 2]] === MAT.CLOTH ? 0.45 : isHand(F[own[o]].m.part[edge[e + 2]]) ? 0.7 : 0.6); }
  }
}
