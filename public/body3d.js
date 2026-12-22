// კაცუნების სხეული: ნამდვილი 3D ფორმა (თავი, ცხვირი, ყბა, ყურები, თმა, კუნთები, თითები) და მისი დახატვა ნებისმიერი კუთხიდან.
// ყოველი ნაწილი ჰორიზონტალური ჭრილებია (რგოლები); ჭრილის ფორმა ცხრილებიდან და პატარა ამობურცვებიდან (bump) მოდის.
// შუქი ერთი და იგივეა ყველა კუთხეზე (ზემოდან მარცხნიდან), ამიტომ წინა ხედი და ტრიალი ერთმანეთს ზუსტად ემთხვევა:
// public/man/*.png ამავე კოდითაა დახატული (tools/draw-man.mjs).
// ერთეული = ტანსაცმლის შაბლონის 1 პიქსელი; კოორდინატები: x მარჯვნივ (0 = შუა), y ქვემოთ (0 = sweater.png-ის თავი), z წინ.
export const MW = 87, MH = 254, OX = 3, OY = 44, CX = MW / 2;
export const S = 2, RW = MW * S, RH = MH * S; // S: რამდენი წვრილი პიქსელია ერთ ერთეულში

const rgb = (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
const ramp = a => Uint32Array.from(a.map(c => rgb(...c)));
export const MAT = { SKIN: 0, HAIR: 1, BRIEF: 2, BAND: 3, LIP: 4, FLAT: 5, CLOTH: 6, BEARD: 7, BLUSH: 8 };
const LINE = [rgb(66, 32, 30), rgb(18, 11, 12), rgb(15, 18, 36), rgb(70, 74, 92), rgb(66, 32, 30), rgb(66, 32, 30), rgb(26, 22, 37), rgb(66, 32, 30), rgb(66, 32, 30)];

// ---------- დამხმარე ----------
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
// გლუვი ცხრილი (მონოტონური კუბური): [y, ...მნიშვნელობები]
function curve(tab) {
  const n = tab.length, w = tab[0].length - 1, m = tab.map(() => new Array(w).fill(0));
  for (let j = 0; j < w; j++) for (let i = 1; i < n - 1; i++) {
    const d0 = (tab[i][j + 1] - tab[i - 1][j + 1]) / (tab[i][0] - tab[i - 1][0]), d1 = (tab[i + 1][j + 1] - tab[i][j + 1]) / (tab[i + 1][0] - tab[i][0]);
    m[i][j] = d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1);
  }
  let ly = NaN, lv = null; // ბოლო პასუხი (ერთ რიგში ბევრჯერ იკითხება)
  const at = y => {
    if (y <= tab[0][0]) return tab[0].slice(1);
    if (y >= tab[n - 1][0]) return tab[n - 1].slice(1);
    let i = 1; while (y > tab[i][0]) i++;
    const h = tab[i][0] - tab[i - 1][0], t = (y - tab[i - 1][0]) / h, t2 = t * t, t3 = t2 * t;
    return m[0].map((_, j) => (2 * t3 - 3 * t2 + 1) * tab[i - 1][j + 1] + (t3 - 2 * t2 + t) * h * m[i - 1][j]
      + (3 * t2 - 2 * t3) * tab[i][j + 1] + (t3 - t2) * h * m[i][j]);
  };
  return y => (y === ly ? lv : (ly = y, lv = at(y)));
}
const g2 = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2) / 2);
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const noise = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u; };

// ---------- წერტილების საცავი ----------
export class Cloud {
  constructor(n = 60000) {
    this.n = 0; this.cap = n;
    this.f = {}; for (const k of ['x', 'z', 'nx', 'ny', 'nz', 'ao', 'bias']) this.f[k] = new Float32Array(n);
    this.row = new Uint16Array(n); this.c = new Uint32Array(n); this.c2 = new Uint32Array(n);
    this.mat = new Uint8Array(n); this.part = new Uint8Array(n); this.lid = new Uint8Array(n); this.start = new Uint8Array(n);
  }
  grow() {
    this.cap *= 2;
    const up = a => { const b = new a.constructor(this.cap); b.set(a); return b; };
    for (const k in this.f) this.f[k] = up(this.f[k]);
    for (const k of ['row', 'c', 'c2', 'mat', 'part', 'lid', 'start']) this[k] = up(this[k]);
  }
  push(row, x, z, nx, ny, nz, mat, part, lid, start, ao = 1, c = 0, c2 = c, bias = 0) {
    if (this.n === this.cap) this.grow();
    const i = this.n++, f = this.f;
    f.x[i] = x; f.z[i] = z; f.nx[i] = nx; f.ny[i] = ny; f.nz[i] = nz; f.ao[i] = ao; f.bias[i] = bias;
    this.row[i] = row; this.mat[i] = mat; this.part[i] = part; this.lid[i] = lid; this.start[i] = start ? 1 : 0; this.c[i] = c; this.c2[i] = c2;
  }
  append(o, keep) { // სხვა საცავიდან გადმოტანა; keep(i): დარჩეს თუ არა (ტანსაცმლის ქვეშ მყოფი სხეული არ იხატება)
    let gap = true;
    const f = o.f;
    for (let i = 0; i < o.n; i++) {
      if (o.start[i]) gap = true;
      if (keep && !keep(i)) { gap = true; continue; }
      this.push(o.row[i], f.x[i], f.z[i], f.nx[i], f.ny[i], f.nz[i], o.mat[i], o.part[i], o.lid[i], gap, f.ao[i], o.c[i], o.c2[i], f.bias[i]);
      gap = false;
    }
  }
}

// ---------- ფორმის ცხრილები ----------
// თავი:            y     ნახ.სიგანე  უკან  შუა(ყველაზე განიერი) წინ
const HEAD = curve([[-41.5, 0.5, -3, -1.5, 0], [-40.6, 4.5, -7.5, -1.5, 5], [-39, 7.6, -10.6, -1.5, 8.2], [-36.5, 10, -13, -1.5, 10.8], [-33, 11.5, -14.6, -1.5, 12.2],
  [-28, 12.2, -15.4, -1.5, 12.7], [-23, 12.1, -14.8, -1, 12.2], [-18, 11.7, -12.8, -0.5, 12], [-14, 10.7, -9, 0, 12], [-11, 9.6, -4.5, 1.5, 11.9],
  [-8.5, 8, 0, 4, 11.8], [-6.6, 6.3, 3, 6.5, 11.7], [-5.2, 4.9, 5, 8, 11.2], [-4.3, 2.4, 6.5, 8.5, 10]]);
// თმა (თავის ქალას ზემოთ, გარე ფორმა)
const HAIR = curve([[-43.6, 0.8, -3, -1.5, 1.5], [-43, 4.4, -7, -1.5, 7], [-41.8, 7.7, -10.6, -1.5, 11], [-39.8, 10.4, -13.4, -1.5, 13.4], [-37.2, 12.2, -15.4, -1.5, 14.5],
  [-34.5, 13.2, -16.3, -1.5, 14.3], [-32, 13.2, -16.7, -1.5, 13.5], [-28, 12.9, -16.5, -1.5, 13], [-23, 12.5, -15.6, -1, 12.6], [-18, 12, -13.4, -0.5, 12.2], [-13, 11.2, -9.6, 0, 12.2], [-9, 9.4, -8.4, 0, 12]]);
const NECK = curve([[-16, 6.4, -9.5, -2, 4], [-9, 6.4, -8.8, -2.2, 4.4], [-3, 6.6, -8.6, -2.6, 3.8], [1, 7.6, -8.8, -3, 3.6], [6, 9.5, -9, -3, 3.6]]);
const TORSO = curve([[-3, 6.8, -8, -3, 2.6], [-0.5, 8.4, -8.8, -3, 3.2], [3, 13, -9.8, -2.8, 4.2], [7.3, 19.6, -10.8, -2.4, 5.6], [9.5, 22.2, -11.2, -2.2, 6.6], [12, 23, -11.6, -2, 7.6], [21, 22.6, -12, -1.5, 9.6],
  [30, 21.6, -11.2, -1, 9.8], [40, 20.2, -9.2, -0.4, 9], [49, 19, -7.6, 0, 8.7], [57, 18.4, -7.6, 0, 8.8], [66, 19.2, -10, -1, 8.6], [75, 19.8, -11.4, -2, 8], [84, 19.4, -10.8, -2, 7.4], [88, 17, -8.5, -1.5, 5.5]]);
// ხელი:           y    ცენტრი ნახ.  უკან შუა წინ
const ARM = curve([[8.4, -20.4, 2, -5, -2.4, 0.2], [9.4, -21, 4, -6.6, -2.3, 2], [11.5, -21.9, 5.6, -8, -2.2, 3.8], [15.5, -22.7, 6.6, -9, -2.2, 4.8], [22, -24.2, 6.2, -8.9, -2.3, 4.6], [30, -26, 5.4, -8.1, -2.4, 3.2],
  [37, -27.4, 4.9, -7.4, -2.5, 2.6], [45, -28.8, 4.1, -6.8, -2.3, 2.1], [52, -29.8, 4.8, -6.5, -1.6, 3.6], [59, -30.9, 4.4, -4.8, -0.7, 3.6], [68, -32.1, 3.3, -2.9, 0.7, 4], [77, -33.3, 2.7, -1.6, 1.9, 5.2], [82, -33.8, 2.9, -1.6, 2.4, 6.2]]);
const HAND = curve([[79, -33.5, 2.7, -1.4, 2.2, 5.6], [83, -33.9, 3.1, -1.5, 3, 7.4], [88, -34.2, 3.2, -0.8, 3.6, 8], [92, -34.1, 3, -0.2, 3.8, 7.8], [96, -33.7, 2.6, 0.6, 4, 7.4], [98.5, -33.2, 2, 1.6, 4.2, 6.8], [99.8, -32.9, 1, 2.8, 4.3, 5.8]]);
const THUMB = curve([[81, -32.6, 1, 5, 6, 7], [84, -32, 1.6, 5.6, 7.6, 9.4], [88, -31.4, 1.5, 6.6, 8.4, 10], [91, -31, 1.2, 7.2, 8.6, 9.8], [92.4, -30.9, 0.6, 7.8, 8.6, 9.4]]);
const LEG = curve([[80, -10.2, 9.4, -11, -2, 7.4], [90, -10.6, 9.4, -10.2, -1.6, 8], [100, -11.3, 8.8, -9.2, -1.2, 8.2], [112, -12, 8, -8.1, -0.8, 7.6], [124, -12.8, 7.1, -7, -0.6, 6.4], [133, -13.4, 6.3, -6.4, -0.6, 5.6], [140, -13.8, 6, -6.4, -0.9, 5.2], [146, -14.1, 6.1, -7.4, -1.4, 4.2],
  [155, -14.5, 6.6, -8.8, -2, 3.8], [165, -14.7, 6.1, -8.4, -2, 3.2], [176, -14.8, 4.9, -6.6, -1.8, 2.6], [186, -14.8, 4, -5.2, -1.5, 2.3], [193, -14.8, 4, -5, -1.2, 2.8], [198, -14.8, 4.3, -5.4, -1, 4]]);
const FOOT = curve([[190, -14.8, 3.9, -4.8, -1, 2.6], [194, -14.9, 4.3, -5.4, 0, 5.4], [197, -15.1, 4.7, -6, 2, 9.4], [200, -15.4, 5.2, -6.8, 5, 14.6], [202.5, -15.7, 5.6, -7.2, 7, 18.6], [205, -15.8, 5.8, -7.2, 8, 21], [206.6, -15.8, 5.5, -6.8, 8, 20.4]]);

const PART = { HEAD: 1, NECK: 2, TORSO: 3, ARM_L: 4, ARM_R: 5, LEG_L: 6, LEG_R: 7, FOOT_L: 8, FOOT_R: 9, EAR: 10, HAIR: 11 };
export { PART };
export const groupOf = p => (p === 4 || p === 5 ? p : p === 1 || p === 10 || p === 11 ? 1 : p ? 3 : 0); // თავი / ტანი+ფეხები / ხელები
// ხელის ჭრილი (სახელოსთვის): { cx, a, zb, zf }
export function armSlice(y) { const [cx, a, zb, , zf] = C.arm(clamp(y, 10, 82)); return { cx, a, zb, zf }; }

// ერთი ნაწილი: ბადე (რიგები x კუთხეები) -> ნორმალები -> საცავში
// slice(y) -> [cx, a, zb, zm, zf]; o: { n, bump(x,y,s,c), paint(v), step }
function addPart(cl, part, y0, y1, M, slice, o = {}) {
  const r0 = Math.max(0, Math.round((y0 + OY) * S)), r1 = Math.min(RH - 1, Math.round((y1 + OY) * S) - 1), R = r1 - r0 + 1;
  const X = new Float32Array(R * M), Z = new Float32Array(R * M), n = o.n || 2;
  for (let r = 0; r < R; r++) {
    const y = (r0 + r + 0.5) / S - OY, [cx, a, zb, zm, zf] = slice(y), e = 2 / (typeof n === 'function' ? n(y) : n);
    for (let j = 0; j < M; j++) {
      const t = j / M * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      const x = Math.sign(c) * Math.abs(c) ** e, zz = Math.abs(s) ** e;
      let px = cx + a * x, pz = s >= 0 ? zm + (zf - zm) * zz : zm - (zm - zb) * zz;
      if (o.bump) { const d = o.bump(px, y, s, c, pz); if (typeof d === 'number') pz += d * (s >= 0 ? 1 : -1) * smooth(0, 0.35, Math.abs(s)); else { px += d[0]; pz += d[1]; } }
      X[r * M + j] = px; Z[r * M + j] = pz;
    }
  }
  const v = {};
  for (let r = 0; r < R; r++) {
    const u = Math.max(0, r - 1), d = Math.min(R - 1, r + 1), dy = (d - u) / S || 1;
    let gap = true;
    for (let k = 0; k <= M; k++) {
      const j = k % M, l = (j + M - 1) % M, q = (j + 1) % M, i = r * M + j;
      const tx = X[r * M + q] - X[r * M + l], tz = Z[r * M + q] - Z[r * M + l], hx = (X[d * M + j] - X[u * M + j]) / dy, hz = (Z[d * M + j] - Z[u * M + j]) / dy;
      let nx = tz, ny = hz * tx - hx * tz, nz = -tx; // P_y x P_t (dy = 1)
      const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
      v.x = X[i]; v.z = Z[i]; v.y = (r0 + r + 0.5) / S - OY; v.t = j / M * Math.PI * 2; v.nx = nx; v.ny = ny; v.nz = nz; v.mat = MAT.SKIN; v.ao = 1; v.c = 0; v.skip = false; v.part = part;
      o.paint?.(v);
      if (v.skip) { gap = true; continue; }
      cl.push(r0 + r, v.x, v.z, v.nx, v.ny, v.nz, v.mat, v.part, part === PART.HEAD || part === PART.HAIR || part === PART.EAR ? 255 : 1, gap, v.ao, v.c);
      gap = false;
    }
  }
}
const mirror = f => y => { const [cx, a, zb, zm, zf] = f(y); return [-cx, a, zb, zm, zf]; };
const center = f => y => [0, ...f(y)];

// ---------- სახე ----------
const EYE = { x: 5.1, y: -23.4, w: 2.75, h: 1.25 };
const NOSE = curve([[-26.5, 0, 1.3], [-24, 0.7, 1.2], [-21, 2, 1.25], [-18.6, 3.5, 1.45], [-17.2, 4, 1.6], [-16.2, 3, 1.7], [-15.4, 0.8, 1.7], [-14.9, 0, 1.6]]);
function faceBump(x, y, s) {
  if (s <= 0) return 0;
  const X = Math.abs(x);
  let d = 0;
  const [h, w] = C.nose(y); d += C.noseK * h * Math.exp(-((x / w) ** 2) / 2);
  d += C.nostril * g2(X, y, 2.1, -16.6, 0.85, 0.8);                                        // ნესტოები
  d -= C.socket * g2(X, y, 4.9, -23.6, 2.6, 1.7);                                         // თვალის ფოსო
  d += 0.9 * g2(X, y, C.eye.x, C.eye.y, 1.8, 1.1);                                       // თვალის კაკალი
  d += C.ridge * g2(X, y, 4.4, -26.6, 3.6, 1.1);                                         // წარბის რკალი
  d += C.cheek * g2(X, y, 7.6, -19, 2.4, 2);                                             // ყვრიმალი
  d -= C.cheek * 0.7 * g2(X, y, 7.4, -13.6, 2, 2.4);
  { const m = C.mouth || 0; d += 1.15 * g2(x, y, 0, m - 12.9, 2.7, 0.75) + 1.05 * g2(x, y, 0, m - 11.1, 2.3, 0.75) - 0.5 * g2(x, y, 0, m - 12, 2.8, 0.35); } // ტუჩები
  d -= 0.8 * g2(x, y, 0, -9.5, 2.8, 0.8);
  d += 1.2 * g2(x, y, 0, C.jaw ? -7.7 : -7, 2.9, 1.5);                                              // ნიკაპი
  return d;
}
const flat = (v, r, g, b) => { v.mat = MAT.FLAT; v.c = rgb(r, g, b); };
const toneAt = (v, k) => { v.ao *= k; };
function paintFace(v, closed) {
  const { x, y } = v, X = Math.abs(x);
  if (C.face) { // ნახატივით მშვიდი სახე: პროფილი ნამდვილია, ჩრდილები კი რბილი
    const a = x / 14, b = (y + 24) / 34, c = (v.z + 1) / 14, l = Math.hypot(a, b, c) || 1, k = 0.72;
    v.nx = v.nx * (1 - k) + a / l * k; v.ny = v.ny * (1 - k) + b / l * k; v.nz = v.nz * (1 - k) + c / l * k; v.ao = 0.93;
  }
  if (C.face) { const f = v.z > 1.5 && C.face[Math.floor(x + 40.5) + ',' + Math.floor(y)]; if (f) typeof f === 'number' ? (v.ao *= f) : flat(v, ...f); return; }
  if (C.jaw) { // ყბის ხაზი ყურიდან ნიკაპამდე: ზემოთ ღია კიდე, ქვემოთ და ლოყის ჩაღრმავებაში ჩრდილი
    const edge = -9.9 + 3.1 * smooth(-5, 9, v.z), q = y - edge;
    if (X > 3) v.ao *= 1 + 0.07 * Math.exp(-(((q + 1.1) / 0.9) ** 2)) - 0.24 * smooth(-0.2, 1, q) - 0.07 * Math.exp(-(((q + 4.2) / 1.6) ** 2)) * smooth(9.5, 5, v.z);
  }
  if (v.z < 2) { v.ao *= 0.97; if (C.beard && v.z > -3.2) beard(v, X); return; }
  // წარბი
  const by = C.happy ? -28.1 + 0.085 * (X - 5.6) ** 2 - 0.02 * (X - 5) : -27.1 + 0.05 * (X - 5) ** 2 - 0.05 * (X - 2.4), bt = C.brow - 0.07 * Math.max(0, X - 5);
  if (X > 2.1 && X < 8.6 && Math.abs(y - by) < bt) { v.mat = MAT.HAIR; v.ao = 0.62; return; }
  // თვალი: ნუშისებრი, ზედა წამწამი მუქია
  const u = (X - C.eye.x) / C.eye.w;
  if (Math.abs(u) < 1.12) {
    const k = Math.max(0, 1 - u * u), up = C.eye.y - C.eye.h * Math.sqrt(k) - 0.12 * u, lo = C.eye.y + C.eye.h * (C.happy ? 0.5 : 0.72) * k; // ღიმილისას ქვედა ქუთუთო აწეულია
    if (closed) {
      if (y > up - 0.3 && y < lo + 0.6) { toneAt(v, 0.92); if (Math.abs(y - lo) < 0.3) flat(v, 70, 38, 32); }
    } else if (Math.abs(u) < 1.05 && y >= up - 0.55 && y < up + 0.1) flat(v, 34, 20, 20);
    else if (y >= up && y <= lo && Math.abs(u) < 1) {
      const ix = X - C.eye.x - 0.05, iy = y - C.eye.y + 0.05, r = Math.hypot(ix, iy);
      if (r < 0.5) flat(v, 16, 11, 14);
      else if (r < 1.25) flat(v, ...C.iris[iy < -0.3 ? 0 : 1]);
      else flat(v, ...(y < up + 0.5 ? [196, 186, 184] : [240, 236, 232]));
      if (ix * Math.sign(x) < -0.3 && ix * Math.sign(x) > -0.85 && iy < -0.2 && iy > -0.8) flat(v, 255, 255, 255);
    } else if (y > lo && y < lo + 0.5) toneAt(v, 0.86);
    else if (y > up - 1.4 && y < up - 0.8) toneAt(v, 0.88); // ქუთუთოს ნაკეცი
  }
  if (C.happy) { smile(v, X); return; }
  // ნესტო, ტუჩები
  if (X > 0.7 && X < 2.1 && y > -15.95 && y < -15.3) { flat(v, 92, 46, 40); return; }
  const lw = 3.7, my = y + C.smile * X * X; // პირის კუთხეები ოდნავ აწეულია
  if (X < lw) {
    const e = 1 - (X / lw) ** 2, top = -12.1 - 1.15 * C.lips * e + 0.28 * Math.exp(-((X / 0.6) ** 2)), bot = -12.1 + 1.65 * C.lips * e;
    if (Math.abs(my + 12.05) < 0.27) flat(v, 112, 54, 50);
    else if (my > top && my < bot) v.mat = MAT.LIP;
  }
  if (X < 3 && y > -10.4 && y < -9.6) toneAt(v, 0.92);
  // წვერის მსუბუქი ჩრდილი ყბაზე
  if (C.beard) { if (v.mat === MAT.SKIN) beard(v, X); } else v.ao *= 1 - 0.07 * smooth(-15, -10, y) * smooth(1.5, 5, X);
}
// ღიმილიანი სახე: პირის კუთხეები ზემოთ, კბილები ჩანს, თვალის კუთხეში პატარა ნაოჭი, ლოყები ოდნავ ვარდისფერი
function smile(v, X) {
  const { y } = v;
  if (X > 0.8 && X < 1.9 && y > -15.6 && y < -15) { toneAt(v, 0.66); return; }
  const lw = 5, my = y + 0.095 * X * X, e = Math.max(0, 1 - (X / lw) ** 2);
  if (X < lw) {
    const a = -12.3, b = a + 1.75 * Math.sqrt(e), top = a - 0.85 * e + 0.25 * Math.exp(-((X / 0.6) ** 2)), bot = b + 1.05 * e;
    if (my > a && my < b) { X > 4.1 ? flat(v, 120, 62, 56) : flat(v, ...(my < a + 0.45 ? [216, 206, 200] : [247, 244, 239])); return; }
    if (my > a - 0.3 && my <= a) { flat(v, 128, 66, 60); return; }
    if (my > top && my < bot) { v.mat = MAT.LIP; return; }
  }
  if (Math.hypot((X - 5.7) / 0.5, (y + 14.6) / 1.1) < 1) toneAt(v, 0.88);                        // ღიმილის ნაოჭი
  if (X > 8.3 && X < 9.6 && (Math.abs(y + 23.9 + 0.3 * (X - 8.3)) < 0.26 || Math.abs(y + 22.7 - 0.3 * (X - 8.3)) < 0.26)) toneAt(v, 0.9);
  if (v.mat === MAT.SKIN && g2(X, y, 7.6, -18.4, 1.7, 1.2) > 0.6) v.mat = MAT.BLUSH;
  if (C.beard) { if (v.mat === MAT.SKIN) beard(v, X); } else v.ao *= 1 - 0.05 * smooth(-14, -9, y) * smooth(2, 6, X);
}
// მოკლე, მოვლილი წვერი: ლოყის ხაზი საფეთქლიდან პირის კუთხემდე, ულვაში, ნიკაპი; კიდე უსწორმასწოროა
function beard(v, X) {
  const { x, y } = v, e = (noise(x * 3.1 + 50) - 0.5) * 0.7;
  const line = -11.6 - (C.happy ? 0.62 : 0.9) * (X - 4.4) - 5 * smooth(10, 11.6, X) + e, jaw = X > 4.4 && y > line && hash(Math.round(x * 2) * 7.3 + Math.round(y * 2) * 3.1) < (y - line + 0.25) / 1.3, // ლოყის ხაზი თანდათან მეჩხერდება
    chin = y > -9.3 + e * 0.6 && (X > 1 || y > -8.6), lip = y > -14.7 + 0.12 * X && y < -12.9 && X > 0.5 && X < 4.6, corner = X > 3.7 && X <= 4.4 && y > -14.2;
  if (!(jaw || chin || lip || corner)) return;
  v.mat = MAT.BEARD; v.ao *= 0.93 + 0.14 * noise(x * 4.3 + y * 1.7 + 90);
}

// ---------- თმა ----------
// ხაზი, სადამდეც თმა ჩამოდის (phi: 0 = წინ, 180 = კეფა)
const HAIRLINE = curve([[0, -33.2], [22, -33.4], [38, -33.8], [50, -32], [60, -29.5], [68, -25], [74, -19.6], [84, -19.4], [88, -24], [94, -27.6], [112, -27.4], [124, -22], [136, -15.5], [152, -12.6], [180, -11.8]]);
const phiOf = (x, z) => Math.atan2(Math.abs(x), z + 1.5) * 180 / Math.PI;
// უკან გადავარცხნილი გრძელი თმა: ღერები შუბლიდან უკან მიდის, გვერდებზე ყურს ზემოთ უკან ეშვება
const swept = (x, y, z) => {
  const side = smooth(-34, -30, y) * smooth(-12, -5, z), a = x * 0.95 + 0.5 * Math.sin(y * 0.3 + 1), b = y * 0.95 + z * 0.5 + 60;
  const n = u => 0.65 * noise(u) + 0.35 * noise(u * 2.7 + 9);
  return n(a + 40) * (1 - side) + n(b) * side;
};
const wave = (x, y) => 1.5 * smooth(-24, -8, y) * Math.sin(y * 0.36 + x * 0.22); // მსუბუქი ტალღა ბოლოებისკენ
const maneBump = (x, y, s, c, z) => { const zc = z + 8, r = Math.hypot(x, zc) || 1, k = (2.2 * (swept(x + wave(x, y), y, -20) - 0.5) + 0.75 * smooth(-22, -10, y) * Math.sin(y * 0.42 + x * 0.25)) / r; return [x * k, zc * k]; };
function paintMane(v) { // კისერზე და მხრებზე ჩამოშლილი თმა
  const n = swept(v.x + wave(v.x, v.y), v.y, -20), end = C.mane.end - 3 * noise(v.x * 0.55 + 13) - 0.9 * noise(v.x * 1.2 + 4) - 0.02 * v.x * v.x;
  if (v.y > end) { v.skip = true; return; }
  v.mat = MAT.HAIR; v.ao = (0.85 + 0.62 * (n - 0.5)) * (v.nz > 0 ? 0.74 : 1) * (1 - 0.12 * smooth(end - 3, end, v.y));
}
function hairBump(x, y, s, c, z) {
  if (C.fringe) return 0;
  if (C.cut === 'back') { const r = Math.hypot(x, z + 1.5) || 1, k = 1.5 * (swept(x, y, z) - 0.5) / r; return [x * k, (z + 1.5) * k]; }
  if (C.waves) { // გრძელი ტალღოვანი თმა შუაში განაყოფით: კულულები გვერდებზე და უკან ეშვება
    const ph = Math.atan2(x, z + 1.5), a = Math.abs(ph), low = smooth(-40, -31, y);
    const w = (1 - 0.6 * smooth(-18, -12, y)) * 1.15 * low * Math.sin(y * 0.62 + a * 3.4 + 2.2 * noise(ph * 1.7 + 20)) + 1.1 * (noise(ph * 6 + 1.3 * Math.sin(y * 0.5 + a * 3) + 31) - 0.5) * (0.4 + low);
    const part = -1.3 * Math.exp(-(((ph + 0.16) / 0.1) ** 2)) * smooth(12, 4, -z) * smooth(-31, -36, y), k = (w + part) / (Math.hypot(x, z + 1.5) || 1);
    return [x * k, (z + 1.5) * k];
  }
  if (C.cut === 'buzz') { const k = 1 + 0.012 * (hash(Math.round(x * 2) * 3.7 + Math.round(y * 2) * 9.1 + Math.round(z)) - 0.5); return [x * (k - 1), (z + 1.5) * (k - 1)]; }
  const ph = Math.atan2(x, z + 1.5), top = smooth(-29, -37, y), front = smooth(75, 20, Math.abs(ph) * 180 / Math.PI);
  // ღერები: ზემოთ გვერდზე გადავარცხნილი ტალღები, გვერდებზე მოკლე
  const w = (noise(ph * 5 + y * 0.22 + 40) - 0.5) * 1.5 * top + (noise(ph * 13 + y * 0.5 + 9) - 0.5) * (0.35 + 0.5 * top);
  const q = front * smooth(-33.5, -37, y) * (C.cut ? 0.15 : 0.8 + 0.5 * Math.sin(ph * 2.2 + 0.7)); // ქოჩორი
  const r = Math.hypot(x, z + 1.5) || 1, k = (w + q) / r;
  return [x * k, (z + 1.5) * k];
}
function paintHair(v) {
  if (C.fringe) { // ქოჩორი: კბილანა კიდე შუბლზე; საფეთქელი, ყურის გარშემო და კეფა ცხრილიდან
    const pd = phiOf(v.x, v.z), sx = Math.floor(v.x + 40.5), ph = Math.atan2(v.x, v.z + 1.5);
    const below = (v.z > 0 && sx >= 29 && sx <= 51 ? C.fringe[sx - 29] : C.hairline(pd)[0] + (noise(ph * 9 + 5) - 0.5) * 1.2) - v.y;
    if (below < 0) { v.skip = true; return; }
    const k = 1 - 0.06 * smooth(2.5, 0, below); v.x *= k; v.z = (v.z + 1.5) * k - 1.5;
    v.mat = MAT.HAIR; v.ao = (0.93 - 0.3 * smooth(5, 0.5, below)) * (hash(Math.floor(v.x) * 5.3 + Math.floor(v.y) * 2.9 + Math.floor(v.z) * 7.7) < 0.1 ? 0.84 : 1);
    return;
  }
  if (C.cut === 'back') {
    const ph = Math.atan2(v.x, v.z + 1.5), pd = phiOf(v.x, v.z), below = C.hairline(pd)[0] + (noise(ph * 14 + 3) - 0.5) * 0.9 - v.y;
    if (below < 0) { v.skip = true; return; }
    const k = 1 - (0.07 + 0.075 * smooth(14, 34, pd) * smooth(80, 66, pd)) * smooth(3.4, 0, below); v.x *= k; v.z = (v.z + 1.5) * k - 1.5;
    v.mat = MAT.HAIR; v.ao = (0.86 + 0.6 * (swept(v.x, v.y, v.z) - 0.5) + 0.08 * smooth(-35, -41, v.y)) * (0.86 + 0.14 * smooth(0, 1.6, below));
    if (below < 0.5 && hash(Math.round(v.x * 2) * 5.3 + Math.round(v.z * 2) * 7.7) < 0.4) { v.mat = MAT.BEARD; v.ao = 0.84; }
    return;
  }
  if (C.waves) {
    const ph = Math.atan2(v.x, v.z + 1.5), a = Math.abs(ph), pd = Math.abs((ph + 0.16) * 180 / Math.PI);
    const below = C.hairline(Math.min(180, pd))[0] + (noise(ph * 8 + 11) - 0.5) * 2.2 - v.y;
    if (below < 0) { v.skip = true; return; }
    const k = 1 - 0.19 * smooth(3.4, 0, below) ** 1.5; v.x *= k; v.z = (v.z + 1.5) * k - 1.5;
    v.mat = MAT.HAIR;
    const strand = noise(ph * 15 + 1.8 * Math.sin(v.y * 0.55 + a * 3) + 70);
    v.ao = (0.84 + 0.34 * (strand - 0.5) + 0.1 * smooth(-34, -41, v.y)) * (0.8 + 0.2 * smooth(0, 2.4, below)) * (1 - 0.35 * Math.exp(-(((ph + 0.16) / 0.05) ** 2)) * smooth(0, 5, v.z) * smooth(-32, -36, v.y));
    return;
  }
  const ph = Math.atan2(v.x, v.z + 1.5), pd = phiOf(v.x, v.z), front = pd < 48;
  const buzz = C.cut === 'buzz', jag = buzz ? (noise(ph * 22 + 5) - 0.5) * 0.7 : C.cut && front ? (noise(ph * 13 + 3) - 0.5) * 1.9 : front ? (noise(ph * 9 + 3) - 0.5) * 2.6 + 0.8 * Math.sin(ph * 1.6 + 0.4) : (noise(ph * 16 + 5) - 0.5) * 0.9;
  const line = C.hairline(pd)[0] + jag, below = line - v.y;
  if (below < 0) { v.skip = true; return; }
  { const k = 1 - (buzz ? 0.03 : front ? 0.07 : 0.035) * smooth(2.4, 0, below); v.x *= k; v.z = (v.z + 1.5) * k - 1.5; } // კიდესთან თხელია
  v.mat = MAT.HAIR;
  const side = smooth(50, 72, pd), fade = side * smooth(-28, -14, v.y); // საფეთქელზე და კეფაზე მოკლეა (ღია)
  const strand = noise(ph * 17 + v.y * (front ? 0.55 : 0.3) + 70);
  v.ao = (0.86 + 0.3 * (strand - 0.5) + 0.1 * smooth(-35, -41, v.y)) * (front ? 0.8 + 0.2 * smooth(0, 2.2, below) : 1) + 0.12 * fade;
  if (C.cut) { // მოკლე შეჭრა: გვერდებზე თანდათან მოკლდება და კანი გამოჩნდება
    const dot = hash(Math.round(v.x * 2) * 5.3 + Math.round(v.y * 2) * 2.9 + Math.round(v.z * 2) * 7.7);
    if (buzz) v.ao = 0.78 + 0.16 * (dot - 0.5) + 0.08 * smooth(-34, -41, v.y);
    if (dot < smooth(-33, -17, v.y) * side * 1.1 || below < 0.6 && dot < 0.5) v.mat = MAT.BEARD, v.ao = 0.84;
  }
}

// ---------- ტანი, ხელები, ფეხები ----------
function torsoBump(x, y, s) {
  const X = Math.abs(x);
  if (s > 0) {
    let d = 1.9 * C.muscle * g2(X, y, 9.2, 20.5, 6.4, 5.4) - 0.9 * C.muscle * g2(X, y, 9.5, 28.6, 6.5, 1.5);
    d -= 0.9 * g2(x, 0, 0, 0, 1.3, 1) * smooth(8, 14, y) * smooth(33, 27, y);
    d -= 0.55 * g2(x, 0, 0, 0, 1, 1) * smooth(30, 34, y) * smooth(57, 50, y);
    for (const ay of [34, 40.6, 47.4]) d += 0.55 * C.muscle * g2(X, y, 3.9, ay, 2.5, 2.3);
    d += 0.7 * g2(X, y - 0.09 * (X - 9), 9, 5.6, 6, 0.9) - 0.7 * g2(X, y, 8, 8.6, 5, 1.2);   // ლავიწი
    d -= 0.6 * g2(X, y, 14.5, 46, 1.6, 9);
    d += 1.1 * g2(x, y, 0, 76, 5.5, 6);
    return d;
  }
  let d = -1.3 * g2(x, 0, 0, 0, 1.7, 1) * smooth(4, 12, y) * smooth(64, 56, y);                // ხერხემალი
  d += 1.3 * g2(X, y, 10, 18, 4.6, 6.5) - 0.5 * g2(X, y, 14.5, 27, 5, 2);                      // ბეჭი
  d += 0.8 * g2(X, y, 4.6, 46, 2.4, 10);
  d += 2.6 * g2(X, y, 8.6, 76, 6, 6.2) - 1.7 * g2(x, 0, 0, 0, 1.2, 1) * smooth(66, 72, y);     // დუნდულები
  return d;
}
const brief = v => { // საცვალი
  if (v.y < 60.4 || v.y > 91) return false;
  v.mat = v.y < 64 ? MAT.BAND : MAT.BRIEF;
  if (v.y >= 64 && v.y < 64.6) v.ao *= 0.75; if (v.y > 89.6) v.ao *= 0.8;
  v.x *= 1.015; v.z += 0.35 * v.nz; return true;
};
function paintTorso(v) {
  const { x, y, z } = v, X = Math.abs(x);
  if (brief(v)) { if (z > 0 && X < 0.35 && y > 66) v.ao *= 0.84; if (z < 0 && X < 0.35 && y > 66) v.ao *= 0.8; return; }
  v.ao *= 1 - 0.3 * smooth(16.5, 21.5, X) * smooth(12, 24, y) * (1 - 0.5 * smooth(45, 60, y)); // ხელის ჩრდილი გვერდზე
  v.ao *= 1 - 0.28 * smooth(3, -2, y) * (z > -2 ? 1 : 0.3);
  if (C.lines) { const k = (z > 0 ? C.lines.front : C.lines.back)[Math.floor(X + 0.5) + ',' + Math.floor(y)]; if (k) v.ao *= k; return; }
  if (z > 0) {
    if (Math.hypot(X - 10.6, (y - 24.4) * 1.15) < 1.15) { v.mat = MAT.LIP; v.ao *= 0.95; }
    if (Math.hypot(x, (y - 54.6) * 0.75) < 0.75) v.ao *= 0.6;
  }
}
function legBump() {
  return (x, y, s) => {
    const u = -(Math.abs(x) + C.leg(y)[0]); // + = შიდა მხარე
    if (s > 0) return 1.3 * g2(u, y, 0, 138.6, 2.7, 3) - 0.6 * g2(u, y, 0, 144, 3.6, 1.4) - 0.5 * g2(Math.abs(u), y, 4, 137, 1.2, 3)
      + 0.9 * g2(u, y, 3, 126, 2.4, 6) + 0.7 * g2(u, y, -3, 116, 2.8, 12) + 0.4 * g2(u, 0, 0.6, 0, 0.9, 1) * smooth(146, 152, y) * smooth(190, 180, y);
    return 0.9 * g2(u, y, 2.4, 154, 2.4, 8) + 0.6 * g2(u, y, -2.6, 151, 2.2, 7) - 0.8 * g2(u, y, 0, 140, 3, 3) + 0.6 * g2(u, 0, 0, 0, 1, 1) * smooth(176, 184, y);
  };
}

// ---------- ვინ დგას ----------
// ორი გამოგონილი კაცი; მომხმარებელი საიტზე ირჩევს (public/pxman.js). ახლის დამატება: აქ ჩანაწერი + node tools/draw-man.mjs
const fit = (f, k) => y => { const v = [...f(y)], n = v.length, g = k(y), zm = v[n - 2]; v[n - 4] *= g; v[n - 3] = zm + (v[n - 3] - zm) * g; v[n - 1] = zm + (v[n - 1] - zm) * g; return v; };
const memo = f => { let ly = NaN, lv; return y => (y === ly ? lv : (ly = y, lv = f(y))); };
const SKIN2 = [[84, 45, 34], [112, 63, 45], [139, 82, 57], [164, 102, 71], [186, 121, 86], [204, 139, 101], [219, 156, 117], [231, 172, 133], [241, 188, 150], [248, 205, 171]];
const HAIR2 = [[30, 19, 15], [44, 28, 21], [59, 38, 28], [76, 50, 36], [94, 63, 45], [113, 77, 55], [133, 93, 67], [154, 111, 82]];
const mixSkin = k => ramp(SKIN2.map((c, i) => c.map((v, j) => Math.round(v * (1 - k) + HAIR2[Math.min(7, Math.round(i * 0.55))][j] * k))));
const CHARS = {
  1: { ramps: [
    ramp([[92, 48, 40], [122, 68, 52], [150, 88, 65], [176, 110, 80], [198, 131, 97], [215, 150, 113], [229, 168, 130], [240, 185, 148], [248, 201, 167], [253, 217, 187]]),
    ramp([[24, 15, 14], [36, 23, 19], [49, 32, 25], [63, 42, 31], [79, 54, 39], [97, 68, 48], [117, 84, 59], [138, 102, 73]]),
    ramp([[20, 25, 48], [27, 35, 66], [35, 46, 86], [44, 58, 106], [54, 71, 126], [66, 86, 146], [82, 104, 166]]),
    ramp([[120, 126, 142], [150, 156, 171], [178, 184, 197], [203, 208, 218], [223, 227, 234], [240, 242, 246]]),
    ramp([[98, 46, 42], [122, 62, 55], [146, 79, 69], [168, 97, 84], [186, 114, 99], [201, 131, 114], [214, 148, 130]])],
    head: HEAD, jaw: 0, hair: HAIR, neck: NECK, hand: HAND, thumb: THUMB, leg: LEG, foot: FOOT, nose: NOSE, hairline: HAIRLINE, torso: TORSO, arm: ARM, eye: EYE, iris: [[58, 36, 26], [112, 74, 46]],
    socket: 1.5, ridge: 0.8, nostril: 1.2, noseK: 1, cheek: 0.7, brow: 0.7, smile: 0.055, lips: 1, muscle: 1 },
  2: { ramps: [ramp(SKIN2), ramp(HAIR2),
    ramp([[22, 24, 28], [31, 34, 39], [42, 46, 52], [54, 59, 66], [68, 74, 82], [84, 91, 100], [104, 112, 122]]),
    ramp([[120, 126, 142], [150, 156, 171], [178, 184, 197], [203, 208, 218], [223, 227, 234], [240, 242, 246]]),
    ramp([[98, 46, 42], [122, 62, 55], [146, 79, 69], [168, 97, 84], [186, 114, 99], [201, 131, 114], [214, 148, 130]]), null, null,
    mixSkin(0.4), ramp(SKIN2.map(([a, b, c]) => [Math.min(255, a + 6), b - 12, c - 9]))],
    neck: NECK, hand: HAND, thumb: THUMB, leg: LEG, foot: FOOT,
    head: curve([[-41.5, 0.5, -3, -1.5, 0], [-40.6, 4.5, -7.5, -1.5, 5], [-39, 7.6, -10.6, -1.5, 8.2], [-36.5, 10, -13, -1.5, 10.8], [-33, 11.4, -14.6, -1.5, 12.1], [-28, 12, -15.4, -1.5, 12.6], [-23, 12, -14.8, -1, 12.2],
      [-18, 11.7, -12.8, -0.5, 12], [-14, 11, -8.4, -0.4, 11.9], [-11.5, 10.3, -6.2, 0, 11.8], [-9.6, 9.2, -5, 0.8, 11.8], [-8.2, 7.7, -2.6, 2.8, 11.9], [-7, 6, 2.2, 5.8, 11.8], [-6.1, 4.5, 5.6, 8.2, 11.3], [-5.5, 3, 7.2, 9, 10.4]]), jaw: 1,
    hair: curve([[-42.1, 0.8, -3, -1.5, 0.4], [-41.2, 5, -8, -1.5, 5.6], [-39.5, 8.1, -11.2, -1.5, 8.9], [-36.8, 10.6, -13.6, -1.5, 11.4], [-33, 12, -15.2, -1.5, 12.7], [-28, 12.5, -16, -1.5, 13], [-23, 12.4, -15.3, -1, 12.6], [-18, 12, -13.2, -0.5, 12.2], [-13, 11, -9.6, 0, 12], [-9, 9.4, -8.6, 0, 12]]),
    hairline: curve([[0, -34.2], [25, -34.2], [40, -34.8], [50, -32.8], [58, -29.4], [66, -28], [72, -23.4], [84, -22.4], [90, -26.4], [112, -26.8], [124, -21.4], [140, -14.8], [180, -12.6]]),
    nose: curve([[-26.5, 0, 1.2], [-24, 0.9, 1.1], [-21, 2.1, 1.1], [-18.6, 3.2, 1.3], [-17.4, 3.5, 1.5], [-16.4, 2.8, 1.6], [-15.4, 1.4, 1.6], [-14.2, 0.2, 1.5]]),
    torso: memo(fit(TORSO, y => 1 + 0.03 * smooth(4, 10, y) * smooth(46, 30, y) - 0.02 * smooth(36, 50, y) * smooth(66, 58, y))),
    arm: memo(fit(ARM, y => 1 + 0.07 * smooth(10, 18, y) * smooth(80, 60, y))),
    eye: { x: 5.2, y: -23.2, w: 2.9, h: 1.6 }, iris: [[44, 66, 46], [98, 134, 88]],
    socket: 0.9, ridge: 0.35, nostril: 0.8, noseK: 0.95, cheek: 1.3, brow: 0.66, muscle: 1.3, happy: true, cut: 'buzz' },
};
CHARS.b = { ...CHARS[2], beard: true }; CHARS.b.ramps = CHARS[2].ramps.map((q, i) => (i === 7 ? mixSkin(0.27) : q));
CHARS.c = { ...CHARS[2], cut: 'crop', hair: curve([[-43.4, 1.2, -4, -1.5, 3], [-42.7, 5.2, -8, -1.5, 8.2], [-41.3, 8.6, -11.4, -1.5, 11.6], [-39.2, 10.9, -13.8, -1.5, 13.4], [-36.5, 12.2, -15.3, -1.5, 13.9], [-33, 12.6, -16, -1.5, 13.4], [-28, 12.6, -16.1, -1.5, 13], [-23, 12.4, -15.3, -1, 12.6], [-18, 12, -13.2, -0.5, 12.2], [-13, 11, -9.6, 0, 12], [-9, 9.4, -8.6, 0, 12]]),
  hairline: curve([[0, -32.8], [25, -32.8], [40, -33.2], [50, -31.6], [58, -29], [66, -27.6], [72, -22.6], [84, -21.8], [90, -26.2], [112, -26.8], [124, -21.4], [140, -14.8], [180, -12.6]]) };
const SWEPT = { cut: 'back', beard: true, ramps: CHARS.b.ramps,
  hair: curve([[-43.6, 1.4, -5, -1.5, 1.6], [-43, 4.4, -8.4, -1.5, 6], [-41.6, 8, -11.8, -1.5, 10], [-39.4, 10.8, -14.4, -1.5, 12.6], [-36.5, 12.5, -16.1, -1.5, 13.5], [-33, 13.1, -17, -1.5, 13], [-28, 13.1, -17, -1.5, 12.9], [-23, 12.8, -16.4, -1, 12.6], [-18, 12.4, -14.6, -0.5, 12.2], [-13, 11.2, -10.4, 0, 12], [-9, 9.4, -8.8, 0, 12]]),
  hairline: curve([[0, -34.4], [16, -34.8], [34, -36.6], [46, -34.6], [56, -30], [66, -27.4], [72, -22.6], [84, -21.6], [90, -26.8], [106, -27], [116, -22], [128, -17], [150, -13.4], [180, -12.6]]) };
CHARS.d = { ...CHARS[2], ...SWEPT, mane: { top: -27, end: 0, form: curve([[-27, 12.4, -16.6, -7.5, -6], [-20, 12.5, -16, -7.5, -5.4], [-13, 12, -14.6, -7.5, -4.6], [-7, 11.2, -13.6, -7.5, -4], [-2, 10, -13, -8, -5], [1, 8.4, -12.4, -8.6, -6.4]]) } };
CHARS.e = { ...CHARS[2], ...SWEPT, mane: { top: -27, end: 10, form: curve([[-27, 12.5, -16.8, -7.5, -6], [-20, 13, -16.6, -7.5, -5.2], [-13, 12.8, -15.4, -7.5, -4.2], [-6, 12.6, -14.6, -7.6, -3.2], [0, 13.4, -14.4, -8, -2.6], [5, 14.2, -14.4, -8.6, -3.4], [11, 13.4, -13.8, -9, -6]]) } };
CHARS.f = { ...CHARS[2], ...SWEPT, bun: [-31, -18.8, 4.7] };
// პირვანდელი კაცუნა: წინა ხედი ხელით დახატული სურათია (public/man/body.png...), აქ იგივე კაცის ნამდვილი 3D ფორმაა,
// რომ გვერდიდან ცხვირი, ტუჩი, ნიკაპი, ყური და კეფა ჰქონდეს. coarse: იგივე მსხვილი პიქსელები, რაც ნახატში
const FACE = {};
{
  const put = (k, c, ...ps) => { for (const [x, y] of ps) FACE[x + ',' + y] = c; }, two = (c, ...ps) => put(0, c, ...ps, ...ps.map(([x, y]) => [80 - x, y]));
  const H0 = [30, 20, 18], H1 = [52, 34, 26], IR = [86, 62, 44], EW = [246, 244, 240];
  two(H1, [30, -28], [31, -29], [32, -29], [33, -29], [34, -29], [35, -28], [32, -28], [33, -28]);
  two(H0, [32, -25], [33, -25], [34, -25]); two(H1, [31, -24]); two(EW, [32, -24], [32, -23]); two(IR, [33, -24], [34, -24], [34, -23]); two([20, 16, 24], [33, -23]);
  two(0.88, [35, -23], [32, -22], [33, -22], [34, -22]); put(0, [255, 255, 255], [34, -24], [48, -24]);
  put(0, 0.9, [41, -23], [41, -22], [41, -21], [41, -20], [41, -19], [42, -17], [38, -17], [40, -17]); put(0, 0.76, [41, -18], [39, -17], [41, -17], [40, -16]);
  put(0, [150, 78, 70], ...[37, 38, 39, 40, 41, 42, 43].map(x => [x, -13])); two(0.78, [36, -14]);
  put(0, [192, 112, 98], ...[38, 39, 40, 41, 42].map(x => [x, -12])); put(0, 0.9, ...[38, 39, 40, 41, 42].map(x => [x, -10])); two([236, 150, 128], [31, -17], [32, -17]);
}
const LINES = { front: {}, back: {} };
for (let x = 2; x <= 18; x++) LINES.front[x + ',' + (27 + Math.round(((x - 10) / 8) ** 2 * 2))] = 0.78;
for (let y = 31; y < 54; y++) LINES.front['0,' + y] = 0.9;
for (const k of ['2,37', '3,37', '2,44', '3,44']) LINES.front[k] = 0.9;
LINES.front['0,55'] = 0.6; LINES.front['0,56'] = 0.78; for (const k of ['10,7', '9,7', '8,8', '7,8', '6,8']) LINES.front[k] = 0.8;
for (let y = 8; y < 56; y++) LINES.back['0,' + y] = 0.78;
for (const k of ['12,18', '13,19', '13,20', '13,21', '12,22', '11,23', '10,24', '9,25', '8,25']) LINES.back[k] = 0.82;
CHARS.o = { coarse: true, face: FACE, lines: LINES, fringe: [0, 1, 2, 1, 0, 1, 2, 3, 2, 1, 2, 3, 2, 1, 0, 1, 2, 1, 0, 1, 0, 0, 0].map((d, i) => Math.round(-32 + i * 0.1 + d)),
  ramps: [ramp([[122, 70, 52], [164, 101, 72], [196, 129, 95], [224, 160, 122], [240, 186, 147], [250, 211, 176]]), ramp([[30, 20, 18], [52, 34, 26], [78, 52, 36], [106, 74, 50], [134, 98, 66]]),
    ramp([[24, 30, 58], [36, 48, 92], [52, 70, 128], [72, 96, 160]]), ramp([[150, 156, 170], [196, 202, 214], [232, 236, 242]]), ramp([[150, 78, 70], [192, 112, 98]])],
  jaw: 0,
  head: curve([[-41.5, 0.5, -3, -1.5, 0], [-40.6, 4.5, -7.5, -1.5, 5], [-39, 8, -10.6, -1.5, 8.2], [-36.5, 10.6, -13, -1.5, 10.8], [-33, 12.6, -14.6, -1.5, 12], [-28, 13.8, -15.4, -1.5, 12.5], [-23, 14, -14.8, -1, 12.2],
    [-18, 13.1, -12.6, -0.5, 12], [-14, 11.6, -8.6, 0, 11.8], [-11, 10, -4.4, 1.5, 11.6], [-8.5, 8.2, -0.4, 4, 11.5], [-6.4, 6.6, 3, 6.4, 11.3], [-4.8, 4.9, 5.2, 8, 10.7], [-3.8, 3, 6.6, 8.4, 9.8]]),
  hair: curve([[-43.6, 3, -4.6, -1.5, 2.6], [-42.8, 6.6, -8.4, -1.5, 7], [-41.2, 9.8, -12, -1.5, 10.6], [-38.8, 12.4, -14.6, -1.5, 12.8], [-35.5, 14.4, -16.4, -1.5, 14], [-31, 15.3, -17.2, -1.5, 14], [-27, 15.2, -17.2, -1.5, 13.4], [-22, 14.6, -16, -1, 12.8], [-17, 13.2, -13.4, -0.5, 12.4], [-12, 11.2, -10, 0, 12], [-9, 9.6, -8.6, 0, 12]]),
  hairline: curve([[0, -30], [40, -30], [52, -27], [62, -25.4], [70, -22], [84, -21], [90, -25.6], [112, -26], [124, -20.4], [140, -13.6], [180, -11]]),
  nose: curve([[-26.5, 0, 1.3], [-24, 0.5, 1.2], [-21, 1.6, 1.2], [-18.8, 2.8, 1.4], [-17.4, 3.1, 1.6], [-16.4, 2.4, 1.7], [-15.6, 0.7, 1.7], [-15, 0, 1.6]]),
  mouth: -0.4, ear: 2.5, handEnd: 97.4, eye: EYE, iris: null, socket: 1.1, ridge: 0.45, nostril: 0.7, noseK: 1, cheek: 0.4, brow: 0.7, smile: 0, lips: 1, muscle: 0.3,
  neck: curve([[-16, 7, -9.5, -2, 4], [-9, 7, -8.8, -2.2, 4.4], [-3, 7, -8.6, -2.6, 3.8], [1, 8.4, -8.8, -3, 3.6], [6, 10, -9, -3, 3.6]]),
  torso: curve([[-3, 7.4, -8, -3, 2.6], [-0.5, 9.6, -8.8, -3, 3.2], [3, 15, -9.8, -2.8, 4.2], [7.3, 21, -10.8, -2.4, 5.6], [9.5, 22.8, -11.2, -2.2, 6.6], [12, 24, -11.6, -2, 7.4], [21, 23.4, -12, -1.5, 9],
    [30, 22.6, -11.2, -1, 9.2], [40, 21.4, -9.2, -0.4, 8.6], [49, 20, -7.6, 0, 8.4], [57, 19.2, -7.6, 0, 8.6], [66, 20, -10, -1, 8.6], [75, 20.4, -11.4, -2, 8], [84, 20, -10.8, -2, 7.4], [88, 17.6, -8.5, -1.5, 5.5]]),
  arm: curve([[8.4, -21.6, 2.6, -5, -2.4, 0.2], [9.4, -22, 4.6, -6.6, -2.3, 2], [11.5, -22.4, 6.2, -8, -2.2, 3.8], [16, -22.6, 7, -8.8, -2.2, 4.6], [22, -24.2, 6.4, -8.5, -2.3, 4.2], [30, -26, 5.8, -7.8, -2.4, 3], [37, -27.2, 5.5, -7.2, -2.5, 2.5],
    [48, -29, 5.2, -6.6, -2, 2.6], [64, -31.4, 4.7, -4.4, 0, 4], [75, -32.8, 4.3, -2.6, 1.4, 5], [82, -33.6, 4, -2, 2.2, 6]]),
  hand: curve([[79, -33.6, 4, -1.8, 2.2, 5.8], [83, -33.6, 4.6, -1.8, 3, 7.4], [88, -33.7, 4.8, -1.2, 3.6, 8], [92, -33.8, 4.4, -0.4, 3.8, 7.8], [95.4, -33.6, 3.7, 0.4, 4, 7.4], [97.4, -33.5, 2.6, 1.4, 4.2, 6.6]]), thumb: THUMB,
  leg: curve([[80, -10.3, 10, -11, -2, 7.4], [90, -10.8, 10, -10.2, -1.6, 8], [100, -11.4, 9.6, -9.2, -1.2, 8.2], [112, -12.1, 8.8, -8.1, -0.8, 7.6], [124, -12.8, 8.1, -7, -0.6, 6.6], [133, -13.4, 7.3, -6.4, -0.6, 6], [140, -13.8, 7, -6.4, -0.9, 5.6], [146, -14.1, 7.2, -7.4, -1.4, 4.6],
    [155, -14.4, 7.6, -8.8, -2, 4], [165, -14.6, 7.1, -8.4, -2, 3.4], [176, -14.8, 6.2, -6.8, -1.8, 3], [186, -14.8, 5.3, -5.6, -1.5, 2.9], [193, -14.8, 5, -5.2, -1.2, 3.2], [198, -14.8, 5.2, -5.4, -1, 4]]),
  foot: curve([[190, -14.8, 4.6, -4.8, -1, 2.8], [194, -14.8, 5, -5.4, 0, 5.4], [197, -15, 6, -6, 2, 9.4], [200, -15.5, 7.2, -6.8, 5, 14.2], [203, -15.9, 7.8, -7.2, 7, 18], [205.6, -16, 7.8, -7.2, 8, 20], [207, -16, 6.6, -6.8, 8, 19]]) };
let C = CHARS[1];
function build() {
  const cl = new Cloud(260000);
  addPart(cl, PART.HEAD, -41.5, C.jaw ? -5.2 : -4.2, 210, center(C.head), { n: y => 2 + (C.jaw ? 0.45 : 0.25) * smooth(-20, -10, y), bump: faceBump, paint: v => paintFace(v, false) });
  addPart(cl, PART.HAIR, C.cut === 'buzz' ? -42 : -43.6, -9, 220, center(C.hair), { bump: hairBump, paint: paintHair });
  if (C.mane) addPart(cl, PART.HAIR, C.mane.top, C.mane.end, 200, center(C.mane.form), { n: 2.3, bump: maneBump, paint: paintMane });
  if (C.bun) { // კეფაზე შეკრული თმა
    const [by, bz, br] = C.bun;
    addPart(cl, PART.HAIR, by - br, by + br, 90, y => { const k = Math.sqrt(Math.max(0.01, 1 - ((y - by) / br) ** 2)) * br; return [0, k * 1.08, bz - k, bz, bz + k]; }, { paint: v => {
      const a = Math.atan2(v.y - by, v.x), q = Math.hypot(v.x, v.y - by) / br;
      v.mat = MAT.HAIR; v.ao = 0.84 + 0.4 * (noise(q * 5 + a * 1.1 + 20) - 0.5) - (v.z > bz + br * 0.45 ? 0.25 : 0);
    } });
  }
  for (const sg of [-1, 1]) {
    // ყური: ოდნავ უკან გადახრილი; ნიჟარის შიგნით მუქია
    const yc = -22.4, hh = 5.3;
    addPart(cl, PART.EAR, yc - hh, yc + hh, 60, y => {
      const u = (y - yc) / hh, k = Math.sqrt(Math.max(0.02, 1 - u * u)), d = (u > 0.2 ? 2.9 - 1.3 * smooth(0.2, 1, u) : 2.9) * k, zc = -2.6 - 0.9 * u * -1 - 0.4;
      return [sg * (12.3 + (C.ear || 0) + 0.35 * -u), 1.75 * k ** 0.6, zc - d, zc, zc + d];
    }, { n: 2.6, paint: v => {
      const u = (v.y - yc) / hh, zc = -3 + 0.9 * u, q = Math.hypot((v.z - zc - 0.4) / 1.75, (u + 0.08) / 0.62);
      if (v.x * sg > 12.6 + (C.ear || 0)) { if (q < 0.55) v.ao = 0.62; else if (q < 1) v.ao = 0.82; }
    } });
  }
  addPart(cl, PART.NECK, -15, 4, 90, center(C.neck), { bump: (x, y, s) => (s > 0 ? 0.8 * g2(x, y, 0, -4.4, 1.3, 1.5) + 0.5 * g2(Math.abs(x) - 0.28 * (2 - y), 0, 1.4, 0, 0.9, 1) : -0.5 * g2(x, 0, 0, 0, 1.4, 1)),
    paint: v => { v.ao = 1 - 0.36 * smooth(3, -4, v.y) * smooth(-5, 0, v.z) - 0.14; if (v.z < -4) v.ao += 0.08; } });
  addPart(cl, PART.TORSO, -2.6, 88, 220, center(C.torso), { n: y => 2.15 + 0.35 * smooth(8, 24, y), bump: torsoBump, paint: paintTorso });
  for (const sg of [-1, 1]) {
    const m = sg < 0 ? f => f : mirror, L = sg < 0;
    addPart(cl, L ? PART.ARM_L : PART.ARM_R, 8.4, 81, 80, m(C.arm), { bump: (x, y, s) => {
      const u = (Math.abs(x) + C.arm(y)[0]); // + = გარეთ
      return s > 0 ? 0.8 * g2(u, y, 0, 31, 2.6, 6) - 0.4 * g2(u, y, 0, 44.5, 2.6, 2) : 0.7 * g2(u, y, 0.5, 27, 2.4, 7) + 0.5 * g2(u, y, 0, 46, 1.6, 1.8);
    }, paint: v => { const inner = -(Math.abs(v.x) + C.arm(v.y)[0]) / 4; v.ao = 1 - 0.2 * smooth(0.2, 1, inner) * smooth(14, 24, v.y); if (v.z < -5.6 && Math.abs(inner) < 0.45 && Math.abs(v.y - 46) < 0.5) v.ao *= 0.88; } });
    addPart(cl, L ? PART.ARM_L : PART.ARM_R, 80.5, C.handEnd || 99.8, 70, m(C.hand), { n: 2.4, paint: v => {
      const k = (v.z - C.hand(v.y)[2]) / (C.hand(v.y)[4] - C.hand(v.y)[2]); // თითებს შორის ხაზები
      if (v.y > 90) for (const q of [0.27, 0.5, 0.73]) if (Math.abs(k - q) < 0.045) v.ao = 0.66;
      if (v.y > 89 && v.y < 90 && k > 0.12 && k < 0.88) v.ao *= 0.92;
    } });
    addPart(cl, L ? PART.ARM_L : PART.ARM_R, 81, 92.4, 40, m(C.thumb), { paint: v => { v.ao = 0.97; } });
    addPart(cl, L ? PART.LEG_L : PART.LEG_R, 80, 197, 110, m(C.leg), { n: 2.1, bump: legBump(), paint: v => {
      const inner = -(Math.abs(v.x) + C.leg(v.y)[0]) / 8;
      if (!brief(v)) { v.ao = 1 - 0.18 * smooth(98, 91, v.y); if (v.z < 0 && Math.abs(v.y - 140) < 0.5 && Math.abs(inner) < 0.34) v.ao *= 0.82; }
      v.ao *= 1 - 0.26 * smooth(0.25, 1, inner) * smooth(150, 110, v.y);
    } });
    addPart(cl, L ? PART.FOOT_L : PART.FOOT_R, 192, 206.6, 90, m(C.foot), { n: 2.3, bump: (x, y, s) => {
      const u = (Math.abs(x) + C.foot(y)[0]); // დიდი თითი შიგნით უფრო წინაა
      return s > 0 ? -0.35 * (u + 5) * smooth(198, 203, y) * smooth(-3, 6, u) + 0.8 * g2(u, y, -2.6, 197, 1.4, 3) : 0;
    }, paint: v => {
      const u = Math.abs(v.x) + C.foot(v.y)[0];
      if (v.y > 201.5 && v.z > 10 && v.nz > 0.35) for (const q of [-2.2, 0, 1.9, 3.7]) if (Math.abs(u - q) < 0.24) v.ao = 0.7;
      if (Math.hypot(Math.abs(Math.abs(v.x) - 14.9) - 4.2, v.y - 194) < 1) v.ao = 1.06;
    } });
  }
  cl.ramps = C.ramps; cl.coarse = C.coarse;
  return cl;
}
const bodies = {};
export const MEN = Object.keys(CHARS);
// არჩეული კაცის სხეული; armSlice-იც ამის შემდეგ მას ეხება
export function bodyCloud(id = 1) { C = CHARS[id] || CHARS[1]; return (bodies[id] = bodies[id] || build()); }
export function closedEyes(id = 1) {
  C = CHARS[id]; // იგივე სხეული დახუჭული თვალებით (blink.png)
  const cl = new Cloud(1000);
  addPart(cl, PART.HEAD, -41.5, C.jaw ? -5.2 : -4.2, 210, center(C.head), { n: y => 2 + (C.jaw ? 0.45 : 0.25) * smooth(-20, -10, y), bump: faceBump, paint: v => paintFace(v, true) });
  cl.ramps = C.ramps;
  return cl;
}

// ---------- დახატვა ----------
const LX = -0.42, LY = -0.6, LZ = 0.68;
export function newBuffers() { const n = RW * RH; return { z: new Float32Array(n), idx: new Int32Array(n), out: new Uint32Array(n) }; }
// ერთმანეთზე შეზრდილი ნაწილები, რომელთა შორის ხაზი არ უნდა გაივლოს: მხარი და ტანი, წვივი და ტერფი, კისერი და ტანი
const joined = (a, b, row) => {
  const p = Math.min(a, b), q = Math.max(a, b), y = row / S - OY;
  return (p === 3 && q <= 5 && y < 19) || (p >= 6 && p <= 7 && q === p + 2) || (p === 2 && q <= 5) || (p === 3 && (q === 6 || q === 7));
};
// clouds-ის ერთი კადრი კუთხეზე deg (0 = წინიდან, 180 = ზურგიდან) -> buf.out (RGBA)
export function render(m, deg, buf) {
  const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), { z: zb, idx, out } = buf, { x, z, nx, ny, nz, ao, bias } = m.f, { row, start } = m, N = m.n;
  zb.fill(-1e9); idx.fill(-1); out.fill(0);
  const cb = Math.max(0, c);
  let px = 0, pd = 0;
  for (let i = 0; i < N; i++) {
    const sx = (x[i] * c + z[i] * s + CX) * S - 0.5, d = -x[i] * s + z[i] * c + bias[i] * (m.lid[i] === 255 ? cb : 1);
    if (!start[i] && sx < px) { // წინა მხარე: მარჯვნიდან მარცხნივ მიდის
      const o = row[i] * RW, a = Math.max(0, Math.ceil(sx)), b = Math.min(RW - 1, Math.ceil(px) - 1), w = px - sx;
      for (let q = a; q <= b; q++) {
        const k = (q - sx) / w, dd = d + (pd - d) * k;
        if (dd > zb[o + q]) { zb[o + q] = dd; idx[o + q] = k < 0.5 ? i : i - 1; }
      }
    }
    px = sx; pd = d;
  }
  if (m.coarse) for (let y = 0; y < RH; y += S) for (let q = 0; q < RW; q += S) { // მსხვილი პიქსელები: SxS უჯრა = ყველაზე წინა წერტილი
    let n = 0, best = -1;
    for (let k = 0; k < S * S; k++) { const p = (y + (k / S | 0)) * RW + q + k % S; if (idx[p] >= 0) { n++; if (best < 0 || zb[p] > zb[best]) best = p; } }
    const i = n * 2 >= S * S ? idx[best] : -1, d = best < 0 ? -1e9 : zb[best];
    for (let k = 0; k < S * S; k++) { const p = (y + (k / S | 0)) * RW + q + k % S; idx[p] = i; zb[p] = i < 0 ? -1e9 : d; }
  }
  const clothK = Math.min(1, Math.abs(s) * 1.4), cols = Math.abs(s) > 0.26 ? m.c2 : m.c;
  for (let o = 0; o < out.length; o++) {
    const i = idx[o]; if (i < 0) continue;
    const mt = m.mat[i];
    if (mt === MAT.FLAT) { out[o] = m.c[i]; continue; }
    const X = nx[i] * c + nz[i] * s, Zn = -nx[i] * s + nz[i] * c, dot = X * LX + ny[i] * LY + Zn * LZ;
    if (mt === MAT.CLOTH) { // ტანსაცმელს წინიდან თავისი დახატული ჩრდილები აქვს; მობრუნებისას ფორმის ჩრდილი ემატება
      const k = 1 - clothK * 0.5 * clamp(0.86 - (0.42 + 0.58 * dot), 0, 1), p = cols[i], q = Math.round(k * 24) / 24;
      out[o] = ((p & 0xff000000) | (Math.round((p >> 16 & 255) * q) << 16) | (Math.round((p >> 8 & 255) * q) << 8) | Math.round((p & 255) * q)) >>> 0;
      continue;
    }
    const R = m.ramps[mt], v = (0.4 + 0.6 * dot) * ao[i];
    out[o] = R[clamp(Math.round((v - 0.1) / 0.84 * (R.length - 1)), 0, R.length - 1)];
  }
  // კონტურები: გარე კიდე; შიგნით, სადაც ერთი ნაწილი მეორის წინ დგას (ხელი ტანის წინ, ყბა კისრის წინ, ტანსაცმლის კიდე)
  const lid = m.lid, edge = [], G = m.coarse ? S : 1;
  for (let y = 0; y < RH; y += G) for (let q = 0; q < RW; q += G) {
    const o = y * RW + q, i = idx[o]; if (i < 0) continue;
    const li = lid[i], cloth = li >= 2 && li < 255;
    let hit = 0;
    for (let k = 0; k < 4 && hit < 2; k++) {
      const on = k === 0 ? q > 0 : k === 1 ? q < RW - G : k === 2 ? y > 0 : y < RH - G, p = on ? o + G * (k === 0 ? -1 : k === 1 ? 1 : k === 2 ? -RW : RW) : -1, j = p < 0 ? -1 : idx[p];
      if (j < 0) { hit = 2; break; }
      const lj = lid[j];
      if (cloth && lj < li) hit = 2;                                                   // ტანსაცმლის კიდე
      else if (m.part[i] !== m.part[j] && !joined(m.part[i], m.part[j], y) && zb[p] - zb[o] > (cloth ? 2 : 1.2) && (lj === li || li === 1 && lj === 255)) hit = Math.max(hit, 1); // უკან მდგომი ნაწილი
    }
    if (hit) edge.push(o, hit, i);
  }
  const dark = (p, k) => ((p & 0xff000000) | (Math.round((p >> 16 & 255) * k) << 16) | (Math.round((p >> 8 & 255) * k) << 8) | Math.round((p & 255) * k)) >>> 0;
  for (let e = 0; e < edge.length; e += 3) {
    const o = edge[e], c = edge[e + 1] === 2 ? (m.coarse ? LINE[MAT.CLOTH] : LINE[m.mat[edge[e + 2]]]) : dark(out[o], m.mat[edge[e + 2]] === MAT.CLOTH ? 0.45 : 0.6);
    for (let k = 0; k < G * G; k++) out[o + (k / G | 0) * RW + k % G] = c;
  }
  return out;
}
