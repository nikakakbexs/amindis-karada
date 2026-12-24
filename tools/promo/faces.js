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
  },
};
const BROWS = {
  man: { normal: null,
    worry: [[33, 15, ['_____kk_', '__kkkk__', '_kk_____']], [47, 15, ['_kk_____', '__kkkk__', '_____kk_']]], // შიდა კიდე მაღლა: წუხს
    up: [[33, 13, ['.kkkkk..', 'k____k..', '______..', '________']], [47, 13, ['..kkkkk.', '.k____k.', '.______.', '_______.']]] },
  woman: { normal: [[35, 13, ['.bbb.', 'b...b', '_____']], [47, 13, ['.bbb.', 'b...b', '_____']]] }, // რკალი ოდნავ აწეულია: პატარა ზომაზე ნახატის წარბი გაბრაზებულად ჩანდა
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
