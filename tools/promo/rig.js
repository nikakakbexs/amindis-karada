// კაცუნას და ქალუნას მოძრაობა ვიდეოსთვის: საიტის იგივე 3D სხეული და ტანსაცმელი (public/body3d.js, man3d.js) სახსრებით
// მოძრაობს: მხარი, იდაყვი, მაჯა, თეძო, მუხლი, კოჭი, წელი, კისერი. დახატვაც ისეთივეა: იგივე ფერები, შუქი და მუქი კონტური,
// ამიტომ უძრავად მდგომი კაცუნა ზუსტად საიტისას ჰგავს. 1 უჯრა = ნახატის 1 პიქსელი.
import { MW, MH, S, OX, OY, CX, MAT, PART, Cloud, bodyCloud, setFigure, joined, LINE, RAMPS_MAN, RAMPS_WOMAN } from '/body3d.js';
import { buildModel, grid, sideTex } from '/man3d.js';
import { garmentArt, setColors, setMan } from '/pxman.js';

export const COLOR_HEX = { black: '#111111', white: '#ffffff', gray: '#9a9a9a', beige: '#d9c7a7', brown: '#7a5232', navy: '#1d2b4f', blue: '#2f6fd1', lightblue: '#9cc8ec', green: '#3c8a4a', olive: '#7a7a3a',
  red: '#c8302c', burgundy: '#6e1f2c', pink: '#ec9cbc', purple: '#7a4aa8', yellow: '#efcb3a', orange: '#e8833a' }; // app.js COLOR_HEX
setColors(COLOR_HEX);

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };

// ---------- ჩონჩხი ----------
const B = { PELVIS: 0, SPINE: 1, HEAD: 2, UPL: 3, FOL: 4, HAL: 5, UPR: 6, FOR: 7, HAR: 8, THL: 9, SHL: 10, FTL: 11, THR: 12, SHR: 13, FTR: 14, PH: 15 }, NB = 16;
const JOINTS = { // მოსვენებული სახსრები (მარცხენა მხარე, x უარყოფითია); მარჯვენა სარკისებურია
  man: { waist: [0, 62, -1], neck: [0, -3, -3], shoulder: [-21.8, 9.5, -2.2], elbow: [-28.4, 43, -2.3], wrist: [-33.6, 81, 2.2], hip: [-11.2, 85, -1], knee: [-13.8, 139, -0.6], ankle: [-14.8, 193, -0.6], sole: 205.6 },
  woman: { waist: [0, 56, -1], neck: [0, -3, -3], shoulder: [-17, 12, -2], elbow: [-22.3, 42, -2], wrist: [-28.4, 79, 1.6], hip: [-9.8, 84, -1], knee: [-9.4, 138, -0.6], ankle: [-9.8, 193, -0.6], sole: 205.6 },
};
const MID = -0.5; // ნახატის შუა ხაზი

// 3x4 მატრიცები (სტრიქონებად)
const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
function mul(a, b) { // a · b
  const o = new Array(12);
  for (let r = 0; r < 3; r++) { const q = r * 4; for (let c = 0; c < 4; c++) o[q + c] = a[q] * b[c] + a[q + 1] * b[4 + c] + a[q + 2] * b[8 + c] + (c === 3 ? a[q + 3] : 0); }
  return o;
}
const move = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
const D = Math.PI / 180;
const rx = a => { const c = Math.cos(a * D), s = Math.sin(a * D); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; };
const ry = a => { const c = Math.cos(a * D), s = Math.sin(a * D); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; };
const rz = a => { const c = Math.cos(a * D), s = Math.sin(a * D); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; };
const scl = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0];
const about = (p, m) => mul(mul(move(...p), m), move(-p[0], -p[1], -p[2])); // ბრუნვა p წერტილის გარშემო
export const apply = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(v => v / l); };
const frame = (u, h) => { const n = cross(u, h); return [u[0], h[0], n[0], 0, u[1], h[1], n[1], 0, u[2], h[2], n[2], 0]; };
const flip = m => [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0]; // ტრანსპონირებული (მხოლოდ ბრუნვა)
const ortho = (h, u) => unit(sub(h, u.map(v => v * dot3(h, u))));

// ორსახსრიანი კიდური (მხარი-იდაყვი-მაჯა): მაჯა მიდის to წერტილში, იდაყვი იხრება pole მიმართულებით
function limb(P, Q, R, to, pole, hinge) {
  const a = len(sub(Q, P)), b = len(sub(R, Q)), d0 = sub(to, P), d = clamp(len(d0), Math.abs(a - b) + 0.5, a + b - 0.05), l = unit(d0), e = ortho(pole, l);
  const cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  const E = P.map((v, i) => v + a * (l[i] * cosA + e[i] * sinA)), W = P.map((v, i) => v + l[i] * d);
  const h = unit(cross(e, l)), u = unit(sub(E, P)), f = unit(sub(W, E)), u0 = unit(sub(Q, P)), f0 = unit(sub(R, Q)), h0 = [hinge, 0, 0];
  const up = mul(frame(u, h), flip(frame(u0, ortho(h0, u0)))), lo = mul(frame(f, h), flip(frame(f0, ortho(h0, f0))));
  return [mul(move(...P), mul(up, move(-P[0], -P[1], -P[2]))), mul(move(...E), mul(lo, move(-Q[0], -Q[1], -Q[2]))), W, lo];
}

// პოზა -> ძვლების მატრიცები. ყველა მხარე მაყურებლის მხრიდანაა: L = მარცხნივ
// { x, y, z, yaw, pitch, roll, sx, sy, spine:{bend,lean,twist}, head:{nod,tilt,turn}, hips:{lean,twist}, armL:{to,pole,hand:[rx,ry,rz]}, legL:{swing,lift,twist,bend,foot} }
export const REST = Object.fromEntries(Object.entries(JOINTS).map(([k, j]) => [k, { to: j.wrist, pole: [-0.25, 0.1, -1], hand: [0, 0, 0], shrug: 0 }])); // ჩამოშვებული ხელი
export function bonesOf(name, p = {}) {
  const J = JOINTS[name], side = (q, s) => [s * q[0] + MID, q[1], q[2]], M = new Array(NB);
  const feet = [MID, J.sole, 0], sp = p.spine || {}, hd = p.head || {}, hp = p.hips || {};
  let root = mul(move(p.x || 0, p.y || 0, p.z || 0), about(feet, mul(mul(ry(p.yaw || 0), mul(rz(p.roll || 0), rx(p.pitch || 0))), scl(p.sx || 1, p.sy || 1, p.sx || 1))));
  const pelvis = about(side(J.waist, 1).map((v, i) => (i === 1 ? 80 : v)), mul(ry(hp.twist || 0), rz(hp.lean || 0)));
  const legs = {};
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const q = p['leg' + k] || {}, H = side(J.hip, s), K = side(J.knee, s), A = side(J.ankle, s);
    const th = mul(pelvis, about(H, mul(mul(rz(s * (q.lift || 0)), ry(s * (q.twist || 0))), rx(q.swing || 0)))), sh = mul(th, about(K, rx(-(q.bend || 0)))), ft = mul(sh, about(A, rx(q.foot || 0)));
    legs[k] = [th, sh, ft, Math.max(apply(ft, [A[0], J.sole, 14])[1], apply(ft, [A[0], J.sole, -5])[1])];
  }
  if (p.ground !== false) root = mul(root, move(0, J.sole - Math.max(legs.L[3], legs.R[3]), 0)); // ქვედა ტერფი მიწაზე დგას
  M[B.PELVIS] = mul(root, pelvis);
  const W = side(J.waist, 1), spine = mul(pelvis, about(W, mul(mul(ry(sp.twist || 0), rz(sp.lean || 0)), rx(-(sp.bend || 0)))));
  M[B.SPINE] = mul(root, spine);
  M[B.HEAD] = mul(M[B.SPINE], mul(move(hd.x || 0, hd.y || 0, hd.z || 0), about(side(J.neck, 1), mul(mul(ry(hd.turn || 0), rz(hd.tilt || 0)), rx(-(hd.nod || 0))))));
  for (const [k, s, up, fo, ha] of [['L', 1, B.UPL, B.FOL, B.HAL], ['R', -1, B.UPR, B.FOR, B.HAR]]) {
    const q = p['arm' + k] || {}, P = side(J.shoulder, s), Q = side(J.elbow, s), R = side(J.wrist, s);
    const P2 = q.shrug ? [P[0], P[1] - q.shrug, P[2]] : P, pole = q.pole || [-0.25, 0.1, -1], hand = q.hand || [0, 0, 0];
    const [U, F, Wr, lo] = limb(P2, Q.map((v, i) => v + P2[i] - P[i]), R.map((v, i) => v + P2[i] - P[i]), q.to ? [s * q.to[0] + MID, q.to[1], q.to[2]] : R.map((v, i) => v + P2[i] - P[i]), [s * pole[0], pole[1], pole[2]], 1);
    const dn = move(0, P2[1] - P[1], 0);
    M[up] = mul(M[B.SPINE], mul(U, dn)); M[fo] = mul(M[B.SPINE], mul(F, dn));
    M[ha] = mul(M[B.SPINE], mul(move(...Wr), mul(mul(lo, mul(mul(rz(s * hand[2]), ry(s * hand[1])), rx(hand[0]))), move(-R[0], -R[1], -R[2]))));
    const [th, sh, ft] = legs[k]; const t = s > 0 ? [B.THL, B.SHL, B.FTL] : [B.THR, B.SHR, B.FTR];
    M[t[0]] = mul(root, th); M[t[1]] = mul(root, sh); M[t[2]] = mul(root, ft);
  }
  const ph = p.phone || {}, at = apply(M[B.HAL], [side(J.wrist, 1)[0], J.wrist[1] + 9, 3]), [ax, ay, az] = ph.rot || [-24, 0, 0], base = M[B.SPINE];
  const turned = mul([base[0], base[1], base[2], 0, base[4], base[5], base[6], 0, base[8], base[9], base[10], 0], mul(ry(ay), mul(rz(az), rx(ax))));
  M[B.PH] = mul(move(...at), mul(turned, move(...(ph.at || [2, -3, -2.5]))));
  M.J = J; return M;
}

// ---------- მოდელი: სხეული + ტანსაცმელი ----------
const bodies = {};
async function body(name) {
  if (bodies[name]) return bodies[name];
  const im = new Image(); im.src = name === 'woman' ? '/man/w-body.png' : '/man/body.png'; await im.decode();
  return (bodies[name] = grid(im));
}
// ნივთების სია (საიტის ნივთის ველებით) -> ჩაცმული მოდელი, რომელსაც სახსრები აქვს
export async function makeModel(name, items, { phone = false } = {}) {
  const art = await body(name); setMan(name); setFigure(name); bodyCloud(art);
  const arts = [];
  for (const it of items) { const a = await garmentArt(it); if (a) arts.push(a); }
  const ORD = { shoes: 1, bottom: 2, dress: 3, top: 3, outer: 4 }; arts.sort((a, b) => ORD[a.cat] - ORD[b.cat]);
  setMan(name); setFigure(name); // ხატვის დროს სხვა მოდელი შეიძლებოდა ჩართულიყო
  const gs = arts.map(a => {
    const rect = { x: a.x + OX, y: a.y + OY, w: a.w, h: a.h };
    return { front: grid(a.cv, rect), back: grid(a.back || a.cv, rect), cat: a.cat, open: a.open, hood: a.hood, fur: a.fur, quilt: a.quilt, skirt: a.skirt, side: a.side && sideTex(a.side), closed: a.closed, mid: a.mid };
  });
  const bare = bodyCloud(art), cl = new Cloud(400000); cl.append(gs.length ? buildModel(gs) : bare);
  caps(cl); const n0 = cl.n; PY = []; if (phone) phoneBox(cl);
  const m = rigged(name, cl, gs, arts); PY.forEach((y, i) => { m.Y[n0 + i] = y; });
  return m;
}

const GONE = 99, PHONE = 14; // GONE: წერტილი, რომელიც არ იხატება

// საიტზე კაცუნა ხელებს არ სწევს, ამიტომ თითების ბოლო, კეფა და ძირი ღია მილებია. აქ მათ თავსახური ემატება
function caps(cl) {
  const f = cl.f, ends = new Map();
  for (let i = 0; i < cl.n; i++) {
    const p = cl.part[i], down = p === PART.ARM_L || p === PART.ARM_R || (p >= PART.FOOT_L && p <= PART.FOOT_R); if ((!down && p !== PART.HAIR) || (p <= PART.ARM_R && cl.lid[i] !== 1)) continue;
    const k = p * 256 + cl.lid[i], e = ends.get(k), r = cl.row[i];
    if (!e || (down ? r > e.r : r < e.r)) ends.set(k, { r, down, list: [i] }); else if (r === e.r) e.list.push(i);
  }
  for (const { r, down, list } of ends.values()) {
    let X = 0, Z = 0; for (const i of list) { X += f.x[i]; Z += f.z[i]; } X /= list.length; Z /= list.length;
    for (let q = 0.94; q > 0; q -= 0.07) for (const i of list) cl.push(r, X + (f.x[i] - X) * q, Z + (f.z[i] - Z) * q, 0, down ? 1 : -1, 0, cl.mat[i], cl.part[i], cl.lid[i], true, down ? 0.92 : f.ao[i], cl.mat[i] === MAT.CLOTH ? cl.c2[i] : 0, cl.c2[i], f.bias[i]);
  }
}
// ტელეფონი მარცხენა ხელში: ცენტრი (0,0,0), ეკრანი მისკენ (-z), ზურგი მაყურებლისკენ. ადგილს და დახრას პოზა აძლევს (phone)
function phoneBox(cl) {
  const T = 1, W = 6, H = 12, rim = rgba(150, 172, 184), back = rgba(236, 240, 242);
  const put = (x, y, z, n, c) => { cl.push(0, x, z, n[0], n[1], n[2], MAT.CLOTH, PHONE, 254, true, 1, c, c); PY.push(y); };
  for (let y = -H; y <= H; y += 0.45) for (let x = -W; x <= W; x += 0.45) {
    if (Math.abs(x) > W - 0.8 && Math.abs(y) > H - 0.8) continue;
    const edge = Math.abs(x) > W - 0.9 || Math.abs(y) > H - 0.9, lens = Math.hypot(x - 3, y + 8.6) < 1.7 || Math.hypot(x - 3, y + 4.8) < 1.4;
    put(x, y, T, [0, 0, 1], edge ? rim : lens ? rgba(52, 66, 82) : back);
    put(x, y, -T, [0, 0, -1], edge ? rgba(26, 24, 34) : y < -5 ? rgba(150, 206, 240) : y < 5 ? rgba(236, 246, 252) : rgba(47, 72, 88));
  }
  for (let z = -T; z <= T; z += 0.4) { for (let y = -H + 0.7; y <= H - 0.7; y += 0.45) for (const g of [-1, 1]) put(g * W, y, z, [g, 0, 0], rim); for (let x = -W + 0.7; x <= W - 0.7; x += 0.45) for (const g of [-1, 1]) put(x, g * H, z, [0, g, 0], rim); }
}
let PY = [];
function rigged(name, cl, gs, arts) {
  const n = cl.n, f = cl.f, b0 = new Uint8Array(n), b1 = new Uint8Array(n), w1 = new Float32Array(n), Y = new Float32Array(n), art = new Int32Array(n), part = cl.part.slice(0, n), J = JOINTS[name];
  const [ky, ay] = [J.knee[1], J.ankle[1]];
  const top = gs.some(g => (g.cat === 'top' || g.cat === 'dress') && !g.open), bot = gs.find(g => g.cat === 'bottom' || g.skirt); // ქსოვილის ქვეშ სხეული არ იხატება (მოძრაობისას გამოჩნდებოდა)
  let hem = 0; if (bot) for (let y = 0; y < MH; y++) if (bot.front[y * MW + Math.floor(CX + J.knee[0] + MID)] >>> 24 > 127) hem = y - OY;
  const over = gs.find(g => g.cat === 'top' && !g.open); let topHem = 0; if (over) for (let y = 0; y < MH; y++) if (over.front[y * MW + Math.floor(CX + MID + 8)] >>> 24 > 127) topHem = y - OY;
  for (let i = 0; i < n; i++) {
    const y = Y[i] = (cl.row[i] + 0.5) / S - OY, x = f.x[i] - MID, p = part[i], lid = cl.lid[i], g = lid >= 2 && lid < 255 ? gs[lid - 2] : null;
    art[i] = Math.floor(cl.row[i] / S) * MW + clamp(Math.floor(f.x[i] + CX), 0, MW - 1);
    const L = x < 0, [T, SH, FT] = L ? [B.THL, B.SHL, B.FTL] : [B.THR, B.SHR, B.FTR], [U, F, H] = L ? [B.UPL, B.FOL, B.HAL] : [B.UPR, B.FOR, B.HAR];
    const set = (a, b, w) => { b0[i] = a; b1[i] = b; w1[i] = w; };
    const leg = () => { if (y > ay - 6 && p >= PART.FOOT_L && p <= PART.FOOT_R) set(SH, FT, smooth(ay - 5, ay + 1, y)); else set(T, SH, smooth(ky - 8, ky + 8, y)); };
    if (lid === 1 && ((p === PART.TORSO && ((top && y > 11 && y < 64) || (bot && y > 63))) || (p >= PART.LEG_L && p <= PART.LEG_R && y < hem - 1.5))) { part[i] = GONE; continue; }
    if (topHem && g && g.cat === 'bottom' && y < topHem - 5) { part[i] = GONE; continue; } // შარვლის წელი მაისურის ქვეშაა
    if (p === PHONE) set(B.PH, B.PH, 0);
    else if (p === PART.HEAD || p === PART.EAR || p === PART.HAIR) set(B.HEAD, B.HEAD, 0);
    else if (p === PART.LOCK) set(B.HEAD, B.SPINE, smooth(-8, 10, y));
    else if (p === PART.BACK) set(B.HEAD, B.SPINE, smooth(-8, 8, y));
    else if (p === PART.NECK) set(B.HEAD, B.SPINE, smooth(-12, 0, y));
    else if ((p === PART.ARM_L || p === PART.ARM_R) && !(g && g.skirt && y > 33)) { // კაბის სახელო მოკლეა: ქვემოთ უკვე წელია
      const sh = J.shoulder[1], el = J.elbow[1], wr = J.wrist[1], [U2, F2, H2] = p === PART.ARM_L ? [B.UPL, B.FOL, B.HAL] : [B.UPR, B.FOR, B.HAR];
      if (y < sh + 14) set(B.SPINE, U2, smooth(sh - 7, sh + 9, y)); else if (y < el + 12) set(U2, F2, smooth(el - 5, el + 5, y)); else set(F2, H2, smooth(wr - 3, wr + 3, y));
    } else if (g && g.skirt && p !== PART.TORSO && y > 33) { set(B.PELVIS, B.PELVIS, 0); part[i] = GONE; }
    else if (p >= PART.LEG_L && p <= PART.FOOT_R) { if (y < 100) set(B.PELVIS, T, smooth(79, 95, y)); else leg(); }
    else if (g && g.cat === 'bottom' && !g.skirt) { // შარვლის ტოტები ცალ-ცალკე მოძრაობს
      if (y < 100) set(B.PELVIS, T, smooth(79, 95, y)); else leg();
      if (y > 88) part[i] = L ? PART.LEG_L : PART.LEG_R;
    } else if (y > 78) set(B.PELVIS, T, (g && g.skirt ? 0.75 : 0.6) * smooth(80, 118, y) * smooth(1, 13, Math.abs(x))); // კალთა, პალტოს ბოლო
    else set(B.SPINE, B.PELVIS, smooth(J.waist[1] - 14, J.waist[1] + 14, y));
  }
  cuffs(cl, part, Y, n);
  return { name, cl, n, b0, b1, w1, Y, art, part, gs, arts, ramps: name === 'woman' ? RAMPS_WOMAN : RAMPS_MAN, props: [] };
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

// ---------- სახის გამომეტყველება ----------
// ნახატის პიქსელების პატარა ცვლილება თვალებთან, წარბებთან და პირთან; სახე და მისი ხასიათი იგივე რჩება.
// ასოები: k წამწამი/წარბი, w თვალის თეთრი, i თვალის ფერი, p გუგა, m ტუჩის ხაზი, l ქვედა ტუჩი, d პირის შიგნით, t კბილი, g კბილებს შორის, r ენა, . უცვლელი, 1..5 კანის ტონი, v ცრემლი
const INK = { man: { k: [30, 20, 18], b: [78, 52, 36], w: [250, 250, 248], i: [84, 56, 38], p: [22, 18, 24], m: [146, 74, 70], l: [190, 108, 98], d: [70, 26, 34], t: [250, 246, 238], g: [186, 172, 168], r: [206, 96, 96], v: [150, 214, 250] },
  woman: { k: [32, 20, 26], b: [74, 40, 30], w: [250, 250, 248], i: [106, 146, 90], p: [22, 18, 24], m: [146, 46, 62], l: [226, 116, 126], d: [92, 26, 40], t: [252, 248, 242], g: [196, 176, 176], r: [220, 104, 110], v: [150, 214, 250] } };
const PALC = t => (0x01000000 | t) >>> 0; // კანის ტონი პალიტრიდან (შუქს მიჰყვება)
// ნახატზე წარწერილი პიქსელები: { ნახატის ინდექსი: ფერის კოდი }
function stamp(map, name, x0, y0, rows) {
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.' || ch === ' ') return;
    const o = (y0 + y) * MW + x0 + x, c = INK[name][ch];
    map.set(o, c ? ((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0 : PALC(+ch));
  }));
}
// კაცის სახე: მარცხენა თვალი სვეტები 34-37, მარჯვენა 48-52, რიგები 18-21; წარბები 14-16; პირი 39-47, რიგები 29-34 (body.png-ის კოორდინატები)
const EYES = {
  man: {
    open: null,
    left: [[34, 20, ['kiww']], [34, 21, ['3piw']], [48, 20, ['iiwwk']], [48, 21, ['3piw.']]],
    right: [[34, 20, ['kwwi']], [34, 21, ['3wip']], [48, 20, ['wwwik']], [48, 21, ['3wip.']]],
    down: [[34, 20, ['kwww']], [34, 21, ['3ipi']], [48, 20, ['wwwwk']], [48, 21, ['3ipi.']]],
    shut: [[34, 19, ['.333']], [34, 20, ['.333']], [34, 21, ['3kkk']], [48, 19, ['.333']], [48, 20, ['33332']], [48, 21, ['.kkk.']]],
    wide: [[34, 18, ['.kkk']], [34, 19, ['kwww']], [34, 20, ['kwpw']], [34, 21, ['kwww']], [34, 22, ['.333']], [48, 18, ['.kkk.']], [48, 19, ['wwwwk']], [48, 20, ['wwpwk']], [48, 21, ['wwwwk']], [48, 22, ['.333.']]],
    happy: [[34, 19, ['.kkk']], [34, 20, ['k333']], [34, 21, ['.333']], [48, 19, ['.kkk.']], [48, 20, ['k333k']], [48, 21, ['.333.']]],
    squeeze: [[34, 19, ['kk33']], [34, 20, ['33kk']], [34, 21, ['kk33']], [48, 19, ['333kk']], [48, 20, ['3kk33']], [48, 21, ['333kk']]],
    sleepy: [[34, 19, ['.333']], [34, 20, ['kkkk']], [48, 19, ['.333']], [48, 20, ['.kkkk']]],
    wink: [[48, 19, ['.kkk.']], [48, 20, ['k333k']], [48, 21, ['.333.']]],
  },
  woman: {
    open: null,
    shut: [[34, 18, ['.3333.']], [34, 19, ['.4444.']], [34, 20, ['kkkkk.']], [34, 21, ['.4444.']], [47, 18, ['.3333.']], [47, 19, ['.3333.']], [47, 20, ['.kkkkk']], [47, 21, ['.3333.']]],
    happy: [[34, 18, ['.kkkk.']], [34, 19, ['k4444k']], [34, 20, ['.4444.']], [34, 21, ['.4444.']], [47, 18, ['.kkkk.']], [47, 19, ['k3333k']], [47, 20, ['.3333.']], [47, 21, ['.3333.']]],
  },
};
const BROWS = {
  man: { normal: null,
    worry: [[33, 15, ['.4444.']], [33, 16, ['444444']], [36, 14, ['bb']], [34, 15, ['.bb']], [33, 16, ['bb']], [48, 15, ['......']], [48, 15, ['33333']], [48, 16, ['333333']], [49, 14, ['bb']], [50, 15, ['bb']], [52, 16, ['bb']]],
    up: [[33, 15, ['444444']], [33, 16, ['444444']], [34, 14, ['bbbb']], [33, 15, ['b....b']], [48, 15, ['33333']], [48, 16, ['333333']], [48, 14, ['bbbbb']], [48, 15, ['b....b']]] },
  woman: { normal: null },
};
const MOUTHS = {
  man: { normal: null,
    smile: [[39, 30, ['m.......m']], [39, 31, ['3mmmmmmm3']], [39, 32, ['.3lllll3.']]],
    grin: [[38, 29, ['m.........m']], [38, 30, ['.mmmmmmmmm.']], [38, 31, ['.3ttttttt3.']], [38, 32, ['..3dtttd3..']], [38, 33, ['...3lll3...']]],
    sad: [[39, 31, ['33mmmmm33']], [39, 32, ['3m33333m3']], [39, 33, ['..3333...']]],
    flat: [[39, 31, ['3mmmmmmm3']], [39, 32, ['.33lll33.']]],
    o: [[39, 29, ['...mmm...']], [39, 30, ['..mdddm..']], [39, 31, ['33mdddm33']], [39, 32, ['.3mdddm3.']], [39, 33, ['..3lll3..']]],
    shout: [[39, 28, ['..mmmmm..']], [39, 29, ['.mtttttm.']], [39, 30, ['.mdddddm.']], [39, 31, ['3mdddddm3']], [39, 32, ['.mdrrrdm.']], [39, 33, ['..mrrrm..']], [39, 34, ['...lll...']]],
    chatter0: [[39, 29, ['.mmmmmmm.']], [39, 30, ['mtgtgtgtm']], [39, 31, ['mgtgtgtgm']], [39, 32, ['.mmmmmmm.']], [39, 33, ['...lll...']]],
    chatter1: [[39, 29, ['.mmmmmmm.']], [39, 30, ['mtgtgtgtm']], [39, 31, ['mdddddddm']], [39, 32, ['mgtgtgtgm']], [39, 33, ['.mmmmmmm.']]] },
  woman: { normal: null,
    smile: [[39, 29, ['m.......m']], [39, 30, ['.mmmmmmm.']], [39, 31, ['..mllllm.']], [39, 32, ['...lll...']]],
    grin: [[39, 29, ['m.......m']], [39, 30, ['.mmmmmmm.']], [39, 31, ['..ttttt..']], [39, 32, ['...lll...']]] },
};
const faceCache = new Map();
export function face(name, { eyes = 'open', brows = 'normal', mouth = 'normal' } = {}) {
  const key = [name, eyes, brows, mouth].join();
  if (faceCache.has(key)) return faceCache.get(key);
  const m = new Map();
  for (const [tab, k] of [[BROWS, brows], [EYES, eyes], [MOUTHS, mouth]]) { const list = tab[name][k]; if (list === undefined) throw new Error(`სახე არ არის: ${name} ${k}`); for (const [x, y, rows] of list || []) stamp(m, name, x, y, rows); }
  faceCache.set(key, m); return m;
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
// კანის ფერები [r,g,b] მუქიდან ღიამდე (თითებისთვის ტელეფონის კადრში); cold: სიცივე 0..1
export const skinRamp = (cold = 0) => Array.from(RAMPS_MAN[MAT.SKIN], v => (cold ? freeze(v, cold, 0) : v)).map(v => [v & 255, v >> 8 & 255, v >> 16 & 255]);
const dark = (v, k) => rgba((v & 255) * k, (v >> 8 & 255) * k, (v >> 16 & 255) * k);
const SNOW = [rgba(172, 194, 222), rgba(206, 222, 240), rgba(236, 244, 252), rgba(255, 255, 255)];

const NB8 = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
export class Stage { // ფიგურის ტილო უჯრებში: w x h; ox, oy = სად არის (0, ძირი) წერტილი
  constructor(w, h) {
    this.w = w; this.h = h; const n = w * h;
    this.z = new Float32Array(n); this.zn = new Float32Array(n); this.d = new Float32Array(n); this.idx = new Int32Array(n); this.cnt = new Uint8Array(n); this.own = new Uint8Array(n);
    this.cv = new OffscreenCanvas(w, h); this.ctx = this.cv.getContext('2d'); this.img = this.ctx.createImageData(w, h); this.out = new Uint32Array(this.img.data.buffer);
  }
  // figs: [{ model, pose, face, x, y, k (ზომა), cold, snow, hide }]; ყველა ერთ სიღრმეში იხატება
  draw(figs) {
    const { w, h, z, d, idx, cnt, own, out } = this;
    z.fill(-1e9); idx.fill(-1); out.fill(0); cnt.fill(0);
    const F = figs.map((q, fi) => this.place(q, fi));
    for (const q of F) this.splat(q, true);
    d.fill(1e9);
    F.forEach((q, fi) => this.splat(q, false, fi));
    for (let o = 0; o < idx.length; o++) if (idx[o] >= 0 && cnt[o] < 2) idx[o] = -1; // ნახევრად ცარიელი უჯრა კიდეზე
    this.patch(); this.patch();
    this.shade(F); this.lines(F);
    this.ctx.putImageData(this.img, 0, 0);
    return this.cv;
  }
  // წერტილებს შორის დარჩენილი ღრეჩოები: ცარიელი უჯრა, ან უჯრა, საიდანაც წინა ზედაპირის მიღმა უკანა ჩანს
  patch() {
    const { w, h, z, idx, own } = this, todo = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const o = y * w + x, e = idx[o] < 0; let n = 0, best = -1, near = 1e9;
      const side = [0, 0, 0, 0];
      for (let k = 0; k < 8; k++) {
        const p = o + NB8[k][0] + NB8[k][1] * w; if (idx[p] < 0 || (!e && z[p] < z[o] + 3.5)) continue;
        n++; if (k < 4) { side[k] = 1; if (z[p] < near) { near = z[p]; best = p; } }
      }
      if (best >= 0 && (n >= 6 || (e && ((side[0] && side[1]) || (side[2] && side[3])) && n >= 4))) todo.push(o, best);
    }
    for (let i = 0; i < todo.length; i += 2) { const o = todo[i], p = todo[i + 1]; idx[o] = idx[p]; own[o] = own[p]; z[o] = z[p]; }
  }
  place(q, fi) {
    const { model: m, pose = {}, x = this.w / 2, y = this.h - 8, k = 1 } = q, M = bonesOf(m.name, pose), n = m.n, f = m.cl.f;
    const buf = (m.buf ||= [])[fi] ||= new Float32Array(n * 6);
    const hy = Math.atan2(M[B.HEAD][2], M[B.HEAD][10]), hc = Math.max(0, Math.cos(hy)), nb = Math.cos(hy) > 0 ? Math.max(0, 1 - Math.abs(Math.sin(hy)) * 3) : 0;
    for (let i = 0; i < n; i++) {
      const a = M[m.b0[i]], b = M[m.b1[i]], w = m.w1[i], v = 1 - w, X = f.x[i], Y = m.Y[i], Z = f.z[i], nx = f.nx[i], ny = f.ny[i], nz = f.nz[i], o = i * 6;
      let px = a[0] * X + a[1] * Y + a[2] * Z + a[3], py = a[4] * X + a[5] * Y + a[6] * Z + a[7], pz = a[8] * X + a[9] * Y + a[10] * Z + a[11];
      let qx = a[0] * nx + a[1] * ny + a[2] * nz, qy = a[4] * nx + a[5] * ny + a[6] * nz, qz = a[8] * nx + a[9] * ny + a[10] * nz;
      if (w > 0) {
        px = px * v + (b[0] * X + b[1] * Y + b[2] * Z + b[3]) * w; py = py * v + (b[4] * X + b[5] * Y + b[6] * Z + b[7]) * w; pz = pz * v + (b[8] * X + b[9] * Y + b[10] * Z + b[11]) * w;
        qx = qx * v + (b[0] * nx + b[1] * ny + b[2] * nz) * w; qy = qy * v + (b[4] * nx + b[5] * ny + b[6] * nz) * w; qz = qz * v + (b[8] * nx + b[9] * ny + b[10] * nz) * w;
      }
      const L = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1, bias = f.bias[i] * (m.cl.lid[i] === 255 ? hc : m.part[i] === PART.NECK ? nb : 1);
      buf[o] = x + (px + 0.5) * k; buf[o + 1] = y + (py - 206) * k; buf[o + 2] = pz * k + bias + (q.z || 0); buf[o + 3] = qx / L; buf[o + 4] = qy / L; buf[o + 5] = qz / L;
    }
    // რამდენად მობრუნებულია თითო ძვალი: ნახატის წინა ფერი თუ გვერდის ფერი
    const turn = M.map(a => { const s = Math.hypot(a[2], a[10]) || 1; return a[10] > 0 ? Math.abs(a[2]) / s : 1; }), tilt = M.map(a => Math.sqrt(Math.max(0, 1 - (a[10] / Math.hypot(a[2], a[6], a[10])) ** 2)));
    const rel = M.map((a, i) => { if (i < 3) return 0; const s = M[i >= 9 ? B.PELVIS : B.SPINE]; return Math.acos(clamp((a[0] * s[0] + a[4] * s[4] + a[8] * s[8] + a[1] * s[1] + a[5] * s[5] + a[9] * s[9] + a[2] * s[2] + a[6] * s[6] + a[10] * s[10] - 1) / 2, -1, 1)) / D; });
    return { ...q, m, buf, M, turn, tilt, rel };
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
        v = m.part[i] === PHONE ? cl.c[i] : dark(c, g);
      } else {
        let R = m.ramps[mt], n = R.length - 1, t = ((0.4 + 0.6 * dot) * f.ao[i] - 0.1) / 0.84 * n; v = 0;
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
      }
      if (q.snow) { // თოვლი ზემოთ მიმართულ ადგილებზე
        const x = o % w, y = o / w | 0, up = -ny + (hash(x >> 1, y >> 1, 3) - 0.5) * 0.35;
        if (up > 1.02 - q.snow * 0.62 && nz > -0.75) v = SNOW[clamp(Math.floor((dot + 0.35) * 2.6 + hash(x, y) * 0.7), 0, 3)];
      }
      if (q.light) v = tint(v, q.light, q.light[3]);
      out[o] = v;
    }
  }
  lines(F) { // კონტურები, როგორც საიტზე (body3d.js render): გარე კიდე მუქი; შიგნით, სადაც ერთი ნაწილი მეორის წინაა
    const { w, h, idx, own, z, out } = this, edge = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = y * w + x, i = idx[o]; if (i < 0) continue;
      const { m, turn, rel } = F[own[o]], cl = m.cl, li = cl.lid[i], pi = m.part[i], cloth = li >= 2 && li < 255, bone = m.w1[i] > 0.5 ? m.b1[i] : m.b0[i];
      let hit = 0;
      for (let k = 0; k < 4 && hit < 2; k++) {
        const on = k === 0 ? x > 0 : k === 1 ? x < w - 1 : k === 2 ? y > 0 : y < h - 1, p = on ? o + (k === 0 ? -1 : k === 1 ? 1 : k === 2 ? -w : w) : -1, j = p < 0 ? i : idx[p];
        if (p < 0) continue;
        if (j < 0) { hit = 2; break; }
        if (own[p] !== own[o]) { if (z[p] > z[o]) hit = 2; continue; }
        const lj = cl.lid[j], pj = m.part[j], gap = z[p] - z[o];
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
    for (let e = 0; e < edge.length; e += 3) { const o = edge[e]; out[o] = edge[e + 1] === 2 ? LINE : dark(out[o], F[own[o]].m.cl.mat[edge[e + 2]] === MAT.CLOTH ? 0.45 : 0.6); }
  }
}
