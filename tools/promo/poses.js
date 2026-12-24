// პოზები და მათ შორის მოძრაობა. პოზის აღწერა rig.js-შია (bonesOf); L = მაყურებლის მარცხნივ, კუთხეები გრადუსებში.
import { REST } from './rig.js';

const hip = { to: [-24, 62, 8], pole: [-1, 0.1, -0.35] }, up = { to: [-46, -26, 6], pole: [-1, 0.6, -0.2] };
const knock = { twist: 6, bend: 14, swing: 8, foot: 6, lift: -3 };
export const P = {
  rest: {},
  part: { spine: { bend: 10 }, head: { nod: -4 }, armL: { to: [-46, 20, 22], pole: [-0.6, 0.6, -0.4] }, armR: { to: [-46, 20, 22], pole: [-0.6, 0.6, -0.4] } }, // ხელებით ტანსაცმელს აქეთ-იქით წევს
  reach: { spine: { bend: 12 }, head: { nod: -6 }, armL: { to: [-16, 24, 38], pole: [-0.9, 0.6, -0.2] }, armR: { to: [-16, 24, 38], pole: [-0.9, 0.6, -0.2] } },
  shrug: { head: { tilt: 8 }, armL: { to: [-50, 34, 12], pole: [-0.4, 1, -0.4], shrug: 5, hand: [0, 0, 60] }, armR: { to: [-50, 34, 12], pole: [-0.4, 1, -0.4], shrug: 5, hand: [0, 0, 60] } },
  think: { head: { tilt: -6, turn: 6, nod: 2 }, armL: { to: [13, 41, 15], pole: [-0.6, 0.9, -0.1] }, armR: { to: [-7, 11, 21], pole: [-0.25, 1, 0.1] } },
  idea: { head: { nod: -3, tilt: 2 }, armL: hip, armR: { to: [-34, -20, 14], pole: [-0.9, 0.8, -0.1] } },
  hips: { armL: hip, armR: hip, legL: { lift: 4 }, legR: { lift: 4 }, head: { nod: -4 }, spine: { bend: -3 } },
  hug: { spine: { bend: 8 }, head: { nod: -6 }, armL: { to: [9, 26, 17], pole: [-0.6, 0.9, -0.1] }, armR: { to: [10, 33, 18], pole: [-0.6, 0.9, -0.1] }, legL: knock, legR: knock },
  phone: { head: { nod: 8, turn: -7 }, spine: { bend: 4 }, armL: { to: [-14, 18, 28], pole: [-0.6, 1, -0.1], hand: [0, 80, 0] }, armR: { to: [10, 33, 18], pole: [-0.6, 0.9, -0.1] }, phone: { at: [2, -5, -3], rot: [-30, 0, 0] }, legL: knock, legR: knock },
  tada: { head: { nod: -5 }, spine: { bend: -4 }, armL: up, armR: up, legL: { lift: 5 }, legR: { lift: 5 } },
  open: { head: { nod: -6 }, armL: { to: [-58, 6, 14], pole: [-0.3, 1, -0.3], hand: [0, 0, 40] }, armR: { to: [-58, 6, 14], pole: [-0.3, 1, -0.3], hand: [0, 0, 40] }, legL: { lift: 3 }, legR: { lift: 3 } }, // ხელები გაშლილი
  catch: { head: { nod: -7, tilt: 5 }, armL: hip, armR: { to: [-48, 22, 24], pole: [-0.4, 1, -0.3], hand: [0, 0, 70] } }, // ხელს უშვერს წვიმას
  pockets: { spine: { bend: -2 }, armL: { to: [-20, 72, 7], pole: [-1, 0.3, -0.6] }, armR: { to: [-20, 72, 7], pole: [-1, 0.3, -0.6] }, legL: { lift: 3 }, legR: { lift: 3 } },
  waveL: { armL: up, armR: hip, head: { tilt: -4 } },
  waveR: { armR: up, armL: hip, head: { tilt: 4 } },
};

const mix = (a, b, k) => a + (b - a) * k;
const REF = { sx: 1, sy: 1 };
function blendArm(a, b, k, rest) { const A = { ...rest, ...a }, B = { ...rest, ...b }; return { to: A.to.map((v, i) => mix(v, B.to[i], k)), pole: A.pole.map((v, i) => mix(v, B.pole[i], k)), hand: A.hand.map((v, i) => mix(v, B.hand[i], k)), shrug: mix(A.shrug || 0, B.shrug || 0, k) }; }
export function blend(a, b, k, who = 'man') {
  const o = {}, keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const q of keys) {
    const x = a[q], y = b[q];
    if (q === 'armL' || q === 'armR') o[q] = blendArm(x, y, k, REST[who]);
    else if (q === 'phone') o[q] = y || x;
    else if (typeof (x ?? y) === 'object') { o[q] = {}; for (const w of new Set([...Object.keys(x || {}), ...Object.keys(y || {})])) o[q][w] = mix(x?.[w] || 0, y?.[w] || 0, k); }
    else if (typeof (x ?? y) === 'number') o[q] = mix(x ?? REF[q] ?? 0, y ?? REF[q] ?? 0, k);
    else o[q] = y ?? x;
  }
  return o;
}
const clamp = v => (v < 0 ? 0 : v > 1 ? 1 : v);
export const EASE = { io: k => k * k * (3 - 2 * k), out: k => 1 - (1 - k) ** 3, in: k => k * k * k, back: k => 1 + 2.5 * (k - 1) ** 3 + 1.5 * (k - 1) ** 2, line: k => k };
// keys: [[კადრი, პოზა, ხანგრძლივობა, სახე], ...]: ამ კადრიდან იწყებს გადასვლას; ახალი მოძრაობა წინას იქიდან აგრძელებს, სადაც ის იყო
export function play(keys, f, who = 'man') {
  let cur = keys[0][1];
  for (let i = 1; i < keys.length; i++) { const [at, pose, dur = 7, ease = 'back'] = keys[i]; if (f < at) break; cur = blend(cur, pose, EASE[ease](clamp((f - at + 1) / dur)), who); }
  return cur;
}
// პოზაზე დამატებული წვრილი მოძრაობა (სუნთქვა, კანკალი, ახტომა)
export function add(p, q) {
  const o = { ...p };
  for (const k of Object.keys(q)) {
    if (typeof q[k] === 'number') o[k] = (p[k] ?? REF[k] ?? 0) + (REF[k] ? q[k] - 1 : q[k]);
    else { o[k] = { ...(p[k] || {}) }; for (const w of Object.keys(q[k])) o[k][w] = Array.isArray(q[k][w]) ? (p[k]?.[w] || [0, 0, 0]).map((v, i) => v + q[k][w][i]) : (p[k]?.[w] || 0) + q[k][w]; }
  }
  return o;
}
export const breathe = (f, k = 1) => ({ spine: { bend: Math.sin(f / 14) * 0.8 * k }, head: { nod: Math.sin(f / 14 + 0.7) * 1 * k, y: Math.sin(f / 14 + 0.5) * 0.35 * k } });
export const shiver = (f, k = 1) => { const a = f % 2 ? 1 : -1, b = f % 4 < 2 ? 1 : -1; return { x: a * 0.6 * k, spine: { lean: a * 0.9 * k }, head: { tilt: -a * 1.6 * k, x: b * 0.4 * k }, legL: { lift: b * 0.8 * k }, legR: { lift: -b * 0.8 * k } }; };
// ახტომა: 0..n კადრი; აბრუნებს {y, sx, sy}
export function hop(t, n = 9, h = 12) { if (t < 0 || t > n + 4) return {}; if (t <= n) { const k = t / n; return { y: -4 * h * k * (1 - k), sy: 1 + 0.03 * Math.sin(k * Math.PI), sx: 1 - 0.02 * Math.sin(k * Math.PI) }; } const k = (t - n) / 4; return { sy: 1 - 0.05 * Math.sin(k * Math.PI), sx: 1 + 0.03 * Math.sin(k * Math.PI) }; }
// სირბილი: ph = ნაბიჯის ფაზა 0..1 (ორი ნაბიჯი). dir 1 = მარჯვნივ, -1 = მარცხნივ
export function run(ph, dir = 1, lean = 16) {
  const s = Math.sin(ph * 6.283), c = Math.cos(ph * 6.283), leg = (s, c) => ({ swing: 10 + 38 * s, bend: 22 + 46 * Math.max(0, c * 0.9 - s * 0.35), foot: s > 0.3 ? 8 : -22 * Math.max(0, -s) }), arm = s => ({ to: [-23, 48 - 12 * Math.max(0, s), 2 + 32 * s], pole: [-0.5, 0.4, -0.9] });
  const near = leg(s, c), far = leg(-s, -c), an = arm(-s), af = arm(s);
  return { yaw: 76 * dir, spine: { bend: lean }, head: { nod: -4 }, y: -Math.abs(c) * 4 + 1, ...(dir > 0 ? { legL: near, legR: far, armL: an, armR: af } : { legR: near, legL: far, armR: an, armL: af }) };
}
