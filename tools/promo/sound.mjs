// ვიდეოს ხმა: მუსიკა და ეფექტები მთლიანად ამ კოდით იქმნება, არაფერი ჩაწერილი ან ნასესხები არ არის.
// out/music.wav, out/sfx.wav (48 kHz, სტერეო). დრო კადრებშია (30 წამში) ან დარტყმებში (1 დარტყმა = 0.4 წამი), film.js-ის მიხედვით.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const SR = 48000, LEN = 20, N = SR * LEN, BEAT = 0.4, OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out'), TAU = Math.PI * 2;
const bus = () => ({ l: new Float64Array(N), r: new Float64Array(N) });
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = n => { if (typeof n === 'number') return n; const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); return 440 * 2 ** ((NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12 - 69) / 12); };
const fr = f => f / 30, bt = b => b * BEAT;

// ---------- ხმის წყაროები ----------
// env: შესვლა a, დაშვება d დონემდე s, გაქრობა r (წამებში)
function voice(out, t0, dur, fn, { vol = 0.2, pan = 0, a = 0.004, d = 0.08, s = 0.6, r = 0.03 } = {}) {
  const i0 = Math.round(t0 * SR), n = Math.round((dur + r) * SR), gl = vol * Math.cos((pan + 1) * Math.PI / 4), gr = vol * Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < n; i++) {
    const o = i0 + i; if (o < 0) continue; if (o >= N) break;
    const t = i / SR, e = (t < a ? t / a : t < a + d ? 1 - (1 - s) * (t - a) / d : s) * (t > dur ? 1 - (t - dur) / r : 1), v = fn(t, i) * e;
    out.l[o] += v * gl; out.r[o] += v * gr;
  }
}
const blep = (t, dt) => (t < dt ? (t /= dt, t + t - t * t - 1) : t > 1 - dt ? (t = (t - 1) / dt, t * t + t + t + 1) : 0);
// კვადრატული ტალღა (ძველი თამაშების ხმა), რბილი მაღალი სიხშირეებით. slide: სიხშირის ცვლილება ბოლოსკენ (ნახევარტონებში)
function pulse(out, n, t0, dur, { duty = 0.5, slide = 0, vib = 0, lp = 5200, ...o } = {}) {
  const f0 = hz(n); let ph = rnd(), y = 0; const k = 1 - Math.exp(-TAU * lp / SR);
  voice(out, t0, dur, t => { const f = f0 * 2 ** ((slide * Math.min(1, t / dur) + vib * Math.sin(t * 36) * Math.min(1, t * 6)) / 12), dt = f / SR; ph += dt; if (ph >= 1) ph -= 1; let v = ph < duty ? 1 : -1; v += blep(ph, dt) - blep((ph - duty + 1) % 1, dt); v -= 2 * duty - 1; y += (v - y) * k; return y; }, o);
}
function tri(out, n, t0, dur, { slide = 0, drive = 0, ...o } = {}) { const f0 = hz(n); let ph = 0; voice(out, t0, dur, t => { ph += f0 * 2 ** (slide * Math.min(1, t / dur) / 12) / SR; const q = ph % 1; const v = q < 0.5 ? 4 * q - 1 : 3 - 4 * q; return drive ? Math.tanh(v * drive + 0.25) * 0.95 : v * 1.1; }, o); }
function sine(out, n, t0, dur, { slide = 0, fm = 0, ...o } = {}) { const f0 = hz(n); let ph = 0; voice(out, t0, dur, t => { ph += f0 * 2 ** (slide * Math.min(1, t / dur) / 12) / SR; return Math.sin(TAU * ph + fm * Math.sin(TAU * ph * 2.01) * Math.exp(-t * 9)); }, o); }
// ფილტრი (ყოველთვის მდგრადი): აბრუნებს დაბალ (lp), შუა (bp) და მაღალ (hp) სიხშირეებს
function svf(q) { let s1 = 0, s2 = 0; const k = 1 / q, r = {}; return (x, f) => { const g = Math.tan(Math.PI * Math.min(0.45, f / SR)), a1 = 1 / (1 + g * (g + k)), v3 = x - s2, v1 = a1 * s1 + a1 * g * v3, v2 = s2 + g * v1; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; r.lp = v2; r.bp = v1; r.hp = x - k * v1 - v2; return r; }; }
// ხმაური ფილტრით; f: [საწყისი, საბოლოო] სიხშირე, q: ვიწრო თუ ფართო, amp(t): მოცულობის მრუდი
function noise(out, t0, dur, { f = [1000, 1000], q = 0.8, type = 'bp', amp = () => 1, ...o } = {}) {
  const flt = svf(q); voice(out, t0, dur, t => { const v = flt(rnd() * 2 - 1, f[0] * (f[1] / f[0]) ** Math.min(1, t / dur)); return v[type] * amp(t); }, { a: 0.003, d: 0.01, s: 1, r: 0.02, ...o });
}
// ზარი: რამდენიმე არაჰარმონიული ტონი, რომელიც ქრება
function bell(out, n, t0, { vol = 0.12, len = 1.1, pan = 0, soft = 1 } = {}) { const f = hz(n), P = [[1, 1, 1], [2.0, 0.45, 0.7], [3.01, 0.22 * soft, 0.45], [4.17, 0.13 * soft, 0.3], [5.43, 0.07 * soft, 0.2]]; voice(out, t0, len, t => { let v = 0; for (const [m, a, l] of P) if (f * m < 18000) v += a * Math.sin(TAU * f * m * t) * Math.exp(-t * 5 / (len * l)); return v; }, { vol, pan, a: 0.002, d: 0.001, s: 1, r: 0.05 }); }
const pluck = (out, n, t0, { vol = 0.14, len = 0.16, pan = 0, duty = 0.25, lp = 4200 } = {}) => pulse(out, n, t0, len, { duty, lp, vol, pan, a: 0.002, d: len * 0.9, s: 0.05, r: 0.03 });
const chord = (out, ns, t0, dur, o = {}) => ns.forEach((n, i) => pulse(out, n, t0, dur, { duty: 0.25, vol: 0.05, d: 0.12, s: 0.45, pan: (i / Math.max(1, ns.length - 1) - 0.5) * 0.9, ...o }));
const kick = (out, t0, vol = 0.42) => { let ph = 0; voice(out, t0, 0.2, t => { ph += (46 + 120 * Math.exp(-t * 34)) / SR; return Math.sin(TAU * ph) * Math.exp(-t * 13); }, { vol, a: 0.001, d: 0.01, s: 1, r: 0.03 }); };
const snare = (out, t0, vol = 0.2) => { noise(out, t0, 0.13, { f: [2600, 1700], q: 0.7, vol, amp: t => Math.exp(-t * 26) }); sine(out, 196, t0, 0.07, { slide: -5, vol: vol * 0.7, d: 0.06, s: 0.1 }); };
const hat = (out, t0, vol = 0.05, len = 0.035) => noise(out, t0, len, { f: [9500, 9500], type: 'hp', q: 0.8, vol, amp: t => Math.exp(-t * 60), pan: 0.25 });
const thump = (out, t0, vol = 0.3) => { let ph = 0; voice(out, t0, 0.14, t => { ph += (62 + 90 * Math.exp(-t * 40)) / SR; return Math.sin(TAU * ph) * Math.exp(-t * 22); }, { vol, a: 0.001, d: 0.01, s: 1 }); noise(out, t0, 0.05, { f: [700, 300], type: 'lp', vol: vol * 0.5, amp: t => Math.exp(-t * 50) }); };
const pop = (out, t0, { n = 'A4', vol = 0.17, pan = 0 } = {}) => sine(out, n, t0, 0.07, { slide: 13, vol, pan, a: 0.002, d: 0.06, s: 0.1, r: 0.02 });
const whoosh = (out, t0, dur, { f = [500, 2600], vol = 0.2, pan = 0, peak = 0.5 } = {}) => noise(out, t0, dur, { f, q: 1.4, vol, pan, a: 0.01, amp: t => { const k = Math.min(1, t / dur); return k < peak ? (k / peak) ** 2 : ((1 - k) / (1 - peak)) ** 1.6; } });
const step = (out, t0, { vol = 0.12, snow = false, pan = 0 } = {}) => (snow ? noise(out, t0, 0.075, { f: [2400, 1100], q: 0.9, vol: vol * 1.1, pan, amp: t => Math.exp(-t * 34) * (0.5 + 0.5 * rnd()) }) : (thump(out, t0, vol * 1.3), noise(out, t0, 0.025, { f: [1800, 900], vol: vol * 0.6, pan, amp: t => Math.exp(-t * 90) })));

const M = bus(), S = bus(), E = bus(); // მუსიკა, ეფექტები, ექო/სივრცე
// ---------- მუსიკა ----------
const both = (f, wet) => { f(M); if (wet) f(E); }; // wet: ნაწილი ექოშიც მიდის
const lead = (list, o = {}) => { for (const [b, n, len = 0.45, v = 1] of list) both(q => pulse(q, n, bt(b), bt(len), { duty: 0.5, vol: (o.vol ?? 0.105) * v * (q === E ? 0.35 : 1), vib: len > 0.9 ? 0.18 : 0, d: 0.1, s: 0.55, r: 0.05, lp: 4600, pan: -0.08, ...o.x }), true); };
const bass = (list, vol = 0.24) => { for (const [b, n, len = 0.45] of list) tri(M, n, bt(b), bt(len), { vol: vol * 0.92, a: 0.004, d: 0.12, s: 0.7, r: 0.03, drive: 2.2 }); // drive: ობერტონები, რომ ტელეფონის პატარა დინამიკზეც ისმოდეს
 };
const stab = (b, ns, len = 0.18, vol = 0.05) => chord(M, ns, bt(b), bt(len), { vol, d: 0.05, s: 0.3 });
const Am = ['A3', 'C4', 'E4'], Dm = ['A3', 'D4', 'F4'], E7 = ['G#3', 'D4', 'E4'], AM = ['A3', 'C#4', 'E4'];
// დილა (0-8): ჩუმად, ეშმაკურად
for (const [b, n] of [[0, 'A2'], [1, 'E2'], [2, 'A2'], [3, 'E2'], [4, 'D2'], [5, 'A2'], [6, 'E2'], [7, 'E2']]) bass([[b, n, 0.4]], 0.23);
for (const [b, c] of [[0.5, Am], [1.5, Am], [2.5, Am], [3.5, Am], [4.5, Dm], [5.5, Dm], [6.5, E7]]) stab(b, c);
for (let b = 0; b < 7; b += 0.5) hat(M, bt(b), b % 1 ? 0.045 : 0.028);
for (const [b, n, v = 0.12] of [[0.25, 'E5'], [0.5, 'F5'], [0.75, 'E5'], [1, 'D#5'], [1.25, 'E5'], [1.75, 'A4'], [2, 'C5', 0.14], [2.5, 'B4', 0.14], [3, 'C5', 0.14], [3.5, 'A4', 0.14], [4, 'F5', 0.14], [4.25, 'E5'], [4.5, 'D5'], [4.75, 'C5'], [5, 'B4'], [5.5, 'A4'], [6, 'G#4'], [6.25, 'A4'], [6.5, 'B4'], [6.75, 'C5']]) both(q => pluck(q, n, bt(b), { vol: q === E ? v * 0.3 : v, len: 0.2, pan: 0.1 }), true);
// იდეა და მაისური (7-12): მაჟორში, ამაყად
[['E5', 7], ['G#5', 7.125], ['B5', 7.25], ['E6', 7.375]].forEach(([n, b]) => pluck(M, n, bt(b), { vol: 0.13, len: 0.18 }));
['A4', 'B4', 'C#5', 'D5', 'E5', 'F#5', 'G#5'].forEach((n, i) => pluck(M, n, bt(8 + i / 8), { vol: 0.1, len: 0.1, duty: 0.5 }));
lead([[9, 'A5', 0.4], [9.5, 'A5', 0.2], [9.75, 'A5', 0.2], [10, 'C#6', 0.45], [10.5, 'B5', 0.22], [10.75, 'C#6', 0.22], [11, 'E6', 0.6]]);
bass([[9, 'A2'], [9.5, 'E2'], [10, 'A2'], [10.5, 'E2'], [11, 'E2'], [11.5, 'G#2', 0.3]]); for (const b of [9, 10, 11]) { kick(M, bt(b), 0.36); snare(M, bt(b + 0.5), 0.15); stab(b, AM, 0.3, 0.05); stab(b + 0.5, AM, 0.18, 0.05); hat(M, bt(b + 0.25)); hat(M, bt(b + 0.75)); }
// 12-16: მუსიკა წყდება, მხოლოდ ქარი. 16: გაყინული აკორდი
for (const [n, p] of [['E2', -0.3], ['F2', 0.3], ['B2', 0]]) { let ph = 0; const f = hz(n); voice(M, bt(16), bt(1.9), t => { ph += f / SR; const q = ph % 1; return ((q < 0.3 ? 1 : -1) + 0.4) * (0.55 + 0.45 * Math.sin(TAU * 15 * t)) * Math.exp(-t * 1.6); }, { vol: 0.07, pan: p, a: 0.003, d: 0.1, s: 1, r: 0.05 }); }
// 18-20: უკან გარბის
['A4', 'G#4', 'A4', 'B4', 'C5', 'B4', 'C5', 'D5', 'E5', 'D#5', 'E5', 'F5', 'G#5', 'A5', 'B5', 'C6'].forEach((n, i) => both(q => pluck(q, n, bt(18 + i / 8), { vol: q === E ? 0.03 : 0.115, len: 0.09, duty: 0.5 }), true));
for (let i = 0; i < 4; i++) { bass([[18 + i / 2, i % 2 ? 'E2' : 'A2', 0.22]]); snare(M, bt(18.25 + i / 2), 0.1); }
// 20-25: კითხვა, მერე იმედი
bass([[20, 'D2', 0.4], [21, 'E2', 0.4], [22, 'F2', 0.9], [23, 'G2', 0.9], [24, 'A2', 0.9]], 0.2); [[20, 'D4'], [20.5, 'F4'], [21, 'A4'], [21.5, 'G#4']].forEach(([b, n]) => both(q => pluck(q, n, bt(b), { vol: q === E ? 0.05 : 0.13, len: 0.22 }), true));
[['F4', 'A4', 'C5', 'F5'], ['G4', 'B4', 'D5', 'G5'], ['A4', 'C5', 'E5', 'A5']].forEach((c, j) => { for (let i = 0; i < 8; i++) both(q => pluck(q, c[[0, 1, 2, 3, 2, 1, 2, 3][i]], bt(22 + j + i / 8), { vol: (0.05 + 0.012 * j) * (q === E ? 0.4 : 1), len: 0.13, lp: 2200 + 900 * j, pan: i % 2 ? 0.35 : -0.35 }), true); hat(M, bt(22.5 + j), 0.035); });
[['B4', 'D5', 'G5', 'B5']].forEach(c => { for (let i = 0; i < 6; i++) pluck(M, c[i % 4], bt(25 + i / 8), { vol: 0.075, len: 0.12, lp: 5000, pan: i % 2 ? 0.35 : -0.35 }); });
// 26-30: დაჭერის მერე სიჩუმე, პიქსელები ცვივა და სიმაღლე იზრდება
{ let ph = 0; voice(M, bt(28), bt(1.95), t => { const k = t / bt(1.95), f = hz('G2') * 2 ** (k * k * 1.0); ph += f / SR; const q = ph % 1; return (q < 0.25 ? 1 : -0.33) * k ** 1.6; }, { vol: 0.1, a: 0.01, d: 0.01, s: 1, r: 0.01 }); for (let i = 0; i < 10; i++) snare(M, bt(28.75 + i / 8), 0.02 + 0.011 * i); }
// 30: მთავარი დარტყმა. აქედან ბოლომდე მხიარული თემა; აკორდებში ქართული 1-4-5 (დო-ფა-სოლ) ურევია
const C = ['C4', 'E4', 'G4'], F = ['A3', 'C4', 'F4'], G = ['B3', 'D4', 'G4'], A = ['A3', 'C4', 'E4'], GE = ['C4', 'F4', 'G4'];
chord(M, ['C3', 'G3', 'C4', 'E4', 'G4', 'C5'], bt(30), bt(1.1), { vol: 0.075, d: 0.3, s: 0.5, r: 0.1 }); kick(M, bt(30), 0.46); noise(M, bt(30), 0.9, { f: [7000, 5000], type: 'hp', vol: 0.09, amp: t => Math.exp(-t * 5) }); bass([[30, 'C2', 0.7], [30.75, 'C2', 0.2], [31, 'G2', 0.4], [31.5, 'B2', 0.4]], 0.27);
lead([[30, 'C5', 0.2], [30.25, 'E5', 0.2], [30.5, 'G5', 0.4], [31, 'E5', 0.22], [31.25, 'G5', 0.22], [31.5, 'C6', 0.45]], { vol: 0.115 }); kick(M, bt(31), 0.36); snare(M, bt(30.5), 0.12); snare(M, bt(31.5), 0.17);
const bars = [[32, C, 'C2', 'G2'], [33, GE, 'C2', 'G2'], [34, F, 'F2', 'C2'], [35, F, 'F2', 'C2'], [36, F, 'F2', 'A2'], [37, G, 'G2', 'B2'], [38, A, 'A2', 'C3'], [39, G, 'G2', 'D2'], [40, C, 'C2', 'G2'], [41, C, 'C2', 'G2'], [42, F, 'F2', 'A2'], [43, G, 'G2', 'B2']];
for (const [b, c, lo, hi] of bars) { bass([[b, lo, 0.42], [b + 0.5, hi, 0.4]], 0.2); stab(b + 0.5, c, 0.3, 0.085); stab(b + 0.75, c, 0.16, 0.06); kick(M, bt(b), 0.35); snare(M, bt(b + 0.5), b < 43 ? 0.17 : 0.12); hat(M, bt(b + 0.25), 0.05); hat(M, bt(b + 0.75), 0.05); hat(M, bt(b), 0.03); }
lead([[32, 'G5', 0.4], [32.5, 'E5', 0.22], [32.75, 'F5', 0.22], [33, 'G5', 0.4], [33.5, 'C6', 0.42], [34, 'A5', 0.4], [34.5, 'F5', 0.22], [34.75, 'G5', 0.22], [35, 'A5', 0.4], [35.5, 'C6', 0.42],
  [36, 'F5', 0.22], [36.25, 'A5', 0.22], [36.5, 'C6', 0.42], [37, 'G5', 0.22], [37.25, 'B5', 0.22], [37.5, 'D6', 0.42], [38, 'A5', 0.22], [38.25, 'C6', 0.22], [38.5, 'E6', 0.42], [39, 'B5', 0.22], [39.25, 'D6', 0.22], [39.5, 'F6', 0.42],
  [40, 'E6', 0.9], [41, 'C6', 0.22], [41.25, 'D6', 0.22], [41.5, 'E6', 0.42], [42, 'C6', 0.42], [42.5, 'A5', 0.42], [43, 'B5', 0.22], [43.25, 'C6', 0.22], [43.5, 'D6', 0.4]], { vol: 0.11 });
for (const [b, n] of [[32, 'E4'], [33, 'F4'], [34, 'F4'], [35, 'F4'], [36, 'A4'], [37, 'B4'], [38, 'C5'], [39, 'D5'], [40, 'G5'], [42, 'A5']]) pulse(M, n, bt(b), bt(0.85), { duty: 0.25, vol: 0.06, s: 0.55, pan: 0.4, lp: 3000 }); // მეორე ხმა
// 44: ლოგო. სამი ნოტი, როგორც სამი მარცვალი: გარ-და-რი
chord(M, ['C3', 'G3', 'C4', 'E4', 'G4'], bt(44), bt(1.95), { vol: 0.07, d: 0.6, s: 0.4, r: 0.06 }); kick(M, bt(44), 0.46); noise(M, bt(44), 1.1, { f: [7000, 4500], type: 'hp', vol: 0.075, amp: t => Math.exp(-t * 4) });
for (const [b, n, l] of [[44, 'G5', 0.3], [44.5, 'C6', 0.3], [45, 'E6', 1.4]]) { lead([[b, n, l]], { vol: 0.1 }); both(q => bell(q, n, bt(b), { vol: q === E ? 0.05 : 0.13, len: 1.2 }), true); }
bass([[44, 'C2', 0.9], [45, 'G2', 0.4], [45.5, 'E2', 0.4], [46, 'F2', 0.9], [47, 'G2', 0.9], [48, 'C2', 1.6]], 0.2); stab(46, F, 0.7, 0.075); stab(46.5, F, 0.2, 0.065); stab(47, G, 0.7, 0.075); stab(47.5, G, 0.2, 0.065); chord(M, ['C4', 'F4', 'G4'], bt(48), bt(0.45), { vol: 0.07, s: 0.8 }); chord(M, ['C4', 'E4', 'G4', 'C5'], bt(48.5), bt(1.1), { vol: 0.065, d: 0.4, s: 0.35, r: 0.12 }); // 1-4-5 და გახსნა
lead([[46, 'A5', 0.4], [46.5, 'C6', 0.4], [47, 'B5', 0.4], [47.5, 'D6', 0.4], [48, 'C6', 1.2]], { vol: 0.09 }); for (const b of [46, 47, 48]) { kick(M, bt(b), 0.3); if (b < 48) snare(M, bt(b + 0.5), 0.1); hat(M, bt(b + 0.25), 0.04); hat(M, bt(b + 0.75), 0.04); }

// ---------- ეფექტები ----------
const gust = (t0, dur, vol, base = 620) => { for (const [p, m] of [[-0.7, 1], [0.7, 1.31]]) { const flt = svf(3.2); voice(S, t0, dur, t => flt(rnd() * 2 - 1, base * m * (1 + 0.45 * Math.sin(t * 2.1 * m + p) + 0.2 * Math.sin(t * 5.3 + p * 3))).bp * (0.65 + 0.35 * Math.sin(t * 3.1 * m)), { vol, pan: p, a: 0.05, d: 0.01, s: 1, r: 0.1 }); } };
const spark = (t0, k = 1) => ['E6', 'B6', 'G6', 'E7'].forEach((n, i) => bell(S, n, t0 + i * 0.05, { vol: 0.05 * k, len: 0.5, pan: i % 2 ? 0.5 : -0.5 }));
// გარდერობის კარი: ჭრიალი, ჰაერი, საკიდების წკარუნი
{ let ph = 0; voice(S, 0, 0.3, t => { ph += (210 + 260 * t / 0.3 + 30 * Math.sin(t * 90)) / SR; return ((ph % 1) * 2 - 1) * (0.4 + 0.6 * rnd()) * Math.sin(Math.PI * Math.min(1, t / 0.3)); }, { vol: 0.05, a: 0.01, d: 0.01, s: 1 }); }
thump(S, 0.005, 0.26); whoosh(S, 0, 0.42, { f: [300, 1500], vol: 0.2, peak: 0.35 }); [[13, 'A6'], [15, 'C7'], [18, 'G6'], [21, 'B6']].forEach(([f, n], i) => bell(S, n, fr(f), { vol: 0.075, len: 0.28, pan: i % 2 ? 0.6 : -0.6 })); whoosh(S, fr(12), 0.34, { f: [900, 2400], vol: 0.12 });
pop(S, fr(1)); pop(S, fr(26), { n: 'C5' }); pop(S, fr(28), { n: 'E5' });
sine(S, 'E5', fr(49), 0.24, { slide: -9, vol: 0.1, d: 0.2, s: 0.5 }); // მხრების აჩეჩვა
bell(S, 'E6', fr(83), { vol: 0.17, len: 1.2 }); bell(S, 'B6', fr(85), { vol: 0.1, len: 1 }); thump(S, fr(89), 0.16); // იდეა
whoosh(S, fr(95), 0.42, { f: [500, 3400], vol: 0.3, peak: 0.6 }); thump(S, fr(111), 0.3); spark(fr(108)); pop(S, fr(105)); pop(S, fr(109), { n: 'C5' }); bell(S, 'A6', fr(116), { vol: 0.08, len: 0.5 });
[129, 131.5, 134, 136].forEach((f, i) => step(S, fr(f), { vol: 0.26 - i * 0.035, pan: i * 0.3 })); whoosh(S, fr(128), 0.4, { f: [700, 2900], vol: 0.22, pan: 0.5, peak: 0.55 });
// გარეთ: ქარი, ყინულის ტკაცუნი, კბილების კაკუნი
noise(S, fr(144), 0.25, { f: [2600, 700], q: 1, vol: 0.18, amp: t => Math.exp(-t * 14) }); gust(fr(144), fr(96), 0.34); gust(fr(192), fr(25), 0.2, 950); pop(S, fr(156), { n: 'D4', vol: 0.2 }); thump(S, fr(156), 0.14);
for (let i = 0; i < 46; i++) { const k = i / 46, t = fr(161 + 27 * k ** 0.8) + rnd() * 0.02; noise(S, t, 0.012, { f: [5200 + rnd() * 3500, 6000], q: 3, vol: 0.05 + 0.09 * k, pan: rnd() * 1.4 - 0.7, amp: t => Math.exp(-t * 260) }); }
sine(S, 'A4', fr(161), fr(26), { slide: 24, vol: 0.055, a: 0.12, d: 0.1, s: 1, r: 0.02 }); bell(S, 'E7', fr(187), { vol: 0.12, len: 0.8 }); bell(S, 'B6', fr(187), { vol: 0.09, len: 0.7 });
thump(S, fr(192), 0.5); const teeth = (a, z, vol) => { for (let f = a, i = 0; f < z; f += 1, i++) sine(S, i % 2 ? 1850 : 1420, fr(f), 0.018, { vol: vol * (0.7 + rnd() * 0.5), a: 0.0008, d: 0.016, s: 0.05, r: 0.004, fm: 1.4, pan: i % 2 ? 0.15 : -0.15 }); }; teeth(186, 192, 0.1); teeth(192, 222, 0.17);
[223, 226, 229, 232, 235].forEach((f, i) => step(S, fr(f), { vol: 0.36 - i * 0.05, snow: true, pan: -i * 0.22 })); whoosh(S, fr(221), 0.5, { f: [2600, 700], vol: 0.24, pan: -0.5, peak: 0.35 });
// სახლში: კარის მოჯახუნება, ტელეფონი
[240, 242.5, 245].forEach((f, i) => step(S, fr(f), { vol: 0.24, pan: 0.6 - i * 0.3 })); thump(S, fr(243), 0.42); noise(S, fr(243), 0.16, { f: [420, 160], type: 'lp', vol: 0.35, amp: t => Math.exp(-t * 26) }); teeth(248, 262, 0.09); pop(S, fr(247)); pop(S, fr(250), { n: 'C5' }); whoosh(S, fr(247), 0.25, { vol: 0.1 });
whoosh(S, fr(262), 0.3, { f: [500, 2000], vol: 0.18 }); teeth(264, 276, 0.05); for (let i = 0; i < 9; i++) noise(S, fr(283 + i * 1.2), 0.018, { f: [2300 + i * 170, 2300], q: 3, vol: 0.42, amp: t => Math.exp(-t * 200) });
// დაჭერა: მოკლე, სუფთა ხმა სიჩუმეში
noise(S, fr(299), 0.4, { f: [900, 5200], q: 2, vol: 0.09, amp: t => (t / 0.4) ** 2 }); thump(S, fr(312), 0.5); sine(S, 1250, fr(312), 0.05, { slide: -14, vol: 0.32, a: 0.001, d: 0.045, s: 0.05 }); noise(S, fr(312), 0.02, { f: [3800, 2600], q: 1, vol: 0.3, amp: t => Math.exp(-t * 170) }); bell(S, 'G5', fr(313), { vol: 0.11, len: 0.7 }); bell(S, 'D6', fr(315), { vol: 0.08, len: 0.8 });
whoosh(S, fr(317), 0.3, { f: [700, 1800], vol: 0.08 });
// პიქსელების წვიმა: ბევრი პატარა წკარუნი, სულ უფრო ხშირად და მაღლა
const penta = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6', 'A6', 'C7'];
for (let i = 0; i < 74; i++) { const k = i / 74, f = 322 + 37 * k ** 0.62; pluck(S, penta[Math.min(10, Math.floor(k * 7 + rnd() * 4))], fr(f), { vol: 0.03 + 0.045 * k, len: 0.05 + rnd() * 0.05, duty: rnd() < 0.5 ? 0.125 : 0.5, pan: rnd() * 1.5 - 0.75, lp: 7000 }); }
noise(S, fr(334), fr(25), { f: [3000, 9000], q: 0.8, vol: 0.075, amp: t => (t / fr(25)) ** 1.5 }); [346, 351, 355.5].forEach((f, i) => { thump(S, fr(f), 0.18 + i * 0.04); });
thump(S, fr(360), 0.55); spark(fr(360), 1.6); spark(fr(364), 1); pop(S, fr(358)); pop(S, fr(362), { n: 'C5' }); thump(S, fr(369), 0.28);
// ამინდები: ყოველ ჭრაზე პატარა ხმა, ახტომის დაშვება და ამინდის ხმა ფონად
for (const f of [384, 408, 432, 444, 456, 468]) { whoosh(S, fr(f - 1.5), 0.16, { f: [900, 3600], vol: 0.17, peak: 0.4 }); pop(S, fr(f + 1), { n: 'E5', vol: 0.12 }); thump(S, fr(f + 5), 0.24); } thump(S, fr(404), 0.2); thump(S, fr(428), 0.2);
gust(fr(384), fr(24), 0.07); for (let i = 0; i < 8; i++) noise(S, bt(32 + i / 4), 0.05, { f: [7600, 7600], q: 6, vol: i % 2 ? 0.05 : 0.09, amp: t => Math.exp(-t * 60), pan: -0.3 }); // ზანზალაკები
noise(S, fr(408), fr(24), { f: [5200, 5200], type: 'hp', q: 0.7, vol: 0.055 }); for (let i = 0; i < 16; i++) sine(S, 1300 + rnd() * 1500, fr(409 + i * 1.4 + rnd()), 0.03, { slide: 9, vol: 0.05, d: 0.025, s: 0.1, pan: rnd() * 1.6 - 0.8 });
gust(fr(432), fr(12), 0.2, 720); const bird = (t0, n, p) => [0, 0.07, 0.14].forEach((d, i) => sine(S, hz(n) * (1 + i * 0.12), t0 + d, 0.05, { slide: i === 1 ? -4 : 5, vol: 0.06, a: 0.006, d: 0.04, s: 0.3, pan: p })); bird(fr(446), 'C7', 0.6); bird(fr(452), 'A6', -0.6); bird(fr(458), 'D7', -0.4); bird(fr(464), 'B6', 0.5); ['G6', 'D7', 'B6'].forEach((n, i) => bell(S, n, fr(469 + i * 3), { vol: 0.055, len: 0.7, pan: i - 1 }));
thump(S, fr(485), 0.24); thump(S, fr(487), 0.18); bird(fr(494), 'A6', 0.6);
// კამერა უკან მიდის, ლოგო
whoosh(S, fr(505), 0.8, { f: [2800, 350], vol: 0.34, peak: 0.45 }); thump(S, fr(528), 0.6); spark(fr(529), 1.9); [537, 539, 542, 544].forEach((f, i) => pop(S, fr(f), { n: ['E4', 'G4', 'A4', 'C5'][i], vol: 0.07 })); pop(S, fr(541), { vol: 0.13, pan: -0.6 }); thump(S, fr(548), 0.2); pop(S, fr(544), { vol: 0.13, pan: 0.6, n: 'C5' }); thump(S, fr(551), 0.18); pop(S, fr(549), { n: 'E5', vol: 0.13 }); bell(S, 'C7', fr(553), { vol: 0.06, len: 0.6 });

// ---------- სივრცე და ჩაწერა ----------
// ექო (3/4 დარტყმა) + მოკლე რევერბი E არხიდან მუსიკაში
{ const d = Math.round(bt(0.75) * SR), L = E.l, R = E.r; let a = 0, b = 0; for (let i = 0; i < N; i++) { const pl = i >= d ? L[i - d] : 0, pr = i >= d ? R[i - d] : 0; a += (pr - a) * 0.35; b += (pl - b) * 0.35; const x = L[i], y = R[i]; L[i] = x + a * 0.42; R[i] = y + b * 0.42; M.l[i] += (L[i] - x) * 1.1 + x * 0.2; M.r[i] += (R[i] - y) * 1.1 + y * 0.2; } }
const room = (B, wet) => { const D = [1557, 1617, 1491, 1422].map(d => Math.round(d * SR / 44100 * 1.05)), run = (x, off) => { const y = new Float64Array(N); for (const d of D) { const c = new Float64Array(d + off); let p = 0, lp = 0; for (let i = 0; i < N; i++) { const v = c[p]; lp += (v - lp) * 0.55; c[p] = x[i] + lp * 0.72; y[i] += v; p = (p + 1) % c.length; } } for (const d of [225 + off, 556 + off]) { const c = new Float64Array(d); let p = 0; for (let i = 0; i < N; i++) { const v = c[p], z = -y[i] * 0.5 + v; c[p] = y[i] + v * 0.5; y[i] = z; p = (p + 1) % d; } } return y; }; const l = run(B.l, 0), r = run(B.r, 23); for (let i = 0; i < N; i++) { B.l[i] += l[i] * wet; B.r[i] += r[i] * wet; } };
room(M, 0.035); room(S, 0.045);
// 12-დან 16-მდე მუსიკა მყისვე წყდება (ექოც), 26-ზე დაჭერისას ისევ
const mute = (a, z, d = 0.03) => { for (let i = Math.round(a * SR); i < z * SR; i++) { const t = i / SR, k = Math.min(1, (t - a) / d) * Math.min(1, (z - t) / 0.004); M.l[i] *= 1 - k; M.r[i] *= 1 - k; } }; mute(bt(12), bt(16)); mute(bt(25.9), bt(28), 0.04);
for (const B of [M, S]) for (const c of [B.l, B.r]) { let x1 = 0, y1 = 0; for (let i = 0; i < N; i++) { const y = c[i] - x1 + 0.9965 * y1; x1 = c[i]; y1 = y; c[i] = y; } const e = Math.round(0.03 * SR); for (let i = 0; i < e; i++) c[N - 1 - i] *= i / e; }
function wav(name, l, r) { const b = Buffer.alloc(44 + N * 8); b.write('RIFF', 0); b.writeUInt32LE(36 + N * 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 8, 28); b.writeUInt16LE(8, 32); b.writeUInt16LE(32, 34); b.write('data', 36); b.writeUInt32LE(N * 8, 40); for (let i = 0; i < N; i++) { b.writeFloatLE(l[i], 44 + i * 8); b.writeFloatLE(r[i], 48 + i * 8); } writeFileSync(path.join(OUT, name), b); }
mkdirSync(OUT, { recursive: true }); wav('music.wav', M.l, M.r); wav('sfx.wav', S.l, S.r);
const lvl = (B, a, z) => { let s = 0, p = 0; for (let i = Math.round(a * SR); i < z * SR; i++) { s += (B.l[i] ** 2 + B.r[i] ** 2) / 2; p = Math.max(p, Math.abs(B.l[i]), Math.abs(B.r[i])); } return `${(10 * Math.log10(s / ((z - a) * SR) + 1e-12)).toFixed(1)}/${(20 * Math.log10(p + 1e-9)).toFixed(1)}`; };
if (process.argv.includes('-v')) { console.log('დარტყმა   მუსიკა rms/peak   ეფექტი rms/peak'); for (let b = 0; b < 50; b += 2) console.log(String(b).padStart(3), lvl(M, bt(b), bt(b + 2)).padStart(16), lvl(S, bt(b), bt(b + 2)).padStart(16)); }
