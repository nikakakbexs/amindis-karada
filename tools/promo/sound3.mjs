// მესამე ვიდეოს ხმა („დეითი“): რბილი სოული, პიანინო და ბასი (soul.mjs); დროის ბადე: timeline3.js.
// შედეგი: out3/music.wav, out3/sfx.wav (48 kHz, სტერეო). node sound3.mjs -v ბეჭდავს სიმაღლეს ორ-ორ დარტყმაზე.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { FPS, BEAT, BEATS, LEN, START as T, SENT, READ, REPLY, TOUCH, DAY_END, GUST, COLD, OFFER, GIVE, FLY, ASKS, LIES, THINK, CHOOSE, LEND, GIVE2, ASKS2, SAID } from './timeline3.js';
import { SR, bus, hall, clean, wav, hz, noise, bell, crash, thump, pop, whoosh, cloth, step, breath, spark, tick, gust, teeth } from './synth.mjs';
import { soul, CH, rhodes, snap, hat } from './soul.mjs';
import { shots } from './shots.mjs';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out3'), N = Math.round(LEN / FPS * SR), M = bus(N), S = bus(N), EM = bus(N), ES = bus(N), wets = k => ({ send: [ES, k] }), fr = (shot, f) => (T[shot] * BEAT + f) / FPS;
const { bt, sw, wet, keys, low, comp, drums, sing, lick, warm, brand, HIT, rise, heart } = soul({ M, EM, BEAT, FPS });
const HOOK = [[0, 'A5', 0.75], [0.75, 'G5', 0.25], [1, 'E5', 0.75], [1.75, 'D5', 0.25], [2, 'E5', 0.5], [2.5, 'G5', 0.75], [3.25, 'D5', 0.25], [3.5, 'C5', 0.48]], half = HOOK.slice(0, 4); // სიყვარულის მელოდია სხვადასხვა ადგილას ბრუნდება
const run = (b, ns, vol = 0.12) => lick(ns.map((n, i) => [b + i / 4, n, 0.35, 0.8 + i * 0.07]), vol);

// ---------- მუსიკა ----------
// ბიჭი წერს (0-5): მარტო პიანინო; გაგზავნის მერე (2.1) გული უცემს და ყველაფერი ელოდება
keys(0, 'F', 1.9, { vol: 0.13, roll: 0.05 }); low([[0, 'F2', 1.6, 0.8]]); lick([[0.5, 'E5', 0.5], [0.75, 'G5', 0.5], [1, 'A5', 0.9], [1.75, 'G5', 0.4]], 0.15);
keys(2, 'Am', 2.8, { vol: 0.115, roll: 0.04, force: 0.5 }); warm(2.1, 2.7, ['A2', 'E3', 'B3', 'C4'], 0.04, 1200); heart(2.5, 5); lick([[3, 'C5'], [3.5, 'B4'], [4, 'C5'], [4.5, 'D5']], 0.12);
// გოგო კითხულობს (5-7.9), „სიამოვნებით!“ 8-ზე: რიტმი იწყება
comp(5, 'Dm', 2, 0.85); keys(7, 'G', 0.9, { vol: 0.1 }); low([[7, 'G2', 0.7]]); drums(5, 7, { k: 0.45, kicks: false, back: false }); lick([[5.5, 'A5', 0.5], [6, 'F5', 0.5], [6.5, 'E5', 0.5]], 0.13); run(7, ['G4', 'B4', 'D5', 'F5']); rise(7);
HIT(8, 'F', 0.6); comp(8, 'F', 1, 0.95); comp(9, 'Em', 1, 0.95); drums(8, 10, { k: 0.75 }); sing(half, 0.12, 8);
// იცვამს (10-14): 11-ზე მოსაცმელი მხრებზეა
keys(10, 'Dm', 0.45); keys(10.5, 'G', 0.45); low([[10, 'D2', 0.4], [10.5, 'G2', 0.4]]); run(10, ['A4', 'C5', 'D5', 'G5']); rise(10); HIT(11, 'F', 0.8); comp(11, 'F', 1); comp(12, 'E7', 1); comp(13, 'Am', 1); drums(11, 14); sing([[0.5, 'C6', 0.5], [1, 'B5', 0.75], [1.75, 'G#5', 0.25], [2, 'A5', 0.85]], 0.12, 11);
// კინო (14-21): ნახევარი ტემპით; 16.4 ხელები ერთმანეთს ეხება და მუსიკა სუნთქვას იკავებს; 17.5-დან დრო გარბის
warm(14, 2.3, ['F3', 'C4', 'E4', 'A4'], 0.035); keys(14, 'F', 0.95, { roll: 0.035 }); keys(15, 'Em', 1.2, { roll: 0.035 }); low([[14, 'F2', 0.8], [15, 'E2', 0.8]]); sing(half, 0.105, 14); for (const b of [14.5, 15.5]) snap(M, bt(b), 0.1, [EM, 0.5]);
{ const b = T.movie + TOUCH / BEAT; ['C4', 'E4', 'G4', 'B4', 'D5', 'E5', 'G5', 'B5'].forEach((n, i) => rhodes(M, n, bt(b + i * 0.11), 1.4, { vol: 0.1, force: 0.6, ...wet(0.6) })); heart(b + 0.12, b + 1.1, 0.36); warm(b, 1.1, ['C3', 'G3', 'B3', 'E4'], 0.045, 2100); }
drums(17.5, 20.5, { k: 0.8 }); ['Dm', 'Em', 'F'].forEach((c, k) => { comp(17.5 + k, c, 1, 0.8); for (let i = 0; i < 8; i++) rhodes(M, hz(CH[c][1 + [0, 1, 2, 3, 2, 3, 1, 2][i]]) * 2, bt(17.5 + k + i / 8), 0.25, { vol: 0.055 + (i % 4 ? 0 : 0.02), force: 0.8, ...wet(0.3) }); }); keys(20.5, 'G', 0.45, { vol: 0.09 }); low([[20.5, 'G2', 0.4]]); sing([[0, 'F5', 0.5], [0.5, 'A5', 0.5], [1, 'G5', 0.75], [1.75, 'B5', 0.25], [2, 'C6', 0.9]], 0.1, 17.5);
// ქუჩა, ღამე (21-23.3): მარტო ბასი და ტკაცუნი; ქარზე იყინება; 27: მოსაცმელი უკვე გოგოზეა
const stroll = b => { low([[0, 'A2', 0.4], [0.5, 'C3', 0.2, 0.85], [0.75, 'D3', 0.2, 0.85], [1, 'E3', 0.4], [1.5, 'G2', 0.2, 0.85], [1.75, 'G#2', 0.2, 0.85], [2, 'A2', 0.3]].map(([x, ...r]) => [x + b, ...r]), 0.34); for (const x of [0.5, 1.5]) snap(M, bt(b + x), 0.15, [EM, 0.45]); for (let x = 0; x < 2.25; x += 0.25) hat(M, sw(b + x), x % 0.5 ? 0.06 : 0.12); keys(b + 0.25, 'Am', 0.18, { vol: 0.07 }); keys(b + 1.25, 'Am', 0.18, { vol: 0.07 }); };
const freeze = (b, len, k = 1) => { keys(b, 'Fm', len, { vol: 0.12 * k, force: 1, roll: 0.012, ...wet(0.6) }); warm(b, len, ['F2', 'C3', 'G#3', 'G4'], 0.045 * k, q => 2300 - 1500 * q, { a: 0.02 }); for (let i = 0; i < len * 7; i++) bell(M, i % 2 ? 'G6' : 'C7', bt(b + 0.3 + i / 8), { vol: 0.028 * k * (1 - i / (len * 9)), len: 0.5, pan: i % 2 ? 0.5 : -0.5, ...wet(0.6) }); };
stroll(21); freeze(T.exit + GUST / BEAT, 1.9); { const b = T.exit + OFFER / BEAT; keys(b, 'Dm', 0.6); low([[b, 'D2', 0.5]]); } keys(26, 'G', 0.8); low([[26, 'G2', 0.35], [26.5, 'B2', 0.35]]); run(26, ['G4', 'B4', 'D5', 'E5']); rise(26);
HIT(27, 'F', 0.7); comp(27, 'F', 1); comp(28, 'Em', 1); drums(27, 29, { k: 0.85 }); sing(half, 0.12, 27);
// „მ-მე? ა-არა!“ (29-34): რიტმი ჩერდება, აკორდები კი ნახევარი ტონით „სრიალებს“
low([[29, 'D2', 0.3], [29.75, 'D3', 0.15, 0.8], [30, 'D2', 0.3], [30.75, 'G2', 0.3, 0.9]], 0.34); for (const b of [29.5, 30.5]) { snap(M, bt(b), 0.14, [EM, 0.4]); keys(b, 'Dm', 0.16, { vol: 0.08 }); } keys(31, 'G', 0.3, { vol: 0.07 });
[[31.4, 'Em'], [31.9, 'Ebm'], [32.4, 'Dm'], [33, 'Db']].forEach(([b, c], i) => { keys(b, c, i < 3 ? 0.3 : 0.9, { vol: 0.115, force: 0.95 }); low([[b, CH[c][0], i < 3 ? 0.3 : 0.8, 1, i < 3 ? 0 : 5]], 0.34); if (i < 3) snap(M, bt(b + 0.25), 0.11, [EM, 0.4]); });
// ნანობს (34-40): მინორი; 36: სვიტერზე ოცნებობს და ცოტა ხნით თბება
keys(34, 'Am', 0.95, { roll: 0.04 }); keys(35, 'E7', 0.95, { roll: 0.04 }); low([[34, 'A2', 0.9], [35, 'G#2', 0.9]]); lick([[34, 'E5', 0.5], [34.5, 'C5', 0.5], [35, 'B4', 0.9]], 0.15);
keys(36, 'Gm', 0.95, { roll: 0.03 }); keys(37, 'C7', 0.95, { roll: 0.03 }); low([[36, 'G2', 0.9], [37, 'C3', 0.9]]); warm(36, 1.9, ['A#3', 'D4', 'F4'], 0.035, 1900); sing([[36, 'D5', 0.5], [36.5, 'F5', 0.5], [37, 'A5', 0.75], [37.75, 'G5', 0.25]], 0.105); keys(38, 'Fm', 1.6, { roll: 0.04, vol: 0.11 }); low([[38, 'F2', 0.8]]); lick([[38, 'G5', 0.5], [38.5, 'F5', 0.4]], 0.13);
{ const b = T.regret + (THINK + 50) / BEAT; low([[b, 'D#2', 0.4], [b + 0.45, 'D2', 0.6, 1, 6]], 0.36); snap(M, bt(b + 0.45), 0.13, [EM, 0.5]); }
// შემდეგ დეითზე (40-46); 42: ხატულა და „გარ-და-რი“
low([[40, 'G2', 0.3], [40.75, 'A2', 0.2, 0.8], [41, 'B2', 0.4, 0.9], [41.5, 'D3', 0.3, 0.8]], 0.32); keys(40, 'G', 0.5, { vol: 0.09 }); lick([[40.25, 'D5'], [40.5, 'E5'], [41, 'G5'], [41.25, 'A5'], [41.5, 'B5']], 0.13); for (const b of [40.5, 41.5]) snap(M, bt(b), 0.13, [EM, 0.4]); rise(41, 1, 0.06);
keys(42, 'C', 1.9, { vol: 0.1, roll: 0.03 }); warm(42, 1.95, ['G3', 'B3', 'D4', 'E4'], 0.04, 2300); brand(42); low([[42, 'C3', 0.9], [43, 'G2', 0.4], [43.5, 'C3', 0.4]]); comp(44, 'Am', 1, 0.9); comp(45, 'G', 1, 0.9); drums(44, 46, { k: 0.65, kicks: false }); lick([[44, 'E5'], [44.75, 'C5'], [45.25, 'B4'], [45.5, 'D5']], 0.12);
// ამინდი (46-52): საღამოს საათზე (48.5) ცივა, მერე იმედიანია
drums(46, 52, { k: 0.75 }); comp(46, 'C', 2, 0.9); comp(48, 'Am', 2, 0.9); comp(50, 'F', 2, 0.9); lick([[46.5, 'G5'], [46.75, 'E5'], [47.25, 'D5'], [47.5, 'E5'], [49, 'C5'], [49.5, 'B4'], [50.5, 'C5'], [50.75, 'E5'], [51.25, 'G5'], [51.5, 'A5']], 0.13); warm(48.5, 1.4, ['B3', 'E4', 'G4'], 0.032, 2000);
// „სად მიდიხარ?“ (52-56): კითხვა; 54-ზე „პაემანი“ და სიყვარულის მელოდია
comp(52, 'Dm', 1, 0.85); comp(53, 'G', 1, 0.85); drums(52, 54, { k: 0.5, kicks: false }); lick([[52.25, 'A4'], [52.5, 'C5'], [52.75, 'E5'], [53.5, 'D5'], [53.75, 'E5']], 0.13); HIT(54, 'F', 0.55); comp(54, 'F', 1); comp(55, 'Em', 1); drums(54, 56, { k: 0.85 }); sing(half, 0.12, 54);
// თითი ღილაკთან (56-58): მოლოდინი, სიჩუმე და დაჭერა 58-ზე
warm(56, 1.7, ['G3', 'C4', 'D4', 'F4'], 0.04, k => 600 + 1700 * k, { r: 0.04 }); low([[56, 'G2', 0.8, 0.9], [57, 'G2', 0.6, 0.9]]); for (let i = 0; i < 7; i++) rhodes(M, ['G4', 'C5', 'D5', 'F5'][i % 4], bt(56 + i / 4), 0.3, { vol: 0.09 + i * 0.006, force: 0.5 + i * 0.05, ...wet(0.3) });
// საიტი აცმევს (59-61.8); 62: ჩაცმულია; 64: სვიტერი; 66: „მოსაცმელს თუ ათხოვებ…“
warm(59, 2.8, ['G3', 'C4', 'D4', 'F4'], 0.045, k => 400 + 3200 * k * k, { a: 0.6, r: 0.03 }); rise(60.4, 1.6, 0.1); for (let i = 0; i < 11; i++) { keys(59 + i / 4, i < 6 ? 'Dm' : 'G', 0.16, { vol: 0.03 + i * 0.006, force: 0.4 + i * 0.05 }); if (i > 3) hat(M, sw(59 + i / 4), 0.012 * i - 0.02); } low([[59, 'D2', 0.9, 0.8], [60, 'D2', 0.45, 0.85], [60.5, 'G2', 0.9, 0.9], [61.5, 'B2', 0.3, 0.9]]);
HIT(62, 'F', 0.7); drums(62, 69, { k: 0.9 }); comp(62, 'F'); comp(64, 'Em'); comp(66, 'Dm'); comp(68, 'G', 1); lick([[62.5, 'C5'], [62.75, 'E5'], [63.25, 'G5'], [63.5, 'E5'], [64.5, 'D5'], [64.75, 'G5'], [65.5, 'B4']], 0.13); sing([[66, 'A5', 0.75], [66.75, 'C6', 0.25], [67, 'A5', 0.5], [67.5, 'G5', 0.45], [68, 'E5', 0.75]], 0.11);
// მოსაცმელი სვიტერზე (69-73)
keys(69, 'G', 0.45); keys(69.5, 'G', 0.3); low([[69, 'G2', 0.4], [69.5, 'B2', 0.36]]); run(69, ['G4', 'B4', 'D5', 'G5']); rise(69); HIT(70, 'F', 0.85); comp(70, 'F', 1, 1.05); comp(71, 'E7', 1, 1.05); comp(72, 'Am', 1, 1.05); drums(70, 73); sing([[0.5, 'C6', 0.5], [1, 'B5', 0.75], [1.75, 'G#5', 0.25], [2, 'A5', 0.85]], 0.125, 70);
// მეორე დეითი (73-85): იგივე ნაბიჯები, ქარი; 78: ორივეს თბილა; 80: კითხვა; 82: „გარ-და-რი“
stroll(73); freeze(T.evening + GUST / BEAT, 1.5, 0.8); keys(77, 'G', 0.8); low([[77, 'G2', 0.4], [77.5, 'B2', 0.36]]); run(77, ['G4', 'B4', 'D5', 'E5']); rise(77);
HIT(78, 'F', 0.75); comp(78, 'F', 1, 1.05); comp(79, 'Em', 1, 1.05); drums(78, 80, { k: 0.95 }); sing(half, 0.125, 78);
low([[80, 'D2', 0.3], [80.75, 'D3', 0.15, 0.8], [81, 'G2', 0.3], [81.5, 'B2', 0.3]], 0.33); keys(80.5, 'Dm', 0.16, { vol: 0.08 }); keys(81, 'G', 0.7, { vol: 0.09 }); snap(M, bt(80.5), 0.14, [EM, 0.4]); snap(M, bt(81.5), 0.14, [EM, 0.4]); lick([[80.75, 'A4'], [81, 'B4'], [81.25, 'D5'], [81.5, 'F5']], 0.13); rise(81, 1, 0.07);
HIT(82, 'C', 0.65); brand(82, 1.1); comp(82, 'C', 1, 0.95); comp(83, 'Am', 1, 0.95); comp(84, 'G', 1, 0.95); drums(82, 85, { k: 0.9 }); lick([[83.5, 'C5'], [83.75, 'E5'], [84, 'G5'], [84.25, 'A5'], [84.5, 'B5']], 0.14); rise(84);
// ორივე ერთად (85-89): სიყვარულის მელოდია ბოლომდე; ლოგო 89-ზე
crash(M, bt(85), 0.07, 1.4, [EM, 0.3]); ['F', 'Em', 'Dm', 'G'].forEach((c, i) => comp(85 + i, c, 1, 1.05)); drums(85, 89, { k: 0.95 }); warm(85, 3.6, ['C4', 'E4', 'A4'], 0.026); sing(HOOK, 0.125, 85); rise(87.6, 1.4, 0.075);
HIT(89, 'C', 0.75); brand(89, 1.25); keys(89, 'C', 1.8, { vol: 0.1, roll: 0.02 }); low([[89, 'C3', 0.8], [90, 'G2', 0.7, 0.85], [91, 'F2', 0.7], [91.75, 'F2', 0.2, 0.8], [92, 'G2', 0.7], [92.75, 'B2', 0.2, 0.8], [93, 'C3', 1.9], [93, 'C2', 1.9, 0.6]], 0.34); drums(90, 93, { k: 0.5, kicks: false });
keys(91, 'F', 0.9); keys(92, 'G', 0.9); warm(91, 1.9, ['A3', 'C4', 'E4'], 0.032); lick([[91, 'A5'], [91.5, 'G5'], [92, 'E5'], [92.5, 'D5']], 0.13);
keys(93, 'C', 3.4, { vol: 0.13, roll: 0.06, ...wet(0.5) }); warm(93, 2.6, ['C3', 'G3', 'B3', 'E4'], 0.035, 1400, { r: 0.9 }); sing([[93, 'E5', 1.6, 0.9]], 0.1); snap(M, bt(93), 0.14, [EM, 0.6]); [[95, 'G5'], [95.5, 'B5'], [96, 'E6']].forEach(([b, n]) => rhodes(M, n, bt(b), 1, { vol: 0.07, force: 0.5, ...wet(0.6) }));

// ---------- ეფექტები ----------
const sfx = shots({ S, ES, fr, bt }), { words, whipS, buzz, laughs, door } = sfx, say = (shot, f, n, p = 0) => { pop(S, fr(shot, f), { n, vol: 0.24, pan: p }); }, typing = (shot, a, z) => { for (let f = a; f < z; f += 2.8) tick(S, fr(shot, f), { vol: 0.08, hi: f % 2 > 1 }); };
const kisses = (shot, f, n = 6) => { for (let i = 0; i < n; i++) pop(S, fr(shot, f + i * 4), { n: ['E5', 'G5', 'A5', 'C6'][i % 4], vol: 0.06, pan: i % 2 ? 0.4 : -0.4 }); }, throwIt = (shot, f) => { whoosh(S, fr(shot, f), 0.38, { f: [400, 1900], vol: 0.24, pan: -0.4, to: 0.35, peak: 0.85 }); cloth(S, fr(shot, f + FLY), 0.34, 0.3); thump(S, fr(shot, f + FLY), 0.22); spark(S, fr(shot, f + FLY + 1), 1.2, [ES, 0.6]); step(S, fr(shot, f + FLY + 9), { vol: 0.16, pan: 0.3 }); };
// 1-2. მიწერა და პასუხი
typing('text', 8, SENT - 2); words('text', [4, 9, 13]); whoosh(S, fr('text', SENT - 2), 0.22, { f: [900, 3200], vol: 0.13, to: 0.6 }); say('text', SENT, 'A5'); breath(S, fr('text', SENT + 14), 0.4, { vol: 0.12 });
whipS('her'); buzz(fr('her', 1)); say('her', READ, 'E5'); [['B5', 0], ['E6', 3]].forEach(([n, d]) => bell(S, n, fr('her', READ + d), { vol: 0.085, len: 0.8, ...wets(0.4) })); breath(S, fr('her', READ + 7), 0.24, { vol: 0.14, inn: true }); laughs(fr('her', READ + 15), 0, 1.5); typing('her', REPLY - 18, REPLY - 2); say('her', REPLY, 'A5'); spark(S, fr('her', REPLY + 1), 0.9, [ES, 0.6]); kisses('her', REPLY + 6); words('her', [REPLY + 8], 0.12); step(S, fr('her', REPLY + 11), { vol: 0.18, kind: 'room' });
// 3. პირველი ჩაცმა
sfx.ready('pick', [17, 22]);
// 4. კინო: აპარატი ტკაცუნებს, პოპკორნი ხრაშუნებს
whipS('movie'); for (let t = 0; t < bt(7) - 0.1; t += 1 / 16) noise(S, fr('movie', 0) + t, 0.02, { f: [2100, 1500], q: 3, vol: 0.035, pan: -0.2, amp: q => Math.exp(-q * 150) }); words('movie', [5, 11, TOUCH + 22, TOUCH + 25, TOUCH + 29]); laughs(fr('movie', 24), -0.4); laughs(fr('movie', 27), 0.4, 1.5);
for (const [f, p] of [[6, -0.3], [17, 0.3], [84, -0.3], [94, 0.3]]) { noise(S, fr('movie', f), 0.12, { f: [2600, 1800], q: 0.9, vol: 0.09, pan: p, amp: t => 0.5 + 0.5 * Math.sin(t * 320) }); for (let i = 0; i < 4; i++) noise(S, fr('movie', f + 12 + i * 3), 0.05, { f: [1500, 700], q: 1.4, vol: 0.1, pan: p, amp: t => Math.exp(-t * 60) }); }
bell(S, 'E7', fr('movie', TOUCH + 4), { vol: 0.07, len: 1, ...wets(0.6) }); breath(S, fr('movie', TOUCH + 4), 0.22, { vol: 0.12, inn: true }); kisses('movie', TOUCH + 9, 8); for (let k = 0, f = TOUCH + 20; f < DAY_END; k++) { tick(S, fr('movie', f), { hi: k % 2 === 0, vol: 0.09, pan: k % 2 ? 0.25 : -0.25 }); f += 7 - 3.6 * Math.sin((f - TOUCH - 20) / (DAY_END - TOUCH - 20) * Math.PI); }
// 5-6. ქუჩა: მოსაცმელი გოგოს, კბილების კაკუნი კი მას
const cold = (shot, end) => { whipS(shot); door(shot); gust(S, fr(shot, GUST - 5), fr(shot, end) - fr(shot, GUST - 5), 0.21, 600); gust(S, fr(shot, GUST - 2), 0.8, 0.17, 980); breath(S, fr(shot, GUST + 2), 0.26, { vol: 0.18, inn: true }); cloth(S, fr(shot, COLD + 3), 0.14, 0.3); };
cold('exit', 110); say('exit', COLD, 'D5', 0.4); teeth(S, fr('exit', COLD + 5), fr('exit', OFFER), 0.09); say('exit', OFFER, 'G5', -0.4); throwIt('exit', GIVE); kisses('exit', GIVE + FLY + 5, 7); words('exit', [GIVE + FLY + 11], 0.13);
gust(S, fr('brave', -2), bt(5), 0.1, 520); teeth(S, fr('brave', 0), fr('brave', LIES - 3), 0.09); say('brave', ASKS, 'D5', 0.4); say('brave', LIES, 'G5', -0.3); pop(S, fr('brave', LIES + 4), { n: 'G5', vol: 0.12, pan: -0.3 }); teeth(S, fr('brave', LIES + 1), fr('brave', LIES + 24), 0.05); teeth(S, fr('brave', LIES + 27), fr('brave', 85), 0.13); breath(S, fr('brave', 20), 0.4, { vol: 0.1 }); cloth(S, fr('brave', LIES + 29), 0.14, -0.3);
// 7-13. ახლოდან, ხატულა, ამინდი, დაჭერა, რჩევა, მოსაცმელი (shots.mjs)
for (const shot of ['regret', 'ask', 'forecast', 'tap', 'advice', 'ready']) sfx[shot]();
words('advice', [LEND, LEND + 4, LEND + 6, LEND + 14, LEND + 16, LEND + 18]); kisses('advice', LEND + 24, 3);
// „სად მიდიხარ?“: გვერდი ჩადის, თითი „პაემანს“ აჭერს
whoosh(S, fr('where', 2), 0.5, { f: [500, 1600], vol: 0.12 }); words('where', [7, 11]); tick(S, fr('where', CHOOSE), { vol: 0.28, hi: false }); thump(S, fr('where', CHOOSE), 0.22); say('where', CHOOSE + 2, 'A5'); spark(S, fr('where', CHOOSE + 3), 0.8, [ES, 0.6]); kisses('where', CHOOSE + 8, 4);
// 14. მეორე დეითი
cold('evening', 100); teeth(S, fr('evening', COLD + 5), fr('evening', GIVE2 - 2), 0.07); throwIt('evening', GIVE2); { const D = GIVE2 + FLY; words('evening', [D + 1, D + 4, D + 8]); } say('evening', ASKS2 + 4, 'D5', 0.4); words('evening', [SAID + 2, SAID + 8], 0.12); spark(S, fr('evening', SAID + 1), 0.8, [ES, 0.6]); step(S, fr('evening', SAID + 11), { vol: 0.22, pan: -0.2 }); laughs(fr('evening', SAID + 18), 0.4, 1.5); kisses('evening', SAID + 16, 9);
// 15. ლოგო
whoosh(S, fr('end', -2), 0.3, { f: [700, 2600], vol: 0.16, peak: 0.35 }); laughs(fr('end', 6), 0.4, 1.5); laughs(fr('end', 9), -0.4); [11, 13].forEach((f, i) => step(S, fr('end', f), { vol: 0.18, pan: i * 0.8 - 0.4 })); sfx.logo();

// ---------- სივრცე, სიჩუმე დაჭერის წინ, ჩაწერა ----------
hall(M, EM, { t60: 1.4, wet: 0.85 }); hall(S, ES, { t60: 1.5, wet: 0.8 });
{ const a = bt(T.tap + 1.72), z = bt(T.tap + 2.5); for (let i = Math.round(a * SR); i < z * SR; i++) { const t = i / SR, k = Math.min(1, (t - a) / 0.05) * Math.min(1, (z - t) / 0.05); M.l[i] *= 1 - k; M.r[i] *= 1 - k; } }
const RIDE = [[0, 1.05], [4, 1.15], [7.9, 1], [11, 0.78], [14, 0.74], [17.5, 0.8], [21, 0.98], [23.4, 1.1], [26.9, 0.86], [27, 0.82], [29, 1.05], [31.4, 0.78], [34, 0.9], [40, 1.05], [42, 0.78], [44, 0.9], [50, 1], [54, 0.88], [59, 1], [61.9, 0.95], [64, 0.98], [68, 0.88], [70, 0.82], [73, 1.05], [77.9, 1], [78, 0.76], [80, 1], [81.9, 0.95], [82, 0.76], [85, 0.82], [89, 0.8], [91, 0.9], [93, 0.82], [BEATS, 0.95]]; // [დარტყმა, სიძლიერე]: ჩუმი ადგილებიც კარგად ისმოდეს
{ let k = 0, duck = 0, fast = 0; for (let i = 0; i < N; i++) { const b = i / SR * FPS / BEAT; while (k + 2 < RIDE.length && b >= RIDE[k + 1][0]) k++; const [x, u] = RIDE[k], [y, v] = RIDE[k + 1], g = u + (v - u) * Math.min(1, (b - x) / (y - x));
  fast = Math.max(Math.abs(S.l[i]) + Math.abs(S.r[i]), fast * 0.9995); duck += (Math.min(1, fast * 2.4) - duck) * 0.0012; const q = 1.17 * g * (1 - 0.34 * duck); M.l[i] *= q; M.r[i] *= q; } }
clean(M, 0.35); clean(S, 0.05); mkdirSync(OUT, { recursive: true }); writeFileSync(path.join(OUT, 'music.wav'), wav(M)); writeFileSync(path.join(OUT, 'sfx.wav'), wav(S));
if (process.argv.includes('-v')) { const lvl = (B, a, z) => { let s = 0, p = 0; for (let i = Math.round(a * SR); i < Math.min(N, z * SR); i++) { s += (B.l[i] ** 2 + B.r[i] ** 2) / 2; p = Math.max(p, Math.abs(B.l[i]), Math.abs(B.r[i])); } return `${(10 * Math.log10(s / ((z - a) * SR) + 1e-12)).toFixed(1)}/${(20 * Math.log10(p + 1e-9)).toFixed(1)}`; }; console.log('დარტყმა   მუსიკა rms/peak   ეფექტი rms/peak'); for (let b = 0; b < BEATS; b += 2) console.log(String(b).padStart(3), lvl(M, bt(b), bt(b + 2)).padStart(16), lvl(S, bt(b), bt(b + 2)).padStart(16)); }
