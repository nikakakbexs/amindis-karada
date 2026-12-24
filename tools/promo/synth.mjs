// საკრავები და ხმაურები ვიდეოსთვის: ყველაფერი ფორმულებით იქმნება, არაფერი ჩაწერილი ან ნასესხები არ არის.
export const SR = 48000, TAU = Math.PI * 2;
let seed = 7; export const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const hz = n => { if (typeof n === 'number') return n; const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); return 440 * 2 ** ((NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12 - 69) / 12); };
export const bus = n => ({ l: new Float64Array(n), r: new Float64Array(n), n });
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

// fn(t, i) -> ხმა; env: შესვლა a, დაშვება d დონემდე s, გაქრობა r (წამებში). send: [ექოს არხი, რამდენი]
export function voice(out, t0, dur, fn, { vol = 0.2, pan = 0, a = 0.004, d = 0.08, s = 0.6, r = 0.03, send } = {}) {
  const i0 = Math.round(t0 * SR), n = Math.round((dur + r) * SR), gl = vol * Math.cos((pan + 1) * Math.PI / 4), gr = vol * Math.sin((pan + 1) * Math.PI / 4), [E, w] = send || [];
  for (let i = 0; i < n; i++) {
    const o = i0 + i, t = i / SR, v0 = fn(t, i); if (o < 0) continue; if (o >= out.n) break;
    const v = v0 * (t < a ? t / a : t < a + d ? 1 - (1 - s) * (t - a) / d : s) * (t > dur ? 1 - (t - dur) / r : 1);
    out.l[o] += v * gl; out.r[o] += v * gr; if (E) { E.l[o] += v * gl * w; E.r[o] += v * gr * w; }
  }
}
// ყოველთვის მდგრადი ფილტრი: დაბალი (lp), შუა (bp), მაღალი (hp) სიხშირეები
export function svf(q) { let s1 = 0, s2 = 0; const k = 1 / q, r = {}; return (x, f) => { const g = Math.tan(Math.PI * Math.min(0.45, f / SR)), a1 = 1 / (1 + g * (g + k)), v3 = x - s2, v1 = a1 * s1 + a1 * g * v3, v2 = s2 + g * v1; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; r.lp = v2; r.bp = v1; r.hp = x - k * v1 - v2; return r; }; }
export function noise(out, t0, dur, { f = [1000, 1000], q = 0.8, type = 'bp', amp = () => 1, ...o } = {}) { const flt = svf(q); voice(out, t0, dur, t => flt(rnd() * 2 - 1, f[0] * (f[1] / f[0]) ** Math.min(1, t / dur))[type] * amp(t), { a: 0.003, d: 0.01, s: 1, r: 0.02, ...o }); }
export function sine(out, n, t0, dur, { slide = 0, fm = 0, ...o } = {}) { const f0 = hz(n); let ph = 0; voice(out, t0, dur, t => { ph += f0 * 2 ** (slide * Math.min(1, t / dur) / 12) / SR; return Math.sin(TAU * ph + fm * Math.sin(TAU * ph * 2.01) * Math.exp(-t * 9)); }, o); }

// ---------- სიმებიანი: უკულელე, ბასი (კარპლუს-სტრონგის მეთოდი: მოკლე ხმაური სიმის სიგრძის მარყუჟში ტრიალებს და ქრება) ----------
function string(out, n, t0, { len = 1, t60 = 1.3, soft = 0.45, bright = 0.6, pick = 0.17, body = 0, sub = 0, loud = 0.33, ...o }) {
  const f = hz(n), P = SR / f - soft, N = Math.floor(P), fr = P - N, buf = new Float64Array(N + 2), g = 10 ** (-3 / (f * t60)); let y = 0; const ex = new Float64Array(N + 1), k = 0.12 + 0.86 * bright;
  for (let p = 0; p < 2; p++) for (let i = 0; i <= N; i++) { if (!p) ex[i] = rnd() * 2 - 1; y += (ex[i] - y) * k; if (p) ex[i] = y; } // ტრიალში გავლილი, რომ ნაპირი არ ტკაცუნობდეს
  const pk = Math.max(1, Math.round(pick * N)); let e = 0; for (let i = 0; i <= N; i++) { buf[i] = ex[i] - ex[(i + N + 1 - pk) % (N + 1)]; e += buf[i] ** 2; } e = loud / Math.sqrt(e / N); for (let i = 0; i <= N; i++) buf[i] *= e;
  let w = 0, last = 0, dc = 0, ph = 0; const L = N + 2, b1 = svf(3), b2 = svf(4), rel = len;
  voice(out, t0, len, t => {
    const a = buf[w], b = buf[(w + 1) % L], x = a + (b - a) * (1 - fr), v = g * (x * (1 - soft) + last * soft); last = x; buf[(w + N + 1) % L] = v; w = (w + 1) % L; dc += (x - dc) * 0.002; let s = x - dc;
    if (body) s = s * (1 - body * 0.4) + body * (b1(s, 310).bp * 0.9 + b2(s, 620).bp * 0.55); if (sub) { ph += f / SR; s = s * (1 - sub * 0.5) + sub * Math.sin(TAU * ph) * Math.exp(-t * 2.6 / t60) * 0.75; } return s;
  }, { a: 0.0015, d: 0.001, s: 1, r: Math.min(0.09, rel * 0.4), ...o });
}
export const uke = (out, n, t0, o = {}) => string(out, n, t0, { len: 0.9, t60: 1.15, soft: 0.42, bright: 0.62, body: 0.55, loud: 1.3, vol: 0.16, ...o });
export const bass = (out, n, t0, len, o = {}) => string(out, n, t0, { len, t60: 2.2, soft: 0.5, bright: 0.34, pick: 0.21, sub: 0.62, loud: 0.42, vol: 0.42, ...o });
// ჩამოკვრა: dir 1 ქვემოთ, -1 ზემოთ; len მოკლე = ჩახშობილი
export function strum(out, ns, t0, { dir = 1, vol = 0.1, len = 0.8, gap = 0.013, bright = 0.6, pan = 0, ...o } = {}) { const q = dir > 0 ? ns : [...ns].reverse(); q.forEach((n, i) => uke(out, n, t0 + i * gap, { vol: vol * (1 - i * 0.05) * (0.94 + rnd() * 0.12), len, bright: bright * (dir > 0 ? 1 : 1.12), pan: pan + (i - 1.5) * 0.13, ...o })); }
export const chuck = (out, t0, { vol = 0.1, pan = 0 } = {}) => { noise(out, t0, 0.05, { f: [2100, 1300], q: 1.1, vol: vol * 1.2, pan, amp: t => Math.exp(-t * 85) }); ['G4', 'C5', 'E5'].forEach((n, i) => uke(out, n, t0 + i * 0.006, { vol: vol * 0.5, len: 0.035, pan })); };

// ---------- დასარტყამი მელოდიურები ----------
const modes = (out, n, t0, P, { len = 0.8, vol = 0.14, click = 0, ...o } = {}) => { const f = hz(n); voice(out, t0, len, t => { let v = 0; for (const [m, a, l] of P) if (f * m < 19000) v += a * Math.sin(TAU * f * m * t) * Math.exp(-t * 6.9 / l); return v + (click ? (rnd() * 2 - 1) * click * Math.exp(-t * 700) : 0); }, { vol, a: 0.0012, d: 0.001, s: 1, r: 0.05, ...o }); };
export const marimba = (out, n, t0, o = {}) => { const l = clamp(1.15 - Math.log2(hz(n) / 130) * 0.2, 0.28, 1.2); modes(out, n, t0, [[1, 1, l], [3.93, 0.28, l * 0.28], [9.4, 0.1, l * 0.1]], { len: l, click: 0.16, vol: 0.2, ...o }); };
export const kalimba = (out, n, t0, o = {}) => modes(out, n, t0, [[1, 1, 1.25], [2.01, 0.12, 0.6], [5.43, 0.17, 0.16], [8.9, 0.05, 0.06]], { len: 1.2, click: 0.12, vol: 0.17, ...o });
export const bell = (out, n, t0, o = {}) => { const l = o.len ?? 1.4; modes(out, n, t0, [[1, 1, l], [2.76, 0.36, l * 0.55], [5.4, 0.17, l * 0.3], [8.93, 0.07, l * 0.16]], { vol: 0.1, ...o, len: l }); };
export const block = (out, n, t0, o = {}) => modes(out, n, t0, [[1, 1, 0.09], [2.6, 0.5, 0.05]], { len: 0.09, click: 0.25, vol: 0.2, ...o }); // ხის ყუთი

// ---------- სტვენა: ერთი უწყვეტი ხაზი, ნოტიდან ნოტზე სრიალით. list: [[დრო, ნოტი, ხანგრძლივობა, ძალა]] ----------
export function whistle(out, list, { vol = 0.13, pan = 0, send, vib = 0.22 } = {}) {
  let ph = 0, f = hz(list[0][1]) * 0.94, amp = 0; const flt = svf(14), i0 = Math.round(list[0][0] * SR), end = list.at(-1), i1 = Math.round((end[0] + end[2] + 0.12) * SR), gl = vol * Math.cos((pan + 1) * Math.PI / 4), gr = vol * Math.sin((pan + 1) * Math.PI / 4); let k = 0;
  for (let i = i0; i < i1 && i < out.n; i++) {
    const t = i / SR; while (k + 1 < list.length && t >= list[k + 1][0]) k++; const [at, n, dur, v = 1] = list[k], q = t - at, on = q < dur, goal = hz(n) * 2 ** (vib * Math.sin(TAU * 5.4 * q) * clamp((q - 0.16) / 0.2) / 12 - (on ? 0 : clamp((q - dur) / 0.1) * 0.06));
    f += (goal - f) * 0.0011; amp += ((on ? v * (0.82 + 0.18 * Math.exp(-q * 7)) : 0) - amp) * (on ? 0.0016 : 0.0009); ph += f / SR; const br = flt(rnd() * 2 - 1, f).bp;
    const s = amp * (Math.sin(TAU * ph) + 0.07 * Math.sin(TAU * 2 * ph) + 0.03 * Math.sin(TAU * 3 * ph) + br * (0.34 + 0.9 * Math.exp(-q * 30))); out.l[i] += s * gl; out.r[i] += s * gr; if (send) { send[0].l[i] += s * gl * send[1]; send[0].r[i] += s * gr * send[1]; }
  }
}
// ტრომბონი საყვირის ყუჩით („უა-უა“). bend: ბოლოში ტონი ჩამოვარდება (ნახევარტონებში)
export function wah(out, n, t0, dur, { vol = 0.2, bend = 0, vib = 0, ...o } = {}) {
  const f0 = hz(n), a = svf(3.4), b = svf(5); let ph = 0, y = 0; voice(out, t0, dur, t => {
    const k = t / dur, f = f0 * 2 ** ((-0.7 * Math.exp(-t * 26) + bend * clamp((k - 0.45) / 0.55) ** 1.6 + vib * Math.sin(TAU * 5.2 * t) * clamp((t - 0.18) / 0.2)) / 12), open = Math.sin(Math.PI * clamp(k * 1.02) ** 0.62); ph += f / SR; if (ph >= 1) ph--; const dt = f / SR; let s = 2 * ph - 1; if (ph < dt) { const q = ph / dt; s -= q + q - q * q - 1; } else if (ph > 1 - dt) { const q = (ph - 1) / dt; s -= q * q + q + q + 1; }
    y += (s - y) * 0.45; return Math.tanh((a(y, 330 + 1050 * open).lp * 0.75 + b(y, 620 + 900 * open).bp * 0.5) * 1.5);
  }, { vol, a: 0.03, d: 0.05, s: 0.9, r: 0.07, ...o });
}
// რბილი სიმები ფონად
export const pad = (out, ns, t0, dur, { vol = 0.05, cut = 1700, a = 0.35, r = 0.5, ...o } = {}) => ns.forEach((n, j) => { for (const [d, pan] of [[-0.09, -0.7], [0.08, 0.7], [0, 0]]) { const f = hz(n) * 2 ** (d / 12), flt = svf(0.7); let ph = rnd(); voice(out, t0, dur, t => { ph += f / SR * (1 + 0.0016 * Math.sin(t * 4.7 + j)); return flt((ph % 1) * 2 - 1, typeof cut === 'function' ? cut(t / dur) : cut).lp; }, { vol, pan: pan * 0.8, a, d: 0.01, s: 1, r, ...o }); } });

// ---------- დრამი ----------
export const kick = (out, t0, vol = 0.4) => { let ph = 0; voice(out, t0, 0.22, t => { ph += (47 + 88 * Math.exp(-t * 38)) / SR; return Math.sin(TAU * ph) * Math.exp(-t * 14); }, { vol, a: 0.0012, d: 0.01, s: 1, r: 0.03 }); sine(out, 330, t0, 0.06, { slide: -13, vol: vol * 0.42, a: 0.001, d: 0.045, s: 0.05, r: 0.02 }); noise(out, t0, 0.012, { f: [2400, 900], type: 'lp', vol: vol * 0.3, amp: t => Math.exp(-t * 320) }); };
export const clap = (out, t0, vol = 0.2, send) => { for (const [d, p] of [[0, -0.5], [0.006, 0.5], [0.003, 0]]) for (const [q, v, l] of [[0, 0.7, 230], [0.0095, 0.75, 230], [0.0205, 1, 34]]) noise(out, t0 + q + d * 0.6, 0.13, { f: [1500 + p * 260, 1150], q: 1.5, vol: vol * v * 2.1, pan: p, amp: t => Math.exp(-t * l), send }); };
export const shaker = (out, t0, vol = 0.05, pan = 0.25) => noise(out, t0 - 0.014, 0.085, { f: [6200, 7600], type: 'hp', q: 0.7, vol: vol * 1.9, pan, amp: t => (t < 0.022 ? (t / 0.022) ** 1.5 : Math.exp(-(t - 0.022) * 48)) });
export const brush = (out, t0, vol = 0.12) => noise(out, t0, 0.16, { f: [3000, 2300], q: 0.55, vol, amp: t => Math.exp(-t * 24) });
export const crash = (out, t0, vol = 0.12, len = 1.8, send) => { for (const p of [-0.6, 0.6]) noise(out, t0, len, { f: [7200 + p * 900, 5200], type: 'hp', q: 0.7, vol: vol * 0.8, pan: p, amp: t => Math.exp(-t * 3.4 / len * 1.4), send }); [3130, 4210, 5170, 6890, 8340].forEach((f, i) => { let ph = rnd(); voice(out, t0, len * 0.7, t => { ph += f / SR; return Math.sin(TAU * ph + 1.6 * Math.sin(TAU * ph * 0.7131)) * Math.exp(-t * 5); }, { vol: vol * 0.1, pan: (i - 2) * 0.3, a: 0.001, d: 0.001, s: 1 }); }); };
export const swell = (out, t0, dur, vol = 0.1) => { for (const p of [-0.6, 0.6]) noise(out, t0, dur, { f: [4200, 8800], type: 'hp', q: 0.7, vol, pan: p, amp: t => (t / dur) ** 2.6, r: 0.008 }); };

// ---------- ეფექტები ----------
export const thump = (out, t0, vol = 0.3) => { let ph = 0; voice(out, t0, 0.15, t => { ph += (60 + 84 * Math.exp(-t * 40)) / SR; return Math.sin(TAU * ph) * Math.exp(-t * 21); }, { vol, a: 0.001, d: 0.01, s: 1 }); noise(out, t0, 0.05, { f: [700, 300], type: 'lp', vol: vol * 0.5, amp: t => Math.exp(-t * 50) }); };
export const pop = (out, t0, { n = 'A4', vol = 0.13, pan = 0 } = {}) => { sine(out, n, t0, 0.06, { slide: 11, vol, pan, a: 0.0015, d: 0.05, s: 0.1, r: 0.02 }); noise(out, t0, 0.008, { f: [3000, 2000], vol: vol * 0.25, pan, amp: t => Math.exp(-t * 420) }); };
export const whoosh = (out, t0, dur, { f = [500, 2600], vol = 0.2, pan = 0, to = pan, peak = 0.5, q = 1.1 } = {}) => { const e = t => { const k = Math.min(1, t / dur); return k < peak ? (k / peak) ** 2 : ((1 - k) / (1 - peak)) ** 1.6; }; noise(out, t0, dur, { f, q, vol: vol * 0.8, pan, a: 0.01, amp: t => e(t) * (1 - 0.5 * t / dur) }); noise(out, t0, dur, { f: f.map(v => v * 1.3), q, vol: vol * 0.8, pan: to, a: 0.01, amp: t => e(t) * (0.5 + 0.5 * t / dur) }); };
export const cloth = (out, t0, vol = 0.2, pan = 0) => { noise(out, t0, 0.13, { f: [1500, 420], q: 0.7, vol, pan, amp: t => Math.exp(-t * 26) * (0.75 + 0.25 * Math.sin(t * 260)) }); noise(out, t0 + 0.035, 0.09, { f: [2600, 1500], q: 0.8, vol: vol * 0.35, pan, amp: t => Math.exp(-t * 36) }); };
export const step = (out, t0, { vol = 0.14, kind = 'path', pan = 0 } = {}) => { if (kind !== 'snow') thump(out, t0, vol * 0.9); noise(out, t0, 0.07, { f: kind === 'snow' ? [2400, 1100] : kind === 'path' ? [1900, 1300] : [900, 500], q: 0.8, vol: vol * (kind === 'room' ? 0.7 : 1), pan, amp: t => Math.exp(-t * (kind === 'room' ? 70 : 40)) * (kind === 'room' ? 1 : 0.4 + 0.6 * rnd()) }); };
export const breath = (out, t0, dur, { vol = 0.1, inn = false, pan = 0 } = {}) => { for (const [f, q, v] of [[inn ? 1700 : 1050, 1.6, 1], [inn ? 3100 : 2500, 2.2, 0.45]]) noise(out, t0, dur, { f: [f * (inn ? 0.8 : 1.12), f * (inn ? 1.15 : 0.78)], q, vol: vol * v, pan, amp: t => { const k = Math.min(1, t / dur); return inn ? k ** 1.3 * clamp((1 - k) * 9) : clamp(k * 9) * (1 - k) ** 1.5; } }); };
export const drip = (out, t0, { vol = 0.07, pan = 0 } = {}) => sine(out, 900 + rnd() * 700, t0, 0.055, { slide: 11, vol, pan, a: 0.001, d: 0.05, s: 0.05, r: 0.01 });
export const spark = (out, t0, k = 1, send) => ['E6', 'B6', 'G6', 'E7', 'C7', 'G7'].forEach((n, i) => bell(out, n, t0 + i * 0.045, { vol: 0.034 * k * (1 - i * 0.08), len: 0.7, pan: i % 2 ? 0.55 : -0.55, send }));
export const tick = (out, t0, { vol = 0.1, hi = true, pan = 0 } = {}) => modes(out, hi ? 2350 : 1850, t0, [[1, 1, 0.045], [1.83, 0.6, 0.025]], { len: 0.05, click: 0.5, vol, pan });
export const bird = (out, t0, n, pan, vol = 0.045, send) => [0, 0.075, 0.15].forEach((d, i) => sine(out, hz(n) * (1 + i * 0.11), t0 + d, 0.055, { slide: i === 1 ? -4 : 5, vol, a: 0.008, d: 0.04, s: 0.4, r: 0.02, pan, send }));
export const gust = (out, t0, dur, vol, base = 620) => { for (const [p, m] of [[-0.7, 1], [0.7, 1.31]]) { const flt = svf(2.6); voice(out, t0, dur, t => flt(rnd() * 2 - 1, base * m * (1 + 0.42 * Math.sin(t * 2.1 * m + p) + 0.2 * Math.sin(t * 5.3 + p * 3))).bp * (0.65 + 0.35 * Math.sin(t * 3.1 * m)), { vol, pan: p, a: 0.12, d: 0.01, s: 1, r: 0.2 }); } };
// ჭრიჭინები: სიცხის ხმა
export const cicada = (out, t0, dur, vol = 0.05) => { for (const [f, p, m] of [[4700, -0.6, 31], [5450, 0.55, 37], [6100, 0.1, 43]]) { const flt = svf(9); voice(out, t0, dur, t => flt(rnd() * 2 - 1, f).bp * (0.5 + 0.5 * Math.sin(TAU * m * t)) ** 2 * (0.62 + 0.38 * Math.sin(t * 2.4 + p * 5)), { vol, pan: p, a: 0.35, d: 0.01, s: 1, r: 0.3 }); } };
export const teeth = (out, t0, t1, vol) => { for (let t = t0, i = 0; t < t1; t += 1 / 30, i++) block(out, i % 2 ? 1750 : 1380, t, { vol: vol * (0.7 + rnd() * 0.5), pan: i % 2 ? 0.15 : -0.15 }); };

// ---------- სივრცე: რვა დაგვიანების ხაზი ერთმანეთში ირევა (რბილი დარბაზი) ----------
export function hall(B, E, { t60 = 1.5, wet = 1, damp = 0.42, pre = 0.012 } = {}) {
  const n = B.n, D = [1423, 1657, 1879, 2137, 2389, 2647, 2917, 3181], L = D.map(d => new Float64Array(d)), p = new Int32Array(8), lp = new Float64Array(8), g = D.map(d => 10 ** (-3 * d / (SR * t60))), o = new Float64Array(8), z = Math.round(pre * SR); let hl = 0, hr = 0;
  for (let i = 0; i < n; i++) {
    const xl = i >= z ? E.l[i - z] : 0, xr = i >= z ? E.r[i - z] : 0; let sum = 0; for (let k = 0; k < 8; k++) { const v = L[k][p[k]]; lp[k] += (v - lp[k]) * (1 - damp); o[k] = lp[k] * g[k]; sum += o[k]; } sum *= 0.25;
    for (let k = 0; k < 8; k++) { L[k][p[k]] = (k & 1 ? xr : xl) + o[k] - sum; p[k] = (p[k] + 1) % D[k]; } const wl = o[0] - o[2] + o[4] - o[6], wr = o[1] - o[3] + o[5] - o[7]; hl += (wl - hl) * 0.02; hr += (wr - hr) * 0.02; B.l[i] += (wl - hl) * 0.32 * wet; B.r[i] += (wr - hr) * 0.32 * wet;
  }
}
export function clean(B, fade = 0.03) { for (const c of [B.l, B.r]) { let x1 = 0, y1 = 0; for (let i = 0; i < B.n; i++) { const y = c[i] - x1 + 0.9962 * y1; x1 = c[i]; y1 = y; c[i] = y; } const e = Math.round(fade * SR); for (let i = 0; i < e; i++) c[B.n - 1 - i] *= i / e; } } // ყველაზე დაბალი გუგუნი იჭრება, ბოლო რბილად ქრება
export function wav({ l, r, n }) { const b = Buffer.alloc(44 + n * 8); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 8, 28); b.writeUInt16LE(8, 32); b.writeUInt16LE(32, 34); b.write('data', 36); b.writeUInt32LE(n * 8, 40); for (let i = 0; i < n; i++) { b.writeFloatLE(l[i], 44 + i * 8); b.writeFloatLE(r[i], 48 + i * 8); } return b; }
