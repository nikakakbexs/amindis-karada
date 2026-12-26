// პირველი ორი ვიდეოს პატარა ორკესტრი: აკორდები, უკულელეს ჩამოკვრა, რიტმი და „გარ-და-რი“-ს სამი ნოტი. sound.mjs და sound2.mjs იყენებს (მესამეს თავისი აქვს: soul.mjs).
// M: მუსიკის არხი, EM: მისი „დარბაზი“; BEAT / FPS: ერთი დარტყმის სიგრძე წამებში
import { bass, strum, chuck, marimba, kalimba, bell, whistle, pad, kick, clap, shaker, crash } from './synth.mjs';

export const CH = { C: ['G4', 'C4', 'E4', 'C5'], G: ['G4', 'D4', 'G4', 'B4'], Am: ['A4', 'C4', 'E4', 'A4'], F: ['A4', 'C4', 'F4', 'A4'], Dm: ['A4', 'D4', 'F4', 'A4'], G7: ['G4', 'D4', 'F4', 'B4'], Gm: ['G4', 'D4', 'G4', 'A#4'], Cadd: ['G4', 'D4', 'E4', 'C5'], Em: ['G4', 'B3', 'E4', 'B4'] };
export function band({ M, EM, BEAT, FPS }) {
  const wet = k => ({ send: [EM, k] });
  const bt = b => b * BEAT / FPS, SW = 0.57, sw = b => { const n = Math.floor(b), x = b - n; return bt(n + (x < 0.5 ? x * SW / 0.5 : SW + (x - 0.5) * (1 - SW) / 0.5)); }; // sw: მეორე ნახევარი ოდნავ იგვიანებს, მუსიკა „ხტუნავს“
  const low = (list, vol = 0.4) => { for (const [b, n, len = 0.42, v = 1] of list) bass(M, n, sw(b), bt(len), { vol: vol * v }); };
  const mal = (list, vol = 0.16, o = {}) => { for (const [b, n, v = 1] of list) marimba(M, n, sw(b), { vol: vol * v, pan: 0.18, ...wet(0.25), ...o }); };
  const kal = (list, vol = 0.15, o = {}) => { for (const [b, n, v = 1] of list) kalimba(M, n, sw(b), { vol: vol * v, pan: -0.2, ...wet(0.4), ...o }); };
  const sing = (list, vol = 0.12, o = {}) => whistle(M, list.map(([b, n, len, v = 1]) => [sw(b), n, sw(b + len) - sw(b) - 0.02, v]), { vol, pan: -0.06, ...wet(0.45), ...o });
  const up = (b, c, o) => strum(M, c, sw(b), { dir: -1, len: 0.3, vol: 0.075, ...wet(0.12), ...o }), down = (b, c, o) => strum(M, c, sw(b), { vol: 0.1, len: 0.62, ...wet(0.12), ...o });
  // უკულელეს ჩამოკვრა ერთ აკორდზე ორი დარტყმით: ქვე-მოთ, ქვემოთ-ზემოთ, ზემოთ-ქვემოთ-ზემოთ
  const jam = (b, c, k = 1) => { down(b, c, { vol: 0.105 * k }); down(b + 0.5, c, { vol: 0.06 * k, len: 0.26 }); up(b + 0.75, c, { vol: 0.07 * k }); chuck(M, sw(b + 1), { vol: 0.075 * k }); up(b + 1.25, c, { vol: 0.055 * k }); down(b + 1.5, c, { vol: 0.08 * k, len: 0.3 }); up(b + 1.75, c, { vol: 0.07 * k }); };
  const groove = (a, z, { k = 1, claps = true, kicks = true } = {}) => { for (let b = a; b < z; b += 0.5) { shaker(M, sw(b), (b % 1 ? 0.1 : 0.06) * k); shaker(M, sw(b + 0.25), 0.034 * k, 0.3); if (kicks && b % 1 === 0) kick(M, sw(b), ((b - a) % 2 ? 0.2 : 0.34) * k); if (claps && (b - a) % 2 === 1) clap(M, sw(b), 0.24 * k, [EM, 0.25]); } };
  const BRAND = [[0, 'G5'], [0.5, 'C6'], [1, 'E6']], brand = (b, v = 1) => { for (const [d, n] of BRAND) { kalimba(M, n, bt(b + d), { vol: 0.2 * v, ...wet(0.5) }); bell(M, n, bt(b + d), { vol: 0.07 * v, len: 1.4, ...wet(0.6) }); } };
  const HIT = (b, k = 1) => { strum(M, ['G4', 'E4', 'C5', 'G5'], bt(b), { vol: 0.19 * k, len: 1.5, gap: 0.012, ...wet(0.3) }); pad(M, ['C3', 'G3', 'C4', 'E4', 'G4', 'C5'], bt(b), bt(1.3), { vol: 0.042 * k, a: 0.008, r: 0.5, cut: 2800, ...wet(0.35) }); crash(M, bt(b), 0.16 * k, 2.2, [EM, 0.3]); kick(M, bt(b), 0.55 * k); clap(M, bt(b), 0.26 * k, [EM, 0.45]); };
  return { bt, sw, wet, low, mal, kal, sing, up, down, jam, groove, brand, HIT };
}
