// პოზები და მათ შორის მოძრაობა. პოზის აღწერა bones.js-შია (bonesOf); L = მაყურებლის მარცხნივ, კუთხეები გრადუსებში. კადრები 30-ია წამში (წილადიც შეიძლება).
import { REST, GRIP } from './bones.js';

const G = GRIP, aim = (dir, palm, f = G.relax, k = 1) => ({ aim: { dir, palm }, k, f }); // საით იყურება თითები და ხელისგული (მარცხენა ხელისთვის: -x გარეთ, -y ზემოთ, +z მაყურებლისკენ)
const hip = { to: [-25, 60, 9], pole: [-1, 0.1, -0.35], ...aim([0.62, 0.5, 0.6], [0.72, -0.1, -0.68], [0.18, 0.2, 0.24, 0.3, 0.1, 0.35]) };
const up = { to: [-46, -26, 8], pole: [-1, 0.6, -0.2], ...aim([-0.22, -1, 0.08], [0.12, 0.02, 1], G.open) };
const knock = { twist: 6, bend: 14, swing: 8, foot: 6, lift: -3 };
const cross = y => ({ to: [9, y, 17], pole: [-0.6, 0.9, -0.1], ...aim([0.92, -0.38, -0.1], [0.1, 0.05, -1], G.hold) });
export const P = {
  rest: {},
  part: { spine: { bend: 10 }, head: { nod: -4 }, armL: { to: [-45, 20, 24], pole: [-0.6, 0.7, -0.3], ...aim([-0.35, -0.75, 0.55], [-0.9, 0.3, -0.2], G.hold) }, armR: { to: [-45, 20, 24], pole: [-0.6, 0.7, -0.3], ...aim([-0.35, -0.75, 0.55], [-0.9, 0.3, -0.2], G.hold) } }, // ხელებით ტანსაცმელს აქეთ-იქით წევს
  reach: { spine: { bend: 12 }, head: { nod: -6 }, armL: { to: [-16, 24, 36], pole: [-0.9, 0.6, -0.2], ...aim([0.1, -0.5, 0.85], [-0.95, 0.1, 0.2], G.hold) }, armR: { to: [-16, 24, 36], pole: [-0.9, 0.6, -0.2], ...aim([0.1, -0.5, 0.85], [-0.95, 0.1, 0.2], G.hold) } },
  shrug: { head: { tilt: 8 }, armL: { to: [-48, 33, 14], pole: [-0.4, 1, -0.4], shrug: 5, ...aim([-0.9, -0.12, 0.42], [-0.1, -1, 0.35], [0.12, 0.14, 0.18, 0.24, 0.1, 0.7]) }, armR: { to: [-48, 33, 14], pole: [-0.4, 1, -0.4], shrug: 5, ...aim([-0.9, -0.12, 0.42], [-0.1, -1, 0.35], [0.12, 0.14, 0.18, 0.24, 0.1, 0.7]) } },
  think: { head: { tilt: -6, turn: 6, nod: 2 }, armL: { to: [12, 40, 16], pole: [-0.6, 0.9, -0.1], ...aim([0.95, -0.2, 0], [0, 0.3, -1], G.hold) }, armR: { to: [-9, 13, 19], pole: [-0.25, 1, 0.1], ...aim([0.3, -0.95, 0.05], [0.5, 0.1, -0.85], [0.15, 0.9, 0.95, 1, 0.3, 0]) } },
  idea: { head: { nod: -3, tilt: 2 }, armL: hip, armR: { to: [-36, -20, 14], pole: [-0.9, 0.8, -0.1], ...aim([-0.05, -1, 0.05], [0.5, 0, 0.85], G.point) } },
  hips: { armL: hip, armR: hip, legL: { lift: 4 }, legR: { lift: 4 }, head: { nod: -4 }, spine: { bend: -3 } },
  hug: { spine: { bend: 8 }, head: { nod: -6 }, armL: cross(26), armR: { ...cross(33), to: [10, 33, 19] }, legL: knock, legR: knock },
  phone: { head: { nod: 9, turn: -5 }, spine: { bend: 4 }, armL: { to: [-10, 30, 27], pole: [-0.7, 1, -0.1], ...aim([0.35, -0.9, 0.05], [0.25, 0.05, -1], G.phone) }, armR: { to: [-3, 21, 29], pole: [-0.7, 1, -0.1], ...aim([0.75, -0.45, -0.35], [0.2, 0.75, -0.6], G.point) }, phone: { at: [3, -10, -4.5], rot: [-22, 0, 4] } },
  tada: { head: { nod: -5 }, spine: { bend: -4 }, armL: up, armR: up, legL: { lift: 5 }, legR: { lift: 5 } },
  open: { head: { nod: -6 }, armL: { to: [-57, 8, 16], pole: [-0.3, 1, -0.3], ...aim([-0.8, -0.5, 0.3], [0.05, -0.45, 0.9], G.open) }, armR: { to: [-57, 8, 16], pole: [-0.3, 1, -0.3], ...aim([-0.8, -0.5, 0.3], [0.05, -0.45, 0.9], G.open) }, legL: { lift: 3 }, legR: { lift: 3 } }, // ხელები გაშლილი
  dress: { head: { nod: -5 }, armL: { to: [-44, 66, 10], pole: [-0.8, 0.3, -0.8], ...aim([-0.45, 0.85, 0.3], [0.2, -0.1, 1], G.open) }, armR: { to: [-44, 66, 10], pole: [-0.8, 0.3, -0.8], ...aim([-0.45, 0.85, 0.3], [0.2, -0.1, 1], G.open) }, legL: { lift: 3 }, legR: { lift: 3 } }, // ელოდება ტანსაცმელს
  catch: { head: { nod: -7, tilt: 5 }, armL: hip, armR: { to: [-46, 26, 26], pole: [-0.4, 1, -0.3], ...aim([-0.62, -0.15, 0.75], [-0.05, -1, -0.1], [0.08, 0.08, 0.1, 0.14, 0.1, 0.8]) } }, // ხელს უშვერს წვიმას
  pockets: { spine: { bend: -2 }, armL: { to: [-20, 72, 7], pole: [-1, 0.3, -0.6] }, armR: { to: [-20, 72, 7], pole: [-1, 0.3, -0.6] }, legL: { lift: 3 }, legR: { lift: 3 } },
  waveL: { armL: up, armR: hip, head: { tilt: -4 } },
  waveR: { armR: up, armL: hip, head: { tilt: 4 } },
  thumb: { armL: hip, armR: { to: [-36, 24, 26], pole: [-0.7, 1, -0.2], ...aim([0.4, -0.05, 1], [1, 0, -0.4], G.thumb) }, head: { tilt: 5, nod: -3 }, legL: { lift: 3 }, legR: { lift: 3 } },
  // სიცხე
  slump: { spine: { bend: 15 }, head: { nod: 6, tilt: 5 }, armL: { to: [-31, 80, 16], pole: [-0.4, 0, -1] }, armR: { to: [-31, 80, 16], pole: [-0.4, 0, -1] }, legL: { lift: 4, bend: 12, swing: 8, foot: 4 }, legR: { lift: 4, bend: 12, swing: 8, foot: 4 } },
  fan: { spine: { bend: 4 }, head: { nod: -9, tilt: -5 }, armL: { to: [-27, -8, 22], pole: [-0.9, 0.8, -0.1], ...aim([0.35, -0.9, 0.15], [0.9, 0.3, -0.3], G.flat) }, armR: { to: [-13, 15, 21], pole: [-0.9, 0.7, -0.2], ...aim([0.75, 0.3, -0.35], [0.2, 0.2, -1], G.fist) } }, // ერთით თავს ინიავებს, მეორით საყელოს წევს
  wipe: { spine: { bend: 3 }, head: { nod: -4, tilt: 9 }, armR: { to: [-9, -29, 19], pole: [-0.95, -0.15, 0.1], ...aim([0.9, -0.25, -0.2], [0.05, 0, 1], G.relax) }, armL: { to: [-30, 76, 12], pole: [-0.5, 0.1, -1] } }, // შუბლს იწმენდს
  tug: { spine: { bend: 7 }, head: { nod: 13, tilt: 4 }, armL: { to: [-12, 33, 20], pole: [-0.95, 0.5, -0.2], ...aim([0.72, -0.1, -0.35], [0.15, 0.1, -1], G.fist) }, armR: { to: [-12, 33, 20], pole: [-0.95, 0.5, -0.2], ...aim([0.72, -0.1, -0.35], [0.15, 0.1, -1], G.fist) } }, // ქურთუკს ორივე ხელით სწევს და ზემოდან უყურებს
  breath: { spine: { bend: -7 }, head: { nod: -11 }, armL: { to: [-38, 74, -9], pole: [-0.6, 0.1, -1], ...aim([-0.35, 0.9, -0.1], [0.2, 0.1, 0.9], G.open) }, armR: { to: [-38, 74, -9], pole: [-0.6, 0.1, -1], ...aim([-0.35, 0.9, -0.1], [0.2, 0.1, 0.9], G.open) } }, // ღრმად სუნთქავს
};

const mix = (a, b, k) => a + (b - a) * k, mixv = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
const REF = { sx: 1, sy: 1 }, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), S2 = Math.PI * 2;
function blendArm(a, b, k, rest, arc) {
  const A = { ...rest, ...a }, B = { ...rest, ...b }, to = mixv(A.to, B.to, k);
  if (arc) { const s = Math.sin(Math.PI * clamp(k)) * Math.hypot(...A.to.map((v, i) => v - B.to[i])); to[0] -= 0.13 * s; to[2] += 0.12 * s; } // ხელი რკალით მიდის და არა სწორ ხაზზე
  return { to, pole: mixv(A.pole, B.pole, k), hand: mixv(A.hand, B.hand, k), f: mixv(A.f, B.f, k), shrug: mix(A.shrug || 0, B.shrug || 0, k), k: mix(A.k || 0, B.k || 0, k), aim: A.aim && B.aim ? { dir: mixv(A.aim.dir, B.aim.dir, k), palm: mixv(A.aim.palm, B.aim.palm, k) } : A.aim || B.aim };
}
// ratio: რიცხვი, ან ფუნქცია, რომელიც სხეულის ნაწილის სახელს იღებს
export function blend(a, b, ratio, who = 'man', arc = false) {
  const o = {}, keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const q of keys) {
    const x = a[q], y = b[q], k = typeof ratio === 'function' ? ratio(q) : ratio;
    if (q === 'armL' || q === 'armR') o[q] = blendArm(x, y, k, REST[who], arc);
    else if (q === 'phone') o[q] = y || x;
    else if (Array.isArray(x ?? y)) { const n = Math.max(x?.length || 0, y?.length || 0), z = Array(n).fill(0); o[q] = mixv(z.map((_, i) => x?.[i] || 0), z.map((_, i) => y?.[i] || 0), k); }
    else if (typeof (x ?? y) === 'object') { o[q] = {}; for (const w of new Set([...Object.keys(x || {}), ...Object.keys(y || {})])) o[q][w] = mix(x?.[w] || 0, y?.[w] || 0, k); }
    else if (typeof (x ?? y) === 'number') o[q] = mix(x ?? REF[q] ?? 0, y ?? REF[q] ?? 0, k);
    else o[q] = y ?? x;
  }
  return o;
}
export const EASE = { io: k => k * k * (3 - 2 * k), out: k => 1 - (1 - k) ** 3, in: k => k * k * k, back: k => 1 + 2.5 * (k - 1) ** 3 + 1.5 * (k - 1) ** 2, line: k => k,
  snap: k => 1 + 2.5 * (k ** 1.5 - 1) ** 3 + 1.5 * (k ** 1.5 - 1) ** 2, // რბილად იწყებს, ოდნავ გადასცდება და ბრუნდება
  soft: k => k * k * k * (k * (6 * k - 15) + 10), swing: k => 1 - Math.exp(-5.2 * k) * Math.cos(k * 7.2) * (1 - k * k) }; // swing: ჩერდება პატარა ქანაობით
// keys: [[კადრი, პოზა, ხანგრძლივობა, სახე], ...]: ამ კადრიდან იწყებს გადასვლას; ახალი მოძრაობა წინას იქიდან აგრძელებს, სადაც ის იყო.
// ჯერ ტანი იძვრის, მერე თავი, ბოლოს ხელები: ასე მოძრაობს ადამიანიც
const LAG = { head: 0.05, armL: 0.1, armR: 0.13, tail: 0.13, pom: 0.13 };
export function play(keys, f, who = 'man') {
  let cur = keys[0][1];
  for (let i = 1; i < keys.length; i++) { const [at, pose, dur = 10, ease = 'snap'] = keys[i]; if (f < at) break; const t = (f - at) / dur / 1.25; cur = blend(cur, pose, t >= 1 ? 1 : q => EASE[ease](clamp(t * 1.13 - (LAG[q] || 0))), who, true); }
  return cur;
}
// პოზაზე დამატებული წვრილი მოძრაობა (სუნთქვა, კანკალი, ახტომა)
export function add(p, q) {
  const o = { ...p };
  for (const k of Object.keys(q)) {
    if (typeof q[k] === 'number') o[k] = (p[k] ?? REF[k] ?? 0) + (REF[k] ? q[k] - 1 : q[k]);
    else if (Array.isArray(q[k])) o[k] = q[k].map((v, i) => v + (p[k]?.[i] || 0));
    else { o[k] = { ...(p[k] || {}) }; for (const w of Object.keys(q[k])) o[k][w] = Array.isArray(q[k][w]) ? (p[k]?.[w] || [0, 0, 0]).map((v, i) => v + (q[k][w][i] || 0)) : (p[k]?.[w] || 0) + q[k][w]; }
  }
  return o;
}
export const breathe = (f, k = 1) => ({ spine: { bend: Math.sin(f / 15) * 0.8 * k }, head: { nod: Math.sin(f / 15 + 0.7) * k, y: Math.sin(f / 15 + 0.5) * 0.35 * k } });
export const pant = (f, k = 1) => { const s = Math.sin(f * 0.62); return { spine: { bend: s * 2 * k }, head: { nod: Math.sin(f * 0.62 - 0.6) * 2.6 * k, y: -s * 0.5 * k } }; }; // ქშინავს
export const shiver = (f, k = 1) => { const n = Math.floor(f), a = n % 2 ? 1 : -1, b = n % 4 < 2 ? 1 : -1; return { x: a * 0.55 * k, spine: { lean: a * 0.9 * k }, head: { tilt: -a * 1.6 * k, x: b * 0.4 * k }, legL: { lift: b * 0.8 * k }, legR: { lift: -b * 0.8 * k } }; };
// ახტომა: ჩაჯდომა, ფრენა n კადრი, რბილად დაშვება; აბრუნებს {y, sx, sy}
export function hop(t, n = 10, h = 12) {
  if (t < -3 || t > n + 6) return {};
  if (t < 0) { const k = (t + 3) / 3; return { sy: 1 - 0.045 * EASE.io(k), sx: 1 + 0.028 * EASE.io(k) }; }
  if (t <= n) { const k = t / n; return { y: -4 * h * k * (1 - k), sy: 1 + 0.035 * Math.sin(k * Math.PI) - 0.045 * (1 - clamp(t / 2)), sx: 1 - 0.022 * Math.sin(k * Math.PI) + 0.028 * (1 - clamp(t / 2)) }; }
  const k = (t - n) / 6, w = Math.sin(k * Math.PI) * (1 - k * 0.4); return { sy: 1 - 0.055 * w, sx: 1 + 0.034 * w };
}
const both = (near, far, an, af, dir) => (dir > 0 ? { legL: near, legR: far, armL: an, armR: af } : { legR: near, legL: far, armR: an, armL: af });
// სირბილი: ph = ნაბიჯის ფაზა 0..1 (ორი ნაბიჯი). dir 1 = მარჯვნივ, -1 = მარცხნივ
export function run(ph, dir = 1, lean = 16) {
  const s = Math.sin(ph * S2), c = Math.cos(ph * S2), leg = (s, c) => ({ swing: 10 + 38 * s, bend: 22 + 46 * Math.max(0, c * 0.9 - s * 0.35), foot: s > 0.3 ? 8 : -22 * Math.max(0, -s) }), arm = s => ({ to: [-24, 48 - 14 * Math.max(0, s), 2 + 32 * s], pole: [-0.5, 0.4, -0.9], f: GRIP.fist });
  return { yaw: 74 * dir, spine: { bend: lean, twist: -7 * s * dir }, head: { nod: -5, turn: 5 * s * dir }, y: -Math.abs(c) * 4.5 + 1, tail: [-99 + 6 * Math.sin(ph * S2 * 2), -38, 80, 12, 28 * Math.sin(ph * S2 * 2 + 1.2)], pom: [9 * Math.sin(ph * S2 * 2 + 1), 0], ...both(leg(s, c), leg(-s, -c), arm(-s), arm(s), dir) };
}
// სიარული: ph 0..1 = ორი ნაბიჯი (0: ახლო ფეხი წინ დაადგა). k: ნაბიჯის სიგრძე, yaw: საით იყურება
const key = pts => t => { t -= Math.floor(t); let i = 1; while (pts[i][0] < t) i++; const [a, x] = pts[i - 1], [b, y] = pts[i]; return x + (y - x) * EASE.io((t - a) / (b - a)); };
const SW = key([[0, 25], [0.5, -20], [0.62, -14], [0.86, 28], [1, 25]]), KN = key([[0, 4], [0.12, 15], [0.35, 5], [0.5, 14], [0.7, 58], [0.92, 8], [1, 4]]), FT = key([[0, 17], [0.1, 0], [0.38, 0], [0.56, -36], [0.74, -14], [0.9, 14], [1, 17]]);
export function walk(ph, { dir = 1, yaw = 62, k = 1, lean = 3 } = {}) {
  const leg = t => { const swing = SW(t) * k, bend = KN(t) * (0.45 + 0.55 * k); return { swing, bend, foot: FT(t) * k - swing + bend }; }, c = Math.cos(ph * S2), arm = c => ({ to: [-34, 78 - 6 * c * c, 3 + 21 * c * k], pole: [-0.5, 0.1, -1], f: GRIP.relax });
  return { yaw: yaw * dir, spine: { bend: lean, twist: 5 * c * dir * k, lean: 1.6 * Math.sin(ph * S2) * dir }, hips: { twist: -5 * c * dir * k, lean: -1.4 * Math.sin(ph * S2) * dir }, head: { turn: -4 * c * dir * k, nod: 1.6 * Math.sin(ph * S2 * 2) }, tail: [9 * k + 6 * Math.sin(ph * S2 * 2 - 0.8) * k, 4 * Math.sin(ph * S2 - 0.6), 0, 9 * k * Math.sin(ph * S2 * 2 - 1.9), 4 * Math.sin(ph * S2 - 1.5)], pom: [5 * Math.sin(ph * S2 * 2 + 0.6), 4 * Math.sin(ph * S2)], ...both(leg(ph), leg(ph + 0.5), arm(-c), arm(c), dir) };
}
