// სახის გამომეტყველება: ნახატის პიქსელების პატარა ცვლილება თვალებთან, წარბებთან და პირთან; სახე და მისი ხასიათი იგივე რჩება.
// ასოები: k წამწამი/წარბი, b ღია წარბი, w თვალის თეთრი, i თვალის ფერი, p გუგა, m ტუჩის ხაზი, l ქვედა ტუჩი, d პირის შიგნით, t კბილი, g კბილებს შორის, r ენა, R ენის ნაოჭი, . უცვლელი, 1..5 კანის ტონი, _ ამ ადგილის კანი
import { MW } from '/body3d.js';

const INK = { man: { k: [30, 20, 18], b: [78, 52, 36], w: [250, 250, 248], i: [84, 56, 38], p: [22, 18, 24], m: [146, 74, 70], l: [190, 108, 98], d: [70, 26, 34], t: [252, 248, 240], g: [186, 172, 168], r: [222, 104, 104], R: [184, 70, 78] },
  woman: { k: [32, 20, 26], b: [74, 40, 30], w: [250, 250, 248], i: [106, 146, 90], p: [22, 18, 24], m: [146, 46, 62], l: [226, 116, 126], d: [92, 26, 40], t: [252, 248, 242], g: [196, 176, 176], r: [220, 104, 110], R: [184, 70, 78] } };
const SKIN = { man: (x, y) => (y > 27 ? (x < 46 ? 3 : x < 48 ? 2 : 1) : x < 35 ? 4 : x < 51 ? 3 : x < 52 ? 2 : 1), woman: (x, y) => (y > 27 ? (x < 40 ? 4 : x < 46 ? 4 : x < 48 ? 3 : 2) : x < 35 ? 5 : x < 49 ? 4 : x < 51 ? 3 : 2) };
const TONE = t => (0x01000000 | t) >>> 0; // კანის ტონი პალიტრიდან (შუქს მიჰყვება)
// ნახატზე წარწერილი პიქსელები: { ნახატის ინდექსი: ფერის კოდი }
function stamp(map, name, x0, y0, rows) {
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.' || ch === ' ') return;
    const X = x0 + x, Y = y0 + y, c = INK[name][ch];
    map.set(Y * MW + X, c ? ((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0 : TONE(ch === '_' ? SKIN[name](X, Y) : +ch));
  }));
}
// კაცის სახე: მარცხენა თვალი სვეტები 34-37, მარჯვენა 48-52, რიგები 19-21; წარბები 15-16; პირი 39-47, რიგები 30-33 (body.png-ის კოორდინატები)
const both = (l, r, y) => [[34, y, l], [48, y, r]]; // ორივე თვალი ერთ სიმაღლეზე
const EYES = {
  man: {
    open: null,
    left: both(['kiww', '_piw'], ['iiwwk', '_piw.'], 20),
    right: both(['kwwi', '_wip'], ['wwwik', '_wip.'], 20),
    down: both(['____', 'kkkk', '_ipi'], ['____.', '.kkkk', '_ipi.'], 19),
    up: both(['.kkk', 'kwpi', '_www', '.___'], ['.kkk.', 'wwpik', '_www.', '.___.'], 18),
    shut: both(['____', '____', '_kkk'], ['_____', '_____', '_kkk_'], 19),
    half: both(['____', 'kkkk', '_wip'], ['_____', '_kkkk', '_wip_'], 19),
    wide: both(['.kkk', 'kwww', 'kwpw', 'kwww', '.___'], ['.kkk.', 'wwwwk', 'wwpwk', 'wwwwk', '.___.'], 18),
    happy: both(['_kkk', 'k___', '____'], ['_kkk_', 'k___k', '_____'], 19),
    squeeze: both(['kk__', '__kk', 'kk__'], ['___kk', '_kk__', '___kk'], 19),
    sleepy: both(['____', '_222', 'kkkk', '.2p.'], ['_____', '_222_', '_kkkk', '.2p..'], 19),
    wink: [[48, 19, ['_kkk_', 'k___k', '_____']]],
    tired: both(['_kk_', 'k__k', '_wip', '.22.'], ['_kk__', 'k__kk', '_wip_', '.22..'], 18), // დაღლილი: ზედა ქუთუთო ჩამოწეული
  },
  woman: {
    open: null,
    shut: [[34, 18, ['.____.', '._____', 'kkkkk_', '.____.']], [46, 18, ['______', '______', '_kkkkk', '._____']]],
    half: [[34, 18, ['._____', '.kkkkk', '.wipw.']], [46, 18, ['______', '_kkkkk', '_wipw.']]],
    happy: [[34, 18, ['._____', '_kkkk_', 'k____k', '.____.', '.____.']], [46, 18, ['______', '_kkkk_', 'k____k', '_____.', '_____.']]],
    left: [[35, 19, ['kwiw', '.ppw', '.iiw']], [47, 19, ['wiww', 'ppww', 'iiw.']]],
    squeeze: [[34, 18, ['.____.', 'kk____', '__kkk_', 'kk____', '.____.']], [46, 18, ['______', '____kk', '_kkk__', '____kk', '_____.']]],
  },
};
const BROWS = {
  man: { normal: null,
    worry: [[33, 15, ['_____kk_', '__kkkk__', '_kk_____']], [47, 15, ['_kk_____', '__kkkk__', '_____kk_']]], // შიდა კიდე მაღლა: წუხს
    up: [[33, 13, ['.kkkkk..', 'k____k..', '______..', '________']], [47, 13, ['..kkkkk.', '.k____k.', '.______.', '_______.']]] },
  woman: { normal: [[35, 13, ['.bbb.', 'b...b', '_____']], [47, 13, ['.bbb.', 'b...b', '_____']]], worry: [[35, 13, ['...bb', '.bb..', 'b____']], [47, 13, ['bb...', '..bb.', '____b']]] }, // რკალი ოდნავ აწეულია: პატარა ზომაზე ნახატის წარბი გაბრაზებულად ჩანდა
};
const MOUTHS = {
  man: { normal: null,
    smile: [[39, 30, ['m_______m', '_mmmmmmm_', '__lllll__']]],
    grin: [[38, 29, ['_m_______m_', '_mmmmmmmmm_', '_mtttttttm_', '__mtttttm__', '___lllll___', '____2222___']]], // ფართო ღიმილი
    laugh: [[38, 28, ['m_________m', 'mmmmmmmmmmm', '.mtttttttm.', '.mdtttttdm.', '..mdrrrdm..', '...mrrrm...', '....lll....']]],
    sad: [[38, 29, ['___________', '___ddddd___', '__dd___dd__', '_dd__l__dd_', '____lll____']]],
    flat: [[39, 30, ['_________', '_mmmmmmm_', '__lllll__']]],
    wavy: [[38, 30, ['___________', '__mm__mm___', '_m__mm__mm_', '___22222___']]], // უკმაყოფილო, დაღლილი
    o: [[39, 29, ['___mmm___', '__mdddm__', '__mdddm__', '___mdm___', '___lll___']]],
    yawn: [[38, 27, ['___mmmmm___', '__mtttttm__', '_mdddddddm_', '_mdddddddm_', '_mddrrrddm_', '__mrrrrrm__', '___mmmmm___', '____lll____']]],
    shout: [[38, 28, ['..mmmmmmm..', '.mtttttttm.', '_mdddddddm_', '_mdddddddm_', '__mdrrrdm__', '___mrrrm___', '....lll....']]],
    chatter0: [[39, 29, ['_mmmmmmm_', 'mtgtgtgtm', 'mgtgtgtgm', '_mmmmmmm_', '___lll___']]],
    chatter1: [[39, 29, ['_mmmmmmm_', 'mtgtgtgtm', 'mdddddddm', 'mgtgtgtgm', '_mmmmmmm_']]],
    pant0: [[38, 28, ['..mmmmmmm..', '_mdddddddm_', '_mdddddddm_', '__mrrRrrm__', '___rrRrr___', '___rrRrr___', '____rrr____']]], // ქშინავს, ენა გადმოგდებული
    pant1: [[38, 29, ['..mmmmmmm..', '_mdddddddm_', '__mrrRrrm__', '___rrRrr___', '___rrRrr___', '___rrRrr___', '____rrr____']]],
    blow: [[39, 29, ['_________', '___mmm___', '__mdddm__', '___mmm___', '___22____']]] }, // „უფ“
  woman: { normal: null,
    smile: [[39, 28, ['_________', 'm_______m', '_mmmmmmm_', '__lllll__', '___lll___', '___33____']]],
    grin: [[39, 28, ['_________', 'mmmmmmmmm', '_mtttttm_', '__mmmmm__', '___lll___', '___33____']]],
    laugh: [[38, 27, ['___________', 'mmmmmmmmmmm', '.mtttttttm.', '.mdtttttdm.', '..mdrrrdm..', '...mrrrm...', '....lll....']]],
    o: [[39, 29, ['___mmm___', '__mdddm__', '__mdddm__', '___lll___']]] },
};
const cache = new Map();
export function face(name, { eyes = 'open', brows = 'normal', mouth = 'normal' } = {}) {
  const key = [name, eyes, brows, mouth].join();
  if (cache.has(key)) return cache.get(key);
  const m = new Map();
  for (const [tab, k] of [[BROWS, brows], [EYES, eyes], [MOUTHS, mouth]]) { const list = tab[name][k]; if (list === undefined) throw new Error(`სახე არ არის: ${name} ${k}`); for (const [x, y, rows] of list || []) stamp(m, name, x, y, rows); }
  cache.set(key, m); return m;
}

// მეგობარი (film2.js): იგივე სახე წვერით და სათვალით; თმის ფერებიც სხვაა (model.ramps)
export const BEARD = [[70, 34, 18], [104, 52, 26], [142, 76, 38], [178, 104, 56], [204, 134, 80]];
export const RAVEN = [[16, 14, 22], [28, 25, 36], [44, 40, 54], [64, 60, 78], [92, 90, 112]]; // მეორე მეგობარი: შავი თმა, ულვაში და სქელი წარბები
const palFaces = new Map(), pal2Faces = new Map();
export function pal2Face(o) {
  const base = face('man', o); if (pal2Faces.has(base)) return pal2Faces.get(base); const m = new Map(), put = (x, y, n) => { const c = RAVEN[n]; m.set(y * MW + x, ((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0); };
  for (let y = 26; y < 29; y++) for (let x = 36; x < 51; x++) { const u = Math.abs(x - 43); if (u < (y === 26 ? 4 : y === 27 ? 6 : 7) && !(y === 26 && u < 1) && !(y === 28 && u < 2)) put(x, y, (x + y) % 3 ? 1 : 2); }
  for (const [k, v] of base) if (!m.has(k)) m.set(k, v);
  pal2Faces.set(base, m); return m;
}
export function palFace(o) {
  const base = face('man', o); if (palFaces.has(base)) return palFaces.get(base); const m = new Map(), full = (x, y, c) => m.set(y * MW + x, ((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0);
  for (let y = 24; y < 40; y++) for (let x = 28; x < 59; x++) { const u = Math.abs(x - 43), cheek = y > 24 + (u < 13 ? (13 - u) * 0.62 : 0), lip = y > 26 && y < 29 && u < 7; if ((cheek && !(u < 5 && y < 34)) || lip) full(x, y, BEARD[Math.max(0, Math.min(4, Math.round(2.2 - (x - 43) / 9 + ((x * 7 + y * 5) % 3 - 1) * 0.7)))]); }
  for (const [k, v] of base) m.set(k, v); const G = [34, 30, 44]; // სათვალე
  for (const [a, z] of [[32, 40], [46, 54]]) { for (let x = a + 1; x < z; x++) { full(x, 17, G); full(x, 23, G); } for (let y = 18; y < 23; y++) { full(a, y, G); full(z, y, G); } } for (let x = 41; x < 46; x++) full(x, 19, G);
  palFaces.set(base, m); return m;
}

// გოგო მესამე ვიდეოდან (film3.js): დიდი თვალები, გრძელი წამწამები, რბილი ტუჩები და თანაბარი კანი; თმა მუქი წაბლისფერი (GLOSS)
export const GLOSS = [[26, 13, 16], [46, 22, 24], [72, 35, 32], [108, 56, 44], [158, 92, 66]];
const BELLE = { k: [34, 18, 26], b: [70, 38, 34], w: [255, 253, 250], i: [92, 54, 34], I: [168, 108, 58], p: [30, 16, 22], H: [255, 255, 255], m: [168, 40, 62], l: [226, 92, 108], L: [250, 158, 164], t: [255, 252, 247], d: [100, 26, 42], r: [226, 104, 112], c: [246, 160, 144], g: [214, 200, 198], y: [246, 196, 84] };
const SPAN = [[12, 36, 52], [13, 35, 52], [14, 34, 52], [15, 34, 52], [16, 33, 53], [17, 33, 53], [18, 33, 53], [19, 33, 53], [20, 33, 53], [21, 33, 53], [22, 33, 53], [23, 33, 53], [24, 33, 53], [25, 33, 53], [26, 33, 53], [27, 33, 52], [28, 33, 52], [29, 33, 52], [30, 34, 51], [31, 35, 50], [32, 36, 49], [33, 37, 48], [34, 38, 47], [35, 40, 45]];
const pair = (y, l, r = l.map(s => [...s].reverse().join(''))) => [[33, y, l], [47, y, r]]; // მარცხენა თვალი სვეტები 33-39, მარჯვენა სარკისებურად 47-53
const B_EYES = {
  open: pair(17, ['..kkkk.', 'kkkkkkk', '.kwiiiw', '..wHpiw', '..wIIiw', '...333.'], ['.kkkk..', 'kkkkkkk', 'wiiiwk.', 'wHpiw..', 'wIIiw..', '.333...']),
  half: pair(17, ['.......', '..kkkk.', 'kkkkkkk', '..wipw.', '..wIIw.', '...33..']),
  shut: pair(18, ['.......', '.......', '.k...k.', 'k.kkk..', '.k.k...']),
  happy: pair(17, ['.......', '..kkk..', '.k...k.', 'k.....k', '.......']),
  left: pair(17, ['..kkkk.', 'kkkkkkk', '.kipwww', '..Hpiw.', '..IIw..', '...33..'], ['.kkkk..', 'kkkkkkk', 'ipwwwk.', 'Hpiww..', 'IIww...', '..33...']),
  right: pair(17, ['..kkkk.', 'kkkkkkk', '.kwwwip', '..wwHpi', '...wwII', '...33..'], ['.kkkk..', 'kkkkkkk', 'wwwipk.', '.wHpi..', '..wII..', '..33...']),
  down: pair(18, ['.......', '..kkkk.', 'kkkkkkk', '.k.ip..', '...33..'], ['.......', '.kkkk..', 'kkkkkkk', '..ip.k.', '..33...']),
  wide: pair(16, ['..kkkk.', '.kwwwwk', 'kkwiipw', '..wHpiw', '..wIIiw', '..wwww.', '...33..'], ['.kkkk..', 'kwwwwk.', 'wiipwkk', 'wHpiw..', 'wIIiw..', '.wwww..', '..33...']),
  squeeze: pair(17, ['.......', 'kk.....', '..kkk..', '.....kk', '..kkk..']),
  wink: [pair(17, ['..kkkk.', 'kkkkkkk', '.kwiiiw', '..wHpiw', '..wIIiw', '...333.'])[0], pair(17, ['.......', '..kkk..', '.k...k.', 'k.....k'])[1]],
};
const B_BROWS = { normal: [[34, 13, ['..bbbb', '.b....']], [47, 13, ['bbbb..', '....b.']]], up: [[34, 11, ['..bbb.', '.b...b']], [47, 11, ['.bbb..', 'b...b.']]], worry: [[34, 13, ['....bb', '.bbb..']], [47, 13, ['bb....', '..bbb.']]] };
const B_MOUTH = {
  normal: [[40, 29, ['..m.m..', '.mmmmm.', '.lLLll.', '..lll..']]],
  smile: [[38, 28, ['m.........m', '.mm.....mm.', '..mmmmmmm..', '...lLLll...', '....lll....']]],
  grin: [[38, 28, ['m.........m', '.mmmmmmmmm.', '..mtttttm..', '...ltttl...', '....lll....']]],
  laugh: [[38, 27, ['m.........m', 'mmmmmmmmmmm', '.mtttttttm.', '..mtttttm..', '...mrrrm...', '....lll....']]],
  o: [[41, 28, ['.mmm.', 'mdddm', 'mdddm', '.lll.']]],
  pout: [[40, 29, ['..m.m..', '.mlllm.', '..lLl..']]],
  chatter0: [[39, 28, ['.mmmmmmm.', 'mtgtgtgtm', 'mgtgtgtgm', '.lllllll.']]],
  chatter1: [[39, 28, ['.mmmmmmm.', 'mtgtgtgtm', 'mdddddddm', '.lllllll.']]],
};
const belles = new Map();
export function belleFace({ eyes = 'open', brows = 'normal', mouth = 'smile', blush = 0 } = {}) {
  const key = [eyes, brows, mouth, blush].join(); if (belles.has(key)) return belles.get(key);
  const m = new Map(), full = (x, y, c) => m.set(y * MW + x, ((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0), tone = (x, y, t) => m.set(y * MW + x, TONE(t));
  for (const [y, a, z] of SPAN) for (let x = a; x <= z; x++) { const u = (x - 43) / (z - a) * 2, low = y > 31 && Math.abs(x - 43) > 2; tone(x, y, y > 33 || (low && u > 0.35) || u > 0.9 ? 3 : u > 0.62 || low ? 4 : 5); }
  for (const s of [-1, 1]) for (const [dx, y] of blush ? [[6, 24], [7, 24], [8, 24], [9, 24], [6, 25], [7, 25], [8, 25], [9, 25], [7, 26], [8, 26]] : [[7, 24], [8, 24], [9, 24], [7, 25], [8, 25], [9, 25]]) full(43 + s * dx, y, blush ? [244, 138, 128] : BELLE.c); // ღაწვები
  tone(43, 24, 6); tone(43, 25, 6); tone(42, 26, 4); tone(43, 26, 6); tone(44, 26, 3); tone(41, 27, 4); tone(42, 27, 3); tone(44, 27, 3); // პატარა ცხვირი
  for (const [tab, k] of [[B_BROWS, brows], [B_EYES, eyes], [B_MOUTH, mouth]]) { if (!tab[k]) throw new Error(`სახე არ არის: ${k}`); for (const [x0, y0, rows] of tab[k]) rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '.') return; if (BELLE[ch]) full(x0 + x, y0 + y, BELLE[ch]); else tone(x0 + x, y0 + y, +ch); })); }
  belles.set(key, m); return m;
}
