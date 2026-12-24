// ჩონჩხი: სახსრები, მატრიცები და პოზის გადათარგმნა ძვლების მდებარეობად. კოორდინატები საიტის სხეულისაა (public/body3d.js), უჯრებში.
export const B = { PELVIS: 0, SPINE: 1, HEAD: 2, UPL: 3, FOL: 4, HAL: 5, UPR: 6, FOR: 7, HAR: 8, THL: 9, SHL: 10, FTL: 11, THR: 12, SHR: 13, FTR: 14, PH: 15, TAIL: 16, POM: 17, FL: 18, FR: 28, TIP: 38 }; // FL, FR: თითები (5 თითი x 2 სახსარი); TAIL, TIP: შარფის ბოლო; POM: ქუდის ბურთულა
export const NB = 39;
export const JOINTS = { // მოსვენებული სახსრები (მარცხენა მხარე, x უარყოფითია); მარჯვენა სარკისებურია
  man: { waist: [0, 62, -1], neck: [0, -3, -3], shoulder: [-21.8, 9.5, -2.2], elbow: [-28.4, 43, -2.3], wrist: [-33.6, 81, 2.2], hip: [-11.2, 85, -1], knee: [-13.8, 139, -0.6], ankle: [-14.8, 193, -0.6], sole: 205.6 },
  woman: { waist: [0, 56, -1], neck: [0, -3, -3], shoulder: [-17, 12, -2], elbow: [-22.3, 42, -2], wrist: [-28.4, 79, 1.6], hip: [-9.8, 84, -1], knee: [-9.4, 138, -0.6], ankle: [-9.8, 193, -0.6], sole: 205.6 },
};
// მტევანი: ხელისგული ტანისკენ იყურება, ცერი წინ არის. knuckle: [y, z] საჩვენებლიდან ნეკამდე, len: ორი ფალანგი, r: სისქე
export const HANDS = {
  man: { x: -33.7, y: 79.5, knuckle: [[91.2, 6.5], [92.2, 3.9], [91.8, 1.3], [90.4, -1.2]], len: [[5.4, 5], [6, 5.4], [5.6, 5], [4.4, 4.2]], r: [1.42, 1.46, 1.4, 1.24], thumb: { at: [84, 6.2], len: [5.6, 4.4], r: 1.72 } },
  woman: { x: -28.5, y: 78, knuckle: [[88.4, 5], [89.3, 3], [89, 1], [87.8, -0.9]], len: [[4.9, 4.6], [5.4, 5], [5, 4.6], [4, 3.8]], r: [1.1, 1.14, 1.1, 1], thumb: { at: [82, 4.6], len: [4.8, 3.8], r: 1.32 } },
};
export const MID = -0.5; // ნახატის შუა ხაზი

// 3x4 მატრიცები (სტრიქონებად)
export function mul(a, b) { // a · b
  const o = new Array(12);
  for (let r = 0; r < 3; r++) { const q = r * 4; for (let c = 0; c < 4; c++) o[q + c] = a[q] * b[c] + a[q + 1] * b[4 + c] + a[q + 2] * b[8 + c] + (c === 3 ? a[q + 3] : 0); }
  return o;
}
export const move = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
export const D = Math.PI / 180;
export const rx = a => { const c = Math.cos(a * D), s = Math.sin(a * D); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; };
export const ry = a => { const c = Math.cos(a * D), s = Math.sin(a * D); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; };
export const rz = a => { const c = Math.cos(a * D), s = Math.sin(a * D); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; };
const scl = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0];
const about = (p, m) => mul(mul(move(...p), m), move(-p[0], -p[1], -p[2])); // ბრუნვა p წერტილის გარშემო
export const apply = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(...a);
export const unit = a => { const l = len(a) || 1; return a.map(v => v / l); };
const frame = (u, h) => { const n = cross(u, h); return [u[0], h[0], n[0], 0, u[1], h[1], n[1], 0, u[2], h[2], n[2], 0]; };
const flip = m => [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0]; // ტრანსპონირებული (მხოლოდ ბრუნვა)
const ortho = (h, u) => unit(sub(h, u.map(v => v * dot3(h, u))));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, k) => a + (b - a) * k;
// ორ მობრუნებას შორის (k: 0..1)
function between(a, b, k) {
  if (k <= 0) return a; if (k >= 1) return b;
  const col = i => unit([0, 1, 2].map(r => mix(a[r * 4 + i], b[r * 4 + i], k))), u = col(0);
  return frame(u, ortho(col(1), u));
}

// ორსახსრიანი კიდური (მხარი-იდაყვი-მაჯა): მაჯა მიდის to წერტილში, იდაყვი იხრება pole მიმართულებით
function limb(P, Q, R, to, pole, hinge) {
  const a = len(sub(Q, P)), b = len(sub(R, Q)), d0 = sub(to, P), d = clamp(len(d0), Math.abs(a - b) + 0.5, a + b - 0.05), l = unit(d0), e = ortho(pole, l);
  const cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  const E = P.map((v, i) => v + a * (l[i] * cosA + e[i] * sinA)), W = P.map((v, i) => v + l[i] * d);
  const h = unit(cross(e, l)), u = unit(sub(E, P)), f = unit(sub(W, E)), u0 = unit(sub(Q, P)), f0 = unit(sub(R, Q)), h0 = [hinge, 0, 0];
  const up = mul(frame(u, h), flip(frame(u0, ortho(h0, u0)))), lo = mul(frame(f, h), flip(frame(f0, ortho(h0, f0))));
  return [mul(move(...P), mul(up, move(-P[0], -P[1], -P[2]))), mul(move(...E), mul(lo, move(-Q[0], -Q[1], -Q[2]))), W, lo];
}

// თითები: [საჩვენებელი, შუა, არათითი, ნეკი, ცერი, გაშლა]; 0 = გაშლილი, 1 = მოხრილი (მუშტი). ცერი 0 = განზე, 1 = მუჭში
export const GRIP = { relax: [0.2, 0.26, 0.32, 0.38, 0.42, 0.1], open: [0, 0, 0, 0.04, 0.05, 1], flat: [0.03, 0.03, 0.03, 0.05, 0.35, 0.12], fist: [1, 1, 1, 1, 1, 0], hold: [0.55, 0.55, 0.55, 0.55, 0.6, 0.1], point: [0.04, 1, 1, 1, 1, 0], thumb: [1, 1, 1, 1, -0.3, 0], phone: [0.42, 0.44, 0.46, 0.48, 0.2, 0.3], claw: [0.4, 0.4, 0.42, 0.45, 0.4, 0.7] };
function fingers(M, ha, base, s, H, f) {
  const x = s * H.x + MID;
  H.knuckle.forEach(([y, z], j) => {
    const c = f[j], one = mul(ha, about([x, y, z], mul(rx((1.5 - j) * (3 + 9 * f[5]) * (1 - clamp(c, 0, 1))), rz(-s * c * 84))));
    M[base + j * 2] = one; M[base + j * 2 + 1] = mul(one, about([x, y + H.len[j][0], z], rz(-s * c * 98)));
  });
  const [ty, tz] = H.thumb.at, t = f[4], one = mul(ha, about([x, ty, tz], mul(rz(-s * mix(8, 58, t)), rx(mix(58, 14, t)))));
  M[base + 8] = one; M[base + 9] = mul(one, about([x, ty + H.thumb.len[0], tz], mul(rz(-s * mix(2, 40, clamp(t, 0, 1))), rx(mix(-14, -6, t)))));
}

// პოზა -> ძვლების მატრიცები. ყველა მხარე მაყურებლის მხრიდანაა: L = მარცხნივ
// { x, y, z, yaw, pitch, roll, sx, sy, spine:{bend,lean,twist}, head:{nod,tilt,turn}, hips:{lean,twist}, legL:{swing,lift,twist,bend,foot}, tail:[x, z, y, x2, z2] შარფის ბოლო (x > 0: წინ იწევა; ბოლო ორი: ქვედა ნახევარი), pom:[x, z] ქუდის ბურთულა,
//   armL:{to, pole, hand:[rx,ry,rz] მაჯის მოხრა, aim:{dir, palm} საით იყურება თითები და ხელისგული, k: რამდენად, f: თითები} }
export const REST = Object.fromEntries(Object.entries(JOINTS).map(([k, j]) => [k, { to: j.wrist, pole: [-0.25, 0.1, -1], hand: [0, 0, 0], shrug: 0, k: 0, f: GRIP.relax }])); // ჩამოშვებული ხელი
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
  const [tx = 0, tz = 0, ty = 0, ux = 0, uz = 0] = p.tail || [], [px = 0, pz = 0] = p.pom || [];
  M[B.TAIL] = mul(M[B.SPINE], about([MID + 7, 4, 12], mul(rx(tx), mul(rz(tz), ry(ty))))); M[B.TIP] = mul(M[B.TAIL], about([MID + 7.6, 24, 14], mul(rx(ux), rz(uz)))); M[B.POM] = mul(M[B.HEAD], about([MID, -47, -2], mul(rx(px), rz(pz))));
  for (const [k, s, up, fo, ha, fi] of [['L', 1, B.UPL, B.FOL, B.HAL, B.FL], ['R', -1, B.UPR, B.FOR, B.HAR, B.FR]]) {
    const q = p['arm' + k] || {}, P = side(J.shoulder, s), Q = side(J.elbow, s), R = side(J.wrist, s);
    const P2 = q.shrug ? [P[0], P[1] - q.shrug, P[2]] : P, pole = q.pole || [-0.25, 0.1, -1], hand = q.hand || [0, 0, 0];
    const [U, F, Wr, lo] = limb(P2, Q.map((v, i) => v + P2[i] - P[i]), R.map((v, i) => v + P2[i] - P[i]), q.to ? [s * q.to[0] + MID, q.to[1], q.to[2]] : R.map((v, i) => v + P2[i] - P[i]), [s * pole[0], pole[1], pole[2]], 1);
    const dn = move(0, P2[1] - P[1], 0);
    M[up] = mul(M[B.SPINE], mul(U, dn)); M[fo] = mul(M[B.SPINE], mul(F, dn));
    let turn = mul(lo, mul(mul(rz(s * hand[2]), ry(s * hand[1])), rx(hand[0])));
    if (q.k && q.aim) { const m = v => [s * v[0], v[1], v[2]], u = unit(m(q.aim.dir)), u0 = [0, 1, 0]; turn = between(turn, mul(frame(u, ortho(m(q.aim.palm), u)), flip(frame(u0, [s, 0, 0]))), q.k); }
    M[ha] = mul(M[B.SPINE], mul(move(...Wr), mul(turn, move(-R[0], -R[1], -R[2]))));
    fingers(M, M[ha], fi, s, HANDS[name], q.f || GRIP.relax);
    const [th, sh, ft] = legs[k]; const t = s > 0 ? [B.THL, B.SHL, B.FTL] : [B.THR, B.SHR, B.FTR];
    M[t[0]] = mul(root, th); M[t[1]] = mul(root, sh); M[t[2]] = mul(root, ft);
  }
  const ph = p.phone || {}, at = apply(M[B.HAL], [side(J.wrist, 1)[0], J.wrist[1] + 9, 3]), [ax, ay, az] = ph.rot || [-24, 0, 0], base = M[B.SPINE];
  const turned = mul([base[0], base[1], base[2], 0, base[4], base[5], base[6], 0, base[8], base[9], base[10], 0], mul(ry(ay), mul(rz(az), rx(ax))));
  M[B.PH] = mul(move(...at), mul(turned, move(...(ph.at || [2, -3, -2.5]))));
  return M;
}
