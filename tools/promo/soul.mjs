// მესამე ვიდეოს ორკესტრი: რბილი სოული. ელექტროპიანინო, მრგვალი ბასი, თითების ტკაცუნი, ელექტროგიტარა და თბილი სოლო.
// M: მუსიკის არხი, EM: მისი „დარბაზი“; BEAT / FPS: ერთი დარტყმის სიგრძე წამებში
import { SR, TAU, hz, rnd, svf, voice, noise, sine, uke, bell, pad, kick, crash, swell } from './synth.mjs';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
// აკორდი: [ბასი, პიანინოს ნოტები]
export const CH = { F: ['F2', 'A3', 'C4', 'E4', 'G4'], Em: ['E2', 'G3', 'B3', 'D4', 'E4'], E7: ['E2', 'G#3', 'B3', 'D4', 'E4'], Am: ['A2', 'G3', 'B3', 'C4', 'E4'], Dm: ['D2', 'F3', 'A3', 'C4', 'E4'], G: ['G2', 'F3', 'A3', 'B3', 'E4'], C: ['C3', 'G3', 'B3', 'D4', 'E4'], Gm: ['G2', 'F3', 'A3', 'A#3', 'D4'], C7: ['C2', 'E3', 'A3', 'A#3', 'D4'], Fm: ['F2', 'G#3', 'C4', 'D4', 'G4'], Ebm: ['D#2', 'F#3', 'A#3', 'C#4', 'D#4'], Db: ['C#2', 'F3', 'B3', 'D#4', 'G4'] };

// ელექტროპიანინო: ჩაქუჩი რბილ ზარს ურტყამს, ხმა ნელა ქანაობს მარცხნივ-მარჯვნივ. force: დარტყმის სიძლიერე
export function rhodes(out, n, t0, len, { vol = 0.1, force = 0.7, send } = {}) {
  const f = hz(n), low = clamp(1.25 - Math.log2(f / 110) * 0.22, 0.5, 1.3), tine = f * 14 < 15000 ? 0.3 : 0;
  for (const side of [-1, 1]) voice(out, t0, len, t => {
    const env = 0.72 * Math.exp(-t * 1.5 / low) + 0.28 * Math.exp(-t * 7), body = Math.sin(TAU * f * t + (0.4 + 1.5 * force) * Math.exp(-t * 2.4) * Math.sin(TAU * f * t)), ping = tine * force * Math.exp(-t * 17) * Math.sin(TAU * f * 7 * t + 0.6 * Math.sin(TAU * f * 14 * t));
    return (Math.tanh(body * env * 1.25) + ping) * (1 + side * 0.24 * Math.sin(TAU * 2.35 * (t0 + t)));
  }, { vol: vol * 0.75, pan: side * 0.55, a: 0.003, d: 0.001, s: 1, r: 0.12, send });
}
// მრგვალი ბასი: დაბალი ტონი და ცოტა „მარილი“ ზემოთ, რომ ტელეფონის პატარა დინამიკშიც ისმოდეს. from: საიდან ჩამოსრიალდეს
export function round(out, n, t0, len, { vol = 0.3, from = 0 } = {}) {
  const f = hz(n), flt = svf(0.9); let ph = 0;
  voice(out, t0, len, t => { ph += f * 2 ** (from * Math.exp(-t * 28) / 12) / SR; const s = Math.sin(TAU * ph), edge = flt(((ph % 1) * 2 - 1), 260 + 900 * Math.exp(-t * 11)).lp; return Math.tanh(1.5 * s + 0.75 * edge) * (0.72 + 0.28 * Math.exp(-t * 5)); }, { vol, a: 0.006, d: 0.001, s: 1, r: 0.05 });
}
// თბილი სოლო: ერთი უწყვეტი ხაზი, ნოტიდან ნოტზე სრიალით. list: [[წამი, ნოტი, ხანგრძლივობა, ძალა]]
export function solo(out, list, { vol = 0.12, send } = {}) {
  let ph = 0, f = hz(list[0][1]) * 0.96, amp = 0, k = 0; const flt = [svf(0.8), svf(0.8)], i0 = Math.round(list[0][0] * SR), end = list.at(-1), i1 = Math.round((end[0] + end[2] + 0.25) * SR);
  for (let i = i0; i < i1 && i < out.n; i++) {
    const t = i / SR; while (k + 1 < list.length && t >= list[k + 1][0]) k++; const [at, n, dur, v = 1] = list[k], q = t - at, on = q < dur; f += (hz(n) * 2 ** (0.2 * Math.sin(TAU * 5 * q) * clamp((q - 0.2) / 0.25) / 12) - f) * 0.0016;
    amp += ((on ? v * (0.78 + 0.22 * Math.exp(-q * 6)) : 0) - amp) * (on ? 0.0022 : 0.0006); ph += f / SR;
    for (const [c, side] of [['l', 1], ['r', -1]]) { const p = ph + side * 0.06 * Math.sin(TAU * 0.9 * t), tri = 2 * Math.abs(2 * (p - Math.floor(p + 0.5))) - 1, sq = Math.tanh(5 * Math.sin(TAU * p)), s = flt[side > 0 ? 0 : 1](tri * 0.7 + sq * 0.34, 1500 + 3800 * amp).lp * amp * vol; out[c][i] += s; if (send) send[0][c][i] += s * send[1]; }
  }
}
export const snap = (out, t0, vol = 0.2, send) => { for (const [d, v, p] of [[0, 1, 0], [0.004, 0.6, -0.5], [0.009, 0.5, 0.5]]) noise(out, t0 + d, 0.07, { f: [2350, 1700], q: 2.6, vol: vol * v * 2.4, pan: p, amp: t => Math.exp(-t * 75), send }); };
export const snare = (out, t0, vol = 0.16, send) => { sine(out, 196, t0, 0.09, { slide: -4, vol: vol * 0.8, a: 0.001, d: 0.08, s: 0.05, r: 0.02 }); noise(out, t0, 0.16, { f: [3400, 2300], q: 0.6, vol: vol * 1.1, amp: t => Math.exp(-t * 27), send }); };
export const hat = (out, t0, vol = 0.05, open = false, pan = 0.22) => noise(out, t0, open ? 0.22 : 0.05, { f: [8600, 7800], type: 'hp', q: 0.7, vol, pan, amp: t => Math.exp(-t * (open ? 15 : 85)) });

export function soul({ M, EM, BEAT, FPS }) {
  const wet = k => ({ send: [EM, k] }), bt = b => b * BEAT / FPS, SW = 0.59, sw = b => { const n = Math.floor(b * 2) / 2, x = (b - n) * 2; return bt(n + (x < 0.5 ? x * SW / 0.5 : SW + (x - 0.5) * (1 - SW) / 0.5) / 2); }; // მეთექვსმეტედები ოდნავ იგვიანებს
  const keys = (b, c, len = 0.9, { vol = 0.1, roll = 0.008, up = 0, ...o } = {}) => CH[c].slice(1).forEach((n, i) => rhodes(M, up ? hz(n) * 2 : n, sw(b) + i * roll, bt(len), { vol: vol * (1 - i * 0.04), ...wet(0.28), ...o }));
  const low = (list, vol = 0.3) => { for (const [b, n, len = 0.4, v = 1, from = 0] of list) round(M, n, sw(b), bt(len), { vol: vol * v * 0.84, from }); };
  // აკორდი n დარტყმით: გრძელი, მოკლე შეხსენება და ბასის ნაბიჯი
  const comp = (b, c, n = 2, k = 1) => { const root = CH[c][0]; keys(b, c, n > 1 ? 1.35 : 0.68, { vol: 0.105 * k, force: 0.75 }); keys(b + (n > 1 ? 1.5 : 0.75), c, 0.2, { vol: 0.07 * k, force: 0.5 }); low([[b, root, 0.6], [b + 0.75, root, 0.18, 0.8]], 0.32 * k); if (n > 1) low([[b + 1.25, hz(root) * 2, 0.18, 0.7], [b + 1.5, hz(root) * 1.5, 0.4, 0.85]], 0.32 * k); };
  const drums = (a, z, { k = 1, kicks = true, back = true } = {}) => { for (let b = a; b < z; b += 0.25) { const q = (b - a) % 4, x = b % 1; hat(M, sw(b), (x === 0.5 ? 0.24 : x ? 0.08 : 0.15) * k, q === 3.5, x % 0.5 ? -0.25 : 0.22); if (kicks && [0, 0.75, 2, 2.5].includes(q)) kick(M, sw(b), (q === 0 || q === 2 ? 0.36 : 0.22) * k); if (back && (q === 1 || q === 3)) { snap(M, bt(b), 0.25 * k, [EM, 0.35]); snare(M, bt(b), 0.2 * k, [EM, 0.2]); } if (back && q === 3.75) snare(M, sw(b), 0.06 * k); } };
  const sing = (list, vol = 0.11, b0 = 0) => solo(M, list.map(([b, n, len, v = 1]) => [sw(b + b0), n, sw(b + b0 + len) - sw(b + b0) - 0.02, v]), { vol: vol * 1.75, ...wet(0.4) });
  const lick = (list, vol = 0.13, b0 = 0) => { for (const [b, n, len = 0.6, v = 1] of list) uke(M, n, sw(b + b0), { vol: vol * v, len: bt(len), t60: 2.4, bright: 0.6, loud: 1.05, body: 0.12, pick: 0.27, pan: -0.28, ...wet(0.4) }); }; // ელექტროგიტარა
  const warm = (b, len, ns, vol = 0.035, cut = 1500, o = {}) => pad(M, ns, bt(b), bt(len), { vol, a: 0.25, r: 0.4, cut, ...wet(0.45), ...o });
  const BRAND = [[0, 'G5'], [0.5, 'C6'], [1, 'E6']], brand = (b, v = 1) => { for (const [d, n] of BRAND) { rhodes(M, n, bt(b + d), 1.2, { vol: 0.17 * v, force: 0.9, ...wet(0.5) }); bell(M, n, bt(b + d), { vol: 0.055 * v, len: 1.5, ...wet(0.6) }); } }; // „გარ-და-რი“
  const HIT = (b, c, k = 1) => { crash(M, bt(b), 0.1 * k, 2, [EM, 0.3]); kick(M, bt(b), 0.5 * k); snap(M, bt(b), 0.17 * k, [EM, 0.5]); keys(b, c, 0.9, { vol: 0.06 * k, force: 1, up: 1, roll: 0.02 }); warm(b, 1.6, CH[c].slice(1), 0.032 * k, 2400, { a: 0.01 }); };
  const rise = (b, len = 1, vol = 0.09) => swell(M, bt(b), bt(len) * 0.98, vol);
  const heart = (a, z, vol = 0.32) => { for (let b = a; b < z; b++) { kick(M, bt(b), vol); kick(M, bt(b + 0.27), vol * 0.62); } };
  return { bt, sw, wet, keys, low, comp, drums, sing, lick, warm, brand, HIT, rise, heart };
}
