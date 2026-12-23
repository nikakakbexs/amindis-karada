// კაცუნას სხეული: ნამდვილი 3D ფორმა (თავი, ცხვირი, ყბა, ყურები, თმა, კუნთები, თითები) და მისი დახატვა ნებისმიერი კუთხიდან.
// ყოველი ნაწილი ჰორიზონტალური ჭრილებია (რგოლები); ჭრილის ფორმა ცხრილებიდან და პატარა ამობურცვებიდან (bump) მოდის.
// შუქი ერთი და იგივეა ყველა კუთხეზე (ზემოდან მარცხნიდან), ამიტომ წინა ხედი და ტრიალი ერთმანეთს ზუსტად ემთხვევა:
// 0 გრადუსზე საიტი ნახატს აჩვენებს (public/man/*.png, tools/draw-man.py); აქ იმავე კაცის ნამდვილი 3D ფორმაა (წინა მხარის ფერი და კონტური პირდაპირ ნახატიდან, იხ. project),
// რომ გვერდიდან ცხვირი, ტუჩი, ნიკაპი, ყური და კეფა ჰქონდეს. პიქსელიც ისეთივე მსხვილია, როგორც ნახატში.
// ერთეული = ტანსაცმლის შაბლონის 1 პიქსელი; კოორდინატები: x მარჯვნივ (0 = შუა), y ქვემოთ (0 = sweater.png-ის თავი), z წინ.
export const MW = 87, MH = 254, OX = 3, OY = 44, CX = MW / 2;
export const S = 2, RW = MW * S, RH = MH * S; // S: რამდენი წვრილი პიქსელია ერთ ერთეულში

const rgb = (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
const ramp = a => Uint32Array.from(a.map(c => rgb(...c)));
export const MAT = { SKIN: 0, HAIR: 1, BRIEF: 2, BAND: 3, CLOTH: 4, TOP: 5 };
const RAMPS_MAN = [ // ნახატის პალიტრა (tools/draw-man.py)
  ramp([[122, 70, 52], [164, 101, 72], [196, 129, 95], [224, 160, 122], [240, 186, 147], [250, 211, 176]]), ramp([[30, 20, 18], [52, 34, 26], [78, 52, 36], [106, 74, 50], [134, 98, 66]]),
    ramp([[24, 30, 58], [36, 48, 92], [52, 70, 128], [72, 96, 160]]), ramp([[150, 156, 170], [196, 202, 214], [232, 236, 242]])];
const RAMPS_WOMAN = [RAMPS_MAN[0], ramp([[46, 24, 20], [74, 40, 30], [108, 60, 40], [142, 84, 54], [178, 114, 74]]), RAMPS_MAN[2], RAMPS_MAN[3], [], // tools/draw-woman.py
  ramp([[150, 78, 92], [186, 106, 118], [214, 138, 146], [234, 170, 172], [246, 200, 196]])];
const LINE = rgb(26, 22, 37);

// ---------- დამხმარე ----------
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
// გლუვი ცხრილი (მონოტონური კუბური): [y, ...მნიშვნელობები]
function curve(tab) {
  const n = tab.length, w = tab[0].length - 1, m = tab.map(() => new Array(w).fill(0));
  for (let j = 0; j < w; j++) for (let i = 1; i < n - 1; i++) {
    const d0 = (tab[i][j + 1] - tab[i - 1][j + 1]) / (tab[i][0] - tab[i - 1][0]), d1 = (tab[i + 1][j + 1] - tab[i][j + 1]) / (tab[i + 1][0] - tab[i][0]);
    m[i][j] = d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1);
  }
  let ly = NaN, lv = null; // ბოლო პასუხი (ერთ რიგში ბევრჯერ იკითხება)
  const at = y => {
    if (y <= tab[0][0]) return tab[0].slice(1);
    if (y >= tab[n - 1][0]) return tab[n - 1].slice(1);
    let i = 1; while (y > tab[i][0]) i++;
    const h = tab[i][0] - tab[i - 1][0], t = (y - tab[i - 1][0]) / h, t2 = t * t, t3 = t2 * t;
    return m[0].map((_, j) => (2 * t3 - 3 * t2 + 1) * tab[i - 1][j + 1] + (t3 - 2 * t2 + t) * h * m[i - 1][j]
      + (3 * t2 - 2 * t3) * tab[i][j + 1] + (t3 - t2) * h * m[i][j]);
  };
  return y => (y === ly ? lv : (ly = y, lv = at(y)));
}
const g2 = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2) / 2);
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const noise = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u; };

// ---------- წერტილების საცავი ----------
export class Cloud {
  constructor(n = 60000) {
    this.n = 0; this.cap = n;
    this.f = {}; for (const k of ['x', 'z', 'nx', 'ny', 'nz', 'ao', 'bias']) this.f[k] = new Float32Array(n);
    this.row = new Uint16Array(n); this.c = new Uint32Array(n); this.c2 = new Uint32Array(n);
    this.mat = new Uint8Array(n); this.part = new Uint8Array(n); this.lid = new Uint8Array(n); this.start = new Uint8Array(n);
  }
  grow() {
    this.cap *= 2;
    const up = a => { const b = new a.constructor(this.cap); b.set(a); return b; };
    for (const k in this.f) this.f[k] = up(this.f[k]);
    for (const k of ['row', 'c', 'c2', 'mat', 'part', 'lid', 'start']) this[k] = up(this[k]);
  }
  push(row, x, z, nx, ny, nz, mat, part, lid, start, ao = 1, c = 0, c2 = c, bias = 0) {
    if (this.n === this.cap) this.grow();
    const i = this.n++, f = this.f;
    f.x[i] = x; f.z[i] = z; f.nx[i] = nx; f.ny[i] = ny; f.nz[i] = nz; f.ao[i] = ao; f.bias[i] = bias;
    this.row[i] = row; this.mat[i] = mat; this.part[i] = part; this.lid[i] = lid; this.start[i] = start ? 1 : 0; this.c[i] = c; this.c2[i] = c2;
  }
  append(o, keep) { // სხვა საცავიდან გადმოტანა; keep(i): დარჩეს თუ არა (ტანსაცმლის ქვეშ მყოფი სხეული არ იხატება)
    let gap = true;
    const f = o.f;
    for (let i = 0; i < o.n; i++) {
      if (o.start[i]) gap = true;
      if (keep && !keep(i)) { gap = true; continue; }
      this.push(o.row[i], f.x[i], f.z[i], f.nx[i], f.ny[i], f.nz[i], o.mat[i], o.part[i], o.lid[i], gap, f.ao[i], o.c[i], o.c2[i], f.bias[i]);
      gap = false;
    }
  }
}

// ---------- ფორმის ცხრილები ----------
const MAN = { ramps: RAMPS_MAN };
// თავი:            y     ნახ.სიგანე  უკან  შუა(ყველაზე განიერი) წინ
MAN.HEAD = curve([[-41.5, 0.5, -3, -1.5, 0], [-40.6, 4.5, -7.5, -1.5, 5], [-39, 8, -10.6, -1.5, 8.2], [-36.5, 10.6, -13, -1.5, 10.8], [-33, 12.6, -14.6, -1.5, 12], [-28, 13.8, -15.4, -1.5, 12.5], [-23, 14, -14.8, -1, 12.2],
    [-18, 13.1, -12.6, -0.5, 12], [-14, 11.6, -9, -0.4, 11.8], [-11.6, 10.4, -6.8, 0, 11.6], [-9.9, 9.3, -5.4, 0.8, 11.6], [-8.6, 8.2, -3, 2.8, 11.6], [-7.4, 6.8, 1.8, 5.8, 11.5], [-6.5, 5.4, 5.2, 8, 11], [-5.9, 3.8, 6.8, 8.6, 10]]);
// თმა (თავის ქალას ზემოთ, გარე ფორმა)
MAN.HAIR = curve([[-43.6, 3, -4.6, -1.5, 2.6], [-42.8, 6.6, -8.4, -1.5, 7], [-41.2, 9.8, -12, -1.5, 10.6], [-38.8, 12.4, -14.6, -1.5, 12.8], [-35.5, 14.4, -16.4, -1.5, 14], [-31, 15.3, -17.2, -1.5, 14], [-27, 15.2, -17.2, -1.5, 13.4], [-22, 14.6, -16, -1, 12.8], [-17, 13.2, -13.4, -0.5, 12.4], [-12, 11.2, -10, 0, 12], [-9, 9.6, -8.6, 0, 12]]);
MAN.NECK = curve([[-16, 7, -9.9, -2, 4.3], [-9, 7, -9.3, -2.2, 5], [-3, 7, -9.3, -2.6, 4.6], [1, 8.4, -9.5, -3, 4.5], [6, 10, -9.9, -3, 4.6]]);
MAN.TORSO = curve([[-3, 7.6, -8.5, -3, 3.2], [-0.5, 10, -9.6, -3, 3.8], [1.8, 15, -11.1, -2.8, 5.5], [5.3, 21.2, -12.9, -2.4, 7.6], [7.5, 23.6, -13.9, -2.2, 9], [10.4, 24.4, -14.5, -2, 10.3], [21, 24.2, -15.4, -1.5, 12.3],
  [30, 23.4, -14.5, -1, 11.9], [40, 21.8, -11.9, -0.4, 11], [49, 20.2, -9.9, 0, 10.8], [57, 19.2, -9.2, 0, 10.8], [66, 20, -10.2, -1, 10.9], [75, 20.4, -11.5, -2, 10], [84, 20, -10.8, -2, 9],
  [88, 17.6, -8.5, -1.5, 6.5]]);
// ხელი:           y    ცენტრი ნახ.  უკან შუა წინ
MAN.ARM = curve([[6.4, -21.6, 2.6, -5.7, -2.4, 0.7], [7.4, -22, 4.7, -7.7, -2.3, 2.9], [9.5, -22.4, 6.4, -9.8, -2.2, 5.4], [14.2, -22.8, 7.4, -11, -2.2, 6.6], [22, -24.6, 7.2, -10.7, -2.3, 6.3], [28, -26, 6.9, -10, -2.4, 5.6], [35, -27.2, 6.1, -8.6, -2.5, 3.8],
  [42, -28.4, 5.5, -7.8, -2.3, 3.2], [52, -29.8, 6, -7.7, -1.6, 4.7], [66, -31.6, 4.9, -5.2, 0.2, 4.8], [75, -32.8, 4.3, -2.9, 1.4, 5.2], [82, -33.6, 4, -2, 2.2, 6]]);
MAN.HAND = curve([[79, -33.6, 4, -1.8, 2.2, 5.8], [83, -33.6, 4.6, -1.8, 3, 7.4], [88, -33.7, 4.8, -1.2, 3.6, 8], [92, -33.8, 4.4, -0.4, 3.8, 7.8], [95.4, -33.6, 3.7, 0.4, 4, 7.4], [97.4, -33.5, 2.6, 1.4, 4.2, 6.6]]);
MAN.THUMB = curve([[81, -32.6, 1, 5, 6, 7], [84, -32, 1.6, 5.6, 7.6, 9.4], [88, -31.4, 1.5, 6.6, 8.4, 10], [91, -31, 1.2, 7.2, 8.6, 9.8], [92.4, -30.9, 0.6, 7.8, 8.6, 9.4]]);
MAN.LEG = curve([[80, -10.3, 10, -11, -2, 8.8], [90, -10.8, 10, -10.8, -1.6, 9.6], [100, -11.4, 9.6, -10.2, -1.2, 9.9], [112, -12.1, 8.8, -9.6, -0.8, 9.3], [124, -12.8, 8.5, -8.2, -0.6, 8], [133, -13.4, 7.3, -7.5, -0.6, 7.3], [140, -13.8, 7, -7.4, -0.9, 6.9],
  [146, -14.1, 7.2, -8.4, -1.4, 5.8], [155, -14.5, 7.9, -10.2, -2, 5.2], [165, -14.6, 7.1, -9.4, -2, 4.5], [176, -14.8, 5.9, -7.2, -1.8, 3.6], [184, -14.8, 4.9, -5.4, -1.4, 3.2], [190, -14.8, 4.7, -4.7, -1, 3.3], [198, -14.8, 4.9, -5, -1, 4]]);
MAN.FOOT = curve([[189, -14.8, 4.6, -4.3, -1, 3], [193, -14.8, 4.9, -4.7, 0, 4.8], [196, -14.9, 5.4, -6, 1.6, 7.6], [199, -15.1, 6.1, -7.1, 3.8, 12.6], [201.2, -15.5, 7.1, -7.6, 5.4, 17.3], [203, -15.5, 7.1, -7.6, 6, 18.9], [204.8, -15.4, 6.6, -7, 6, 19.1], [207, -15, 5.4, -6, 6, 19]]);
MAN.NOSE = curve([[-26.5, 0, 1.3], [-24, 0.5, 1.2], [-21, 1.6, 1.2], [-18.8, 2.8, 1.4], [-17.4, 3.1, 1.6], [-16.4, 2.4, 1.7], [-15.6, 0.7, 1.7], [-15, 0, 1.6]]);

// ქალი (tools/draw-woman.py): იგივე სიმაღლეები, ვიწრო მხრები და წელი, განიერი თეძო; ყურები თმის ქვეშაა
const WOMAN = { ramps: RAMPS_WOMAN, long: true };
WOMAN.HEAD = curve([[-40, 0.5, -3, -1.5, 0], [-39, 4.6, -7.4, -1.5, 5], [-37, 8, -10.4, -1.5, 8.2], [-34, 10.4, -12.8, -1.5, 10.4], [-30, 12, -14, -1.5, 11.4], [-26, 12.8, -14.4, -1.5, 11.8], [-22, 12.8, -13.8, -1, 11.6],
  [-18, 12.2, -11.8, -0.5, 11.4], [-14, 11, -8.6, -0.4, 11.2], [-11.6, 9.6, -6, 0, 11], [-9.9, 8, -4, 1.2, 10.8], [-8.6, 6.4, -1, 3.4, 10.6], [-7.4, 4.6, 3, 6, 10.2], [-6.4, 2.8, 5.6, 7.6, 9.2]]);
WOMAN.HAIR = curve([[-42.4, 2.6, -4.4, -1.5, 2.2], [-41.6, 6, -8, -1.5, 6], [-40, 9.6, -11.6, -1.5, 9.8], [-37.4, 12.6, -14.4, -1.5, 12], [-34, 14.8, -16.4, -1.5, 13.2], [-30, 15.8, -17.6, -1.5, 13.4], [-26, 16, -18, -1.5, 13], [-18, 15.8, -17.6, -1.5, 12.6], [-9, 15, -16, -1.5, 12]]);
// გრძელი თმა: ზურგზე ჩამოშლილი ნაწილი და წინ გადმოწეული ორი კულული (გვერდიდან საფეთქლიდან მხარზე და მკერდზე გადადის)
WOMAN.BACK = curve([[-28, 15.4, -17.6, -4, 1], [-18, 15.6, -17.8, -4, 1.5], [-10, 15.2, -17, -5, 1], [-3, 14.8, -16, -5, 0], [4, 15, -15.4, -7, -3], [12, 15.4, -14.8, -10, -9], [22, 14.6, -14.6, -11, -9.6], [30, 12.4, -13.4, -10.4, -9.4], [36, 9, -12, -10, -9]]);
WOMAN.LOCK = curve([[-36, -11.4, 1.6, -4, 1, 6.6], [-32, -13, 2.4, -4, 1, 5.6], [-27, -14, 2.6, -4, 0.6, 4.2], [-20, -14.7, 3.3, -4, 0.4, 3.6], [-11, -14.9, 4, -3.6, 0.8, 4.4], [-3, -15.1, 4.5, -2, 3, 7.6], [5, -15.2, 4.8, 0.6, 5.6, 10.6], [12, -15.2, 4.6, 4, 8, 12.4], [20, -14.9, 4, 6.6, 10, 13.4], [27, -14.2, 2.8, 7.6, 10.4, 13], [34, -13, 0.6, 9, 10.4, 11.6]]);
WOMAN.NECK = curve([[-16, 4.8, -8, -2, 3.4], [-9, 4.9, -7.6, -2.2, 3.8], [-3, 5, -7.8, -2.6, 3.6], [1, 6.4, -8.4, -3, 3.8], [6, 8, -9, -3, 4.2]]);
WOMAN.TORSO = curve([[-3, 5.8, -7.4, -3, 2.8], [-0.5, 7.4, -8.2, -3, 3.4], [3.4, 11, -9.4, -2.8, 4.8], [7.4, 15.4, -10.6, -2.4, 6.4], [11.6, 17.8, -11.6, -2, 8], [18, 17.9, -12.2, -1.5, 9.4], [27, 17.7, -11.4, -1, 9.4],
  [35, 15.9, -9.6, -0.6, 8.6], [44, 13.5, -8.2, 0, 8], [50, 13.9, -8.2, 0, 8.2], [58, 16.7, -9.4, -0.6, 8.8], [67, 19.1, -11.2, -1.4, 9], [76, 19.9, -12, -2, 8.6], [84, 19.4, -11, -2, 7.8], [88, 17, -8.6, -1.5, 6]]);
WOMAN.ARM = curve([[8, -17.2, 2, -4.6, -2, 0.4], [9.6, -17.6, 3.6, -6.2, -2, 2], [12.6, -18, 4.6, -7.2, -2, 3.4], [17, -18.7, 4.7, -7.2, -2, 3.8], [28, -20.4, 4.3, -6.6, -2.2, 2.8], [35, -21.4, 3.9, -6, -2.2, 1.8], [41, -22.2, 3.5, -5.4, -2, 1.6],
  [51, -24, 3.7, -5, -1.4, 2.4], [66, -26.2, 3, -3.2, 0, 3], [75, -27.6, 2.6, -1.6, 1.2, 3.6], [82, -28.5, 2.5, -0.8, 1.8, 4]]);
WOMAN.HAND = curve([[78, -28.4, 2.4, -0.8, 1.8, 4], [82, -28.5, 2.9, -0.8, 2.4, 5.4], [86, -28.6, 3, -0.4, 2.8, 5.8], [90, -28.6, 2.6, 0.2, 3, 5.6], [93, -28.6, 1.9, 0.8, 3.2, 5.2], [95, -28.5, 1.2, 1.6, 3.2, 4.6]]);
WOMAN.THUMB = curve([[80, -27.6, 0.8, 3.6, 4.4, 5.2], [83, -27.2, 1.2, 4, 5.6, 7], [87, -26.8, 1.1, 5, 6.2, 7.4], [90, -26.5, 0.5, 5.8, 6.4, 7]]);
WOMAN.LEG = curve([[80, -9.8, 9.8, -11, -2, 8], [92, -9.8, 9.3, -10.8, -1.6, 8.6], [104, -9.8, 8.4, -9.8, -1.2, 8.4], [124, -9.6, 6.8, -7.4, -0.6, 6.6], [133, -9.5, 5.8, -6.4, -0.6, 6], [139, -9.4, 5.4, -6.2, -0.9, 5.6], [146, -9.5, 5.7, -7.2, -1.4, 4.8],
  [153, -9.6, 6, -8.2, -1.8, 4.4], [163, -9.7, 5.2, -7.6, -1.8, 3.8], [172, -9.8, 4.3, -6, -1.6, 3.2], [184, -9.8, 3.3, -4.2, -1.2, 2.6], [190, -9.8, 3.2, -3.8, -1, 2.6], [198, -9.8, 3.4, -4, -1, 3.2]]);
WOMAN.FOOT = curve([[189, -9.9, 3.2, -3.6, -1, 2.6], [193, -9.9, 3.5, -4, 0, 4], [196, -10, 4, -5, 1.4, 6.4], [199, -10.2, 4.6, -6, 3.2, 10.6], [201.2, -10.3, 5.3, -6.4, 4.6, 14.4], [203, -10.3, 5.3, -6.4, 5, 15.8], [204.8, -10.2, 4.9, -6, 5, 16], [207, -10, 4, -5, 5, 15.8]]);
WOMAN.NOSE = curve([[-26, 0, 1.1], [-23.5, 0.4, 1], [-21, 1.2, 1], [-19, 2.1, 1.1], [-17.8, 2.5, 1.2], [-16.8, 1.8, 1.3], [-16, 0.5, 1.3], [-15.4, 0, 1.3]]);

const FIGURES = { man: MAN, woman: WOMAN };
let F = MAN; // ვინ დგას სცენაზე
export function setFigure(name) { F = FIGURES[name] || MAN; }

const PART = { HEAD: 1, NECK: 2, TORSO: 3, ARM_L: 4, ARM_R: 5, LEG_L: 6, LEG_R: 7, FOOT_L: 8, FOOT_R: 9, EAR: 10, HAIR: 11, LOCK: 12, BACK: 13 };
export { PART };
export const groupOf = p => (p === 4 || p === 5 ? p : p === 1 || p >= 10 ? 1 : p ? 3 : 0); // თავი / ტანი+ფეხები / ხელები
// ხელის ჭრილი (სახელოსთვის): { cx, a, zb, zf }
export function armSlice(y) { const [cx, a, zb, , zf] = F.ARM(clamp(y, 8, 82)); return { cx, a, zb, zf }; }

// ერთი ნაწილი: ბადე (რიგები x კუთხეები) -> ნორმალები -> საცავში
// slice(y) -> [cx, a, zb, zm, zf]; o: { n, bump(x,y,s,c), paint(v), step }
function addPart(cl, part, y0, y1, M, slice, o = {}) {
  const r0 = Math.max(0, Math.round((y0 + OY) * S)), r1 = Math.min(RH - 1, Math.round((y1 + OY) * S) - 1), R = r1 - r0 + 1;
  const X = new Float32Array(R * M), Z = new Float32Array(R * M), n = o.n || 2;
  for (let r = 0; r < R; r++) {
    const y = (r0 + r + 0.5) / S - OY, [cx, a, zb, zm, zf] = slice(y), e = 2 / (typeof n === 'function' ? n(y) : n);
    for (let j = 0; j < M; j++) {
      const t = j / M * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      const x = Math.sign(c) * Math.abs(c) ** e, zz = Math.abs(s) ** e;
      let px = cx + a * x, pz = s >= 0 ? zm + (zf - zm) * zz : zm - (zm - zb) * zz;
      if (o.bump) { const d = o.bump(px, y, s, c, pz); if (typeof d === 'number') pz += d * (s >= 0 ? 1 : -1) * smooth(0, 0.35, Math.abs(s)); else { px += d[0]; pz += d[1]; } }
      X[r * M + j] = px; Z[r * M + j] = pz;
    }
  }
  const v = {};
  for (let r = 0; r < R; r++) {
    const u = Math.max(0, r - 1), d = Math.min(R - 1, r + 1), dy = (d - u) / S || 1;
    let gap = true;
    for (let k = 0; k <= M; k++) {
      const j = k % M, l = (j + M - 1) % M, q = (j + 1) % M, i = r * M + j;
      const tx = X[r * M + q] - X[r * M + l], tz = Z[r * M + q] - Z[r * M + l], hx = (X[d * M + j] - X[u * M + j]) / dy, hz = (Z[d * M + j] - Z[u * M + j]) / dy;
      let nx = tz, ny = hz * tx - hx * tz, nz = -tx; // P_y x P_t (dy = 1)
      const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
      v.x = X[i]; v.z = Z[i]; v.y = (r0 + r + 0.5) / S - OY; v.t = j / M * Math.PI * 2; v.nx = nx; v.ny = ny; v.nz = nz; v.mat = MAT.SKIN; v.ao = 1; v.c = 0; v.skip = false; v.part = part;
      o.paint?.(v);
      if (v.skip) { gap = true; continue; }
      cl.push(r0 + r, v.x, v.z, v.nx, v.ny, v.nz, v.mat, v.part, part === PART.HEAD || part >= PART.EAR ? 255 : 1, gap, v.ao, v.c);
      gap = false;
    }
  }
}
const mirror = f => y => { const [cx, a, zb, zm, zf] = f(y); return [-cx, a, zb, zm, zf]; };
const center = f => y => [0, ...f(y)];

// ---------- სახე ----------
const EYE = { x: 5.1, y: -23.4 };
function faceBump(x, y, s) {
  if (s <= 0) return 0;
  const X = Math.abs(x);
  let d = 0;
  const [h, w] = F.NOSE(y); d += h * Math.exp(-((x / w) ** 2) / 2);
  d += 0.7 * g2(X, y, 2.1, -16.6, 0.85, 0.8);                                        // ნესტოები
  d -= 1.1 * g2(X, y, 4.9, -23.6, 2.6, 1.7);                                         // თვალის ფოსო
  d += 0.9 * g2(X, y, EYE.x, EYE.y, 1.8, 1.1);                                       // თვალის კაკალი
  d += 0.45 * g2(X, y, 4.4, -26.6, 3.6, 1.1);                                         // წარბის რკალი
  d += 0.4 * g2(X, y, 7.6, -19, 2.4, 2);                                             // ყვრიმალი
  d -= 0.28 * g2(X, y, 7.4, -13.6, 2, 2.4);
  d += 1.15 * g2(x, y, 0, -13.3, 2.7, 0.75) + 1.05 * g2(x, y, 0, -11.5, 2.3, 0.75) - 0.5 * g2(x, y, 0, -12.4, 2.8, 0.35); // ტუჩები
  d -= 0.6 * g2(x, y, 0, -9.9, 2.8, 0.7);
  d += 1.1 * g2(x, y, 0, -7.9, 2.9, 1.4);                                              // ნიკაპი
  return d;
}
function paintFace(v) {
  const { x, y } = v;
  // ნახატივით მშვიდი სახე: პროფილი ნამდვილია, ჩრდილები კი რბილი
  const a = x / 14, b = (y + 24) / 34, c = (v.z + 1) / 14, l = Math.hypot(a, b, c) || 1, k = 0.72;
  v.nx = v.nx * (1 - k) + a / l * k; v.ny = v.ny * (1 - k) + b / l * k; v.nz = v.nz * (1 - k) + c / l * k; v.ao = 0.93;
  if (Math.abs(x) > 3) v.ao *= 1 - 0.2 * smooth(-0.4, 0.8, y + 10.2 - 2.9 * smooth(-5, 9, v.z)); // ყბის ქვედა კიდე ყურიდან ნიკაპამდე
}

// ---------- თმა ----------
// ხაზი, სადამდეც თმა ჩამოდის (phi: 0 = წინ, 180 = კეფა)
const HAIRLINE = curve([[0, -30], [40, -30], [52, -27], [62, -25.4], [70, -22], [84, -21], [90, -25.6], [112, -26], [124, -20.4], [140, -13.6], [180, -11]]);
const phiOf = (x, z) => Math.atan2(Math.abs(x), z + 1.5) * 180 / Math.PI;
// ქოჩრის კბილანა კიდე შუბლზე (სვეტები 29..51); საფეთქელი, ყურის გარშემო და კეფა HAIRLINE-იდან
const FRINGE = [0, 1, 2, 1, 0, 1, 2, 3, 2, 1, 2, 3, 2, 1, 0, 1, 2, 1, 0, 1, 0, 0, 0].map((d, i) => Math.round(-32 + i * 0.1 + d));
function paintHair(v) {
  const pd = phiOf(v.x, v.z), sx = Math.floor(v.x + 40.5), ph = Math.atan2(v.x, v.z + 1.5);
  const below = (v.z > 0 && sx >= 29 && sx <= 51 ? FRINGE[sx - 29] : HAIRLINE(pd)[0] + (noise(ph * 9 + 5) - 0.5) * 1.2) - v.y;
  if (below < 0) { v.skip = true; return; }
  const k = 1 - 0.06 * smooth(2.5, 0, below); v.x *= k; v.z = (v.z + 1.5) * k - 1.5;
  v.mat = MAT.HAIR; v.ao = (0.88 - 0.36 * smooth(7, 0.5, below)) * (hash(Math.floor(v.x) * 5.3 + Math.floor(v.y) * 2.9 + Math.floor(v.z) * 7.7) < 0.1 ? 0.84 : 1);
}

// ---------- ტანი, ხელები, ფეხები ----------
// ზურგის ხაზები (წინა მხარე მთლიანად ნახატიდანაა, იხ. project): 'მანძილი შუიდან,რიგი' -> რამდენჯერ მუქია
const LINES = {};
for (let y = 8; y < 56; y++) LINES['0,' + y] = 0.78;
for (const k of ['12,18', '13,19', '13,20', '13,21', '12,22', '11,23', '10,24', '9,25', '8,25']) LINES[k] = 0.82;
function torsoBump(x, y, s) {
  const X = Math.abs(x);
  if (s > 0) {
    let d = 1.7 * g2(X, y, 9.2, 20.5, 6.4, 5.4) - 0.7 * g2(X, y, 9.5, 28.9, 6.5, 1.5);
    d -= 0.9 * g2(x, 0, 0, 0, 1.3, 1) * smooth(8, 14, y) * smooth(33, 27, y);
    d -= 0.55 * g2(x, 0, 0, 0, 1, 1) * smooth(30, 34, y) * smooth(57, 50, y);
    for (const ay of [34, 40.6, 47.4]) d += 0.45 * g2(X, y, 3.9, ay, 2.5, 2.3);
    d += 0.7 * g2(X, y - 0.09 * (X - 9), 9, 5.6, 6, 0.9) - 0.7 * g2(X, y, 8, 8.6, 5, 1.2);   // ლავიწი
    d -= 0.6 * g2(X, y, 14.5, 46, 1.6, 9);
    d += 1.1 * g2(x, y, 0, 76, 5.5, 6);
    return d;
  }
  let d = -1.3 * g2(x, 0, 0, 0, 1.7, 1) * smooth(4, 12, y) * smooth(64, 56, y);                // ხერხემალი
  d += 1.3 * g2(X, y, 10, 18, 4.6, 6.5) - 0.5 * g2(X, y, 14.5, 27, 5, 2);                      // ბეჭი
  d += 0.8 * g2(X, y, 4.6, 46, 2.4, 10);
  d += 2.6 * g2(X, y, 8.6, 76, 6, 6.2) - 1.7 * g2(x, 0, 0, 0, 1.2, 1) * smooth(66, 72, y);     // დუნდულები
  return d;
}
const brief = v => { // საცვალი
  if (v.y < 60.4 || v.y > 91) return false;
  v.mat = v.y < 64 ? MAT.BAND : MAT.BRIEF;
  if (v.y >= 64 && v.y < 64.6) v.ao *= 0.75; if (v.y > 89.6) v.ao *= 0.8;
  v.x *= 1.015; v.z += 0.35 * v.nz; return true;
};
function paintTorso(v) {
  const { x, y, z } = v, X = Math.abs(x);
  if (brief(v)) { if (z > 0 && X < 0.35 && y > 66) v.ao *= 0.84; if (z < 0 && X < 0.35 && y > 66) v.ao *= 0.8; return; }
  v.ao *= 1 - 0.3 * smooth(16.5, 21.5, X) * smooth(18, 32, y) * (1 - 0.5 * smooth(45, 60, y)); // ხელის ჩრდილი გვერდზე
  v.ao *= 1 - 0.28 * smooth(3, -2, y) * (z > -2 ? 1 : 0.3);
  const k = z < 0 && LINES[Math.floor(X + 0.5) + ',' + Math.floor(y)]; if (k) v.ao *= k;
}
function legBump() {
  return (x, y, s) => {
    const u = -(Math.abs(x) + F.LEG(y)[0]); // + = შიდა მხარე
    if (s > 0) return 1.3 * g2(u, y, 0, 138.6, 2.7, 3) - 0.6 * g2(u, y, 0, 144, 3.6, 1.4) - 0.5 * g2(Math.abs(u), y, 4, 137, 1.2, 3)
      + 1.3 * g2(u, y, 3.2, 126, 2.2, 5) + 1 * g2(u, y, -3.2, 117, 2.6, 11) - 0.4 * g2(u, 0, 0.4, 0, 1, 1) * smooth(96, 104, y) * smooth(130, 122, y) + 0.4 * g2(u, 0, 0.6, 0, 0.9, 1) * smooth(146, 152, y) * smooth(190, 180, y);
    return 1.2 * g2(u, y, 2.6, 155, 2.2, 7.5) + 0.9 * g2(u, y, -2.8, 151.5, 2.1, 6.5) - 0.8 * g2(u, y, 0, 140, 3, 3) + 0.6 * g2(u, 0, 0, 0, 1, 1) * smooth(176, 184, y);
  };
}
function build() {
  const cl = new Cloud(260000);
  addPart(cl, PART.HEAD, -41.5, -5.6, 210, center(F.HEAD), { n: y => 2 + 0.45 * smooth(-20, -10, y), bump: faceBump, paint: paintFace });
  addPart(cl, PART.HAIR, -43.6, -9, 220, center(F.HAIR), { paint: paintHair });
  for (const sg of [-1, 1]) {
    // ყური: ოდნავ უკან გადახრილი; ნიჟარის შიგნით მუქია
    const yc = -22.4, hh = 5.3;
    addPart(cl, PART.EAR, yc - hh, yc + hh, 60, y => {
      const u = (y - yc) / hh, k = Math.sqrt(Math.max(0.02, 1 - u * u)), d = (u > 0.2 ? 2.9 - 1.3 * smooth(0.2, 1, u) : 2.9) * k, zc = -2.6 - 0.9 * u * -1 - 0.4;
      return [sg * (14.8 + 0.35 * -u), 1.75 * k ** 0.6, zc - d, zc, zc + d];
    }, { n: 2.6, paint: v => {
      const u = (v.y - yc) / hh, zc = -3 + 0.9 * u, q = Math.hypot((v.z - zc - 0.4) / 1.75, (u + 0.08) / 0.62);
      if (v.x * sg > 15.1) { if (q < 0.55) v.ao = 0.62; else if (q < 1) v.ao = 0.82; }
    } });
  }
  addPart(cl, PART.NECK, -15, 4, 90, center(F.NECK), { bump: (x, y, s) => (s > 0 ? 0.8 * g2(x, y, 0, -4.4, 1.3, 1.5) + 0.5 * g2(Math.abs(x) - 0.28 * (2 - y), 0, 1.4, 0, 0.9, 1) : -0.5 * g2(x, 0, 0, 0, 1.4, 1)),
    paint: v => { v.ao = 1 - 0.36 * smooth(3, -4, v.y) * smooth(-5, 0, v.z) - 0.14; if (v.z < -4) v.ao += 0.08; } });
  addPart(cl, PART.TORSO, -2.6, 88, 220, center(F.TORSO), { n: y => 2.15 + 0.35 * smooth(8, 24, y), bump: torsoBump, paint: paintTorso });
  for (const sg of [-1, 1]) {
    const m = sg < 0 ? f => f : mirror, L = sg < 0;
    addPart(cl, L ? PART.ARM_L : PART.ARM_R, 6.4, 81, 80, m(F.ARM), { bump: (x, y, s) => {
      const u = (Math.abs(x) + F.ARM(y)[0]); // + = გარეთ
      return s > 0 ? 1.5 * g2(u, y, 0, 29, 2.8, 6) - 0.4 * g2(u, y, 0, 44.5, 2.6, 2) : 1.2 * g2(u, y, 0.5, 25, 2.6, 7) + 0.5 * g2(u, y, 0, 46, 1.6, 1.8);
    }, paint: v => { const inner = -(Math.abs(v.x) + F.ARM(v.y)[0]) / 4; v.ao = 1 - 0.2 * smooth(0.2, 1, inner) * smooth(14, 24, v.y); if (v.z < -5.6 && Math.abs(inner) < 0.45 && Math.abs(v.y - 46) < 0.5) v.ao *= 0.88; } });
    addPart(cl, L ? PART.ARM_L : PART.ARM_R, 80.5, 97.4, 70, m(F.HAND), { n: 2.4, paint: v => {
      const k = (v.z - F.HAND(v.y)[2]) / (F.HAND(v.y)[4] - F.HAND(v.y)[2]); // თითებს შორის ხაზები
      if (v.y > 90) for (const q of [0.27, 0.5, 0.73]) if (Math.abs(k - q) < 0.045) v.ao = 0.66;
      if (v.y > 89 && v.y < 90 && k > 0.12 && k < 0.88) v.ao *= 0.92;
    } });
    addPart(cl, L ? PART.ARM_L : PART.ARM_R, 81, 92.4, 40, m(F.THUMB), { paint: v => { v.ao = 0.97; } });
    addPart(cl, L ? PART.LEG_L : PART.LEG_R, 80, 197, 110, m(F.LEG), { n: 2.1, bump: legBump(), paint: v => {
      const inner = -(Math.abs(v.x) + F.LEG(v.y)[0]) / 8;
      if (!brief(v)) { v.ao = 1 - 0.18 * smooth(98, 91, v.y); if (v.z < 0 && Math.abs(v.y - 140) < 0.5 && Math.abs(inner) < 0.34) v.ao *= 0.82; }
      v.ao *= 1 - 0.26 * smooth(0.25, 1, inner) * smooth(150, 110, v.y);
    } });
    addPart(cl, L ? PART.FOOT_L : PART.FOOT_R, 190, 205.6, 100, m(F.FOOT), { n: 2.3, bump: (x, y, s, c, z) => {
      const u = Math.abs(x) + F.FOOT(y)[0], out = x < 0 ? -1 : 1; // u: + = გარეთ
      const bone = 0.8 * g2(z, y, -0.4, 191.6, 1.7, 1.5) * (Math.abs(u) > 2 ? 1 : 0), arch = u < 0 ? 0.9 * g2(z, y, 4.5, 205, 3.4, 2) : 0; // კოჭი; შიდა თაღი
      const heel = -0.7 * g2(z, y, -3.4, 194.5, 1.6, 2.2) * smooth(1, 3, Math.abs(u)); // ჩაღრმავება აქილევსის მყესთან
      const dz = s > 0 ? -0.35 * (u + 5) * smooth(198, 203, y) * smooth(-3, 6, u) + 0.8 * g2(u, y, -2.2, 197, 1.5, 3) : 0;
      return [out * Math.sign(u) * (bone + heel) + out * arch, dz * smooth(0, 0.35, s)];
    }, paint: v => {
      const u = Math.abs(v.x) + F.FOOT(v.y)[0], side = Math.abs(u) > 3.5;
      if (u > 3 && v.y > 202) for (const q of [11, 14]) if (Math.abs(v.z - q) < 0.5) v.ao = 0.8; // პატარა თითები გვერდიდან
      if (side) v.ao *= 1 + 0.22 * g2(v.z, v.y, -0.4, 191.8, 1.2, 1.1) - 0.36 * g2(v.z, v.y, 0.3, 194.2, 1.5, 0.7) - 0.24 * g2(v.z, v.y, -3.2, 195.6, 1, 2.4);
      v.ao *= 1 - 0.2 * smooth(204, 205.4, v.y) - (u < -2 ? 0.16 * g2(v.z, v.y, 4.5, 204, 3.4, 2) : 0);              // ძირი და თაღი
      if (v.z < -3) v.ao *= 1 - 0.3 * g2(Math.abs(u), v.y, 2.7, 194.5, 0.8, 3);
    } });
  }
  for (let i = 0; i < cl.n; i++) cl.f.x[i] -= 0.5; // ნახატის შუა ხაზი ნახევარი პიქსელით მარცხნივაა
  return cl;
}

// ---------- ქალი ----------
// თმის ქვედა კიდე შუბლზე: გასაყოფიდან ორივე მხარეს რკალად (როგორც ნახატში)
const partLine = x => { const d = 3 - x; return -36 + (d > 0 ? 0.34 * (d / 2.2) ** 1.6 : 0.42 * (-d / 2) ** 1.8); };
const strand = (v, u) => 0.93 + 0.1 * Math.cos(u * 1.9 + noise(v.y / 9) * 2.4) - (hash(Math.floor(u * 2) * 5.3 + Math.floor(v.y / 3) * 2.9) < 0.12 ? 0.1 : 0); // ღერები თმის გასწვრივ
function paintTop(v) { // მაიკა და მოკლე შორტი
  const { y, z } = v, X = Math.abs(v.x);
  if (y >= 57) {
    if (y >= 90) return false;
    v.mat = MAT.BRIEF; v.x *= 1.015; v.z += 0.35 * v.nz;
    if (y < 58 || (y > 61 && y < 62) || (y > 88 && y < 89)) v.ao *= 0.76;
    if (X < 0.35 && y > 68) v.ao *= 0.8;
    return true;
  }
  const neck = z > 0 ? 11 - 0.32 * Math.max(0, X - 1) ** 1.9 : 8 - 0.2 * X ** 1.8, arm = 9 + 7.6 * smooth(4, 20, y) + 2.6 * smooth(17, 21, y);
  if (y < neck || X > arm || (y < 9 && X < 5.4)) return false;
  v.mat = MAT.TOP; v.x *= 1.012; v.z += 0.3 * v.nz;
  if (y < neck + 1 || (X > arm - 0.9 && y < 21)) v.ao *= 0.8; // კანტი
  return true;
}
function buildWoman() {
  const cl = new Cloud(300000);
  addPart(cl, PART.HEAD, -40, -6.2, 210, center(F.HEAD), { n: y => 2 + 0.3 * smooth(-20, -10, y), bump: faceBump, paint: paintFace });
  addPart(cl, PART.HAIR, -42.4, -10, 220, center(F.HAIR), { paint: v => {
    const front = v.z > 0 && Math.abs(v.x) < 12.6, below = front ? partLine(v.x) - v.y : v.z > 2.4 && v.y > -26 ? -1 : 9;
    if (below < 0) { v.skip = true; return; }
    const k = 1 - 0.05 * smooth(2.5, 0, below); v.x *= k; v.z = (v.z + 1.5) * k - 1.5;
    v.mat = MAT.HAIR; v.ao = (0.98 - 0.26 * smooth(5, 0.5, below)) * strand(v, Math.atan2(v.x - 3, v.z + 1.5) * 9);
    if (Math.abs(v.x - 3) < 0.5 && v.y < -33) v.ao *= 0.7; // გასაყოფი
  } });
  addPart(cl, PART.BACK, -28, 35, 220, center(F.BACK), { n: 2.6, bump: (x, y, s) => (s < 0 ? 0.7 * Math.cos(x * 0.95 + 1.2 * Math.sin(y / 7)) * smooth(-14, 6, y) : 0), paint: v => {
    if (v.y > 26 + 7 * noise(v.x * 0.55 + 20) - 0.02 * v.x * v.x) { v.skip = true; return; } // ბოლოები უსწორმასწოროა
    v.mat = MAT.HAIR; v.ao = strand(v, v.x + 1.2 * Math.sin(v.y / 7)) * (v.z > -9 && v.nz > 0.3 ? 0.55 : 0.98);
  } });
  for (const sg of [-1, 1]) {
    const m = sg < 0 ? f => f : mirror, L = sg < 0;
    addPart(cl, PART.LOCK, -36, L ? 34 : 32, 70, y => {
      const [cx, a, zb, zm, zf] = F.LOCK(L ? y : y + 1.5), w = 1.5 * Math.sin((y + (L ? 0 : 4)) / 4.6) * smooth(-26, 2, y);
      return [sg * (-cx + w), a, zb, zm, zf];
    }, { n: 2.2, paint: v => { v.mat = MAT.HAIR; v.ao = strand(v, v.z * 0.9 + v.x * 0.6); } });
    addPart(cl, L ? PART.ARM_L : PART.ARM_R, 8, 79, 80, m(F.ARM), { paint: v => { v.ao = 1 - 0.2 * smooth(0.2, 1, -(Math.abs(v.x) + F.ARM(v.y)[0]) / 4) * smooth(14, 24, v.y); } });
    addPart(cl, L ? PART.ARM_L : PART.ARM_R, 78.5, 95, 70, m(F.HAND), { n: 2.3, paint: v => {
      const k = (v.z - F.HAND(v.y)[2]) / (F.HAND(v.y)[4] - F.HAND(v.y)[2]); // თითებს შორის ხაზები
      if (v.y > 88) for (const q of [0.3, 0.52, 0.74]) if (Math.abs(k - q) < 0.05) v.ao = 0.7;
    } });
    addPart(cl, L ? PART.ARM_L : PART.ARM_R, 80, 90, 40, m(F.THUMB), { paint: v => { v.ao = 0.97; } });
    addPart(cl, L ? PART.LEG_L : PART.LEG_R, 80, 197, 110, m(F.LEG), { n: 2.1, bump: (x, y, s) => {
      const u = -(Math.abs(x) + F.LEG(y)[0]);
      return s > 0 ? 0.8 * g2(u, y, 0, 137.6, 2.2, 3) - 0.3 * g2(u, y, 0, 143, 3, 1.4) : 0.7 * g2(u, y, 0.4, 153, 2.6, 8) - 0.5 * g2(u, y, 0, 139, 2.6, 3);
    }, paint: v => {
      const inner = -(Math.abs(v.x) + F.LEG(v.y)[0]) / 7;
      if (!paintTop(v)) { v.ao = 1 - 0.14 * smooth(97, 91, v.y); if (v.z < 0 && Math.abs(v.y - 139) < 0.5 && Math.abs(inner) < 0.34) v.ao *= 0.84; }
      v.ao *= 1 - 0.26 * smooth(0.25, 1, inner) * smooth(150, 110, v.y);
    } });
    addPart(cl, L ? PART.FOOT_L : PART.FOOT_R, 190, 205.6, 100, m(F.FOOT), { n: 2.3, bump: (x, y, s, c, z) => {
      const u = Math.abs(x) + F.FOOT(y)[0], out = x < 0 ? -1 : 1, bone = 0.6 * g2(z, y, -0.4, 191.6, 1.5, 1.5) * (Math.abs(u) > 1.6 ? 1 : 0), arch = u < 0 ? 0.8 * g2(z, y, 4, 205, 3, 2) : 0;
      return [out * Math.sign(u) * bone + out * arch, (s > 0 ? -0.35 * (u + 3.6) * smooth(198, 203, y) * smooth(-2, 5, u) : 0) * smooth(0, 0.35, s)];
    }, paint: v => {
      const u = Math.abs(v.x) + F.FOOT(v.y)[0];
      if (u > 2.4 && v.y > 202) for (const q of [9.4, 12]) if (Math.abs(v.z - q) < 0.5) v.ao = 0.82;
      if (Math.abs(u) > 2.6) v.ao *= 1 + 0.2 * g2(v.z, v.y, -0.4, 191.8, 1.1, 1.1) - 0.3 * g2(v.z, v.y, 0.3, 194, 1.4, 0.7);
      v.ao *= 1 - 0.2 * smooth(204, 205.4, v.y);
    } });
  }
  addPart(cl, PART.NECK, -15, 4, 90, center(F.NECK), { paint: v => { v.ao = 1 - 0.34 * smooth(3, -4, v.y) * smooth(-5, 0, v.z) - 0.12; } });
  addPart(cl, PART.TORSO, -2.6, 88, 220, center(F.TORSO), { n: y => 2.1 + 0.2 * smooth(8, 24, y), bump: (x, y, s) => {
    const X = Math.abs(x);
    if (s > 0) return 3.2 * g2(X, y, 7.8, 21.4, 4.9, 5) - 0.8 * g2(X, y, 8, 29.4, 5.4, 1.8) - 0.6 * g2(x, y, 0, 21, 1.6, 6) + 0.5 * g2(X, y, 8, 5, 5, 0.9) + 0.9 * g2(x, y, 0, 72, 7, 8);
    return -1 * g2(x, 0, 0, 0, 1.6, 1) * smooth(4, 12, y) * smooth(64, 54, y) + 0.8 * g2(X, y, 8, 17, 4, 6) + 2.8 * g2(X, y, 8.8, 75, 5.8, 6.6) - 1.5 * g2(x, 0, 0, 0, 1.2, 1) * smooth(66, 72, y);
  }, paint: v => {
    const X = Math.abs(v.x), y = v.y;
    if (paintTop(v) && v.mat === MAT.BRIEF) return;
    v.ao *= (1 - 0.26 * smooth(12.5, 17, X) * smooth(18, 32, y) * (1 - 0.6 * smooth(40, 52, y))) * (1 - 0.22 * smooth(3, -2, y) * (v.z > -2 ? 1 : 0.3)); // ხელის და ნიკაპის ჩრდილი
  } });
  for (let i = 0; i < cl.n; i++) cl.f.x[i] -= 0.5;
  return cl;
}

// ---------- წინა მხარე ნახატიდან ----------
// ფორმას ნახატი (body.png, MW x MH) ეკვრის: 0 გრადუსზე 3D ზუსტად ნახატს ემთხვევა და კაცუნა შებრუნებისას აღარ „იცვლება“.
// ფერი c-ში ინახება: PAL | მასალა << 8 | ტონი (პალიტრის ფერი, ჩრდილი კუთხეს მიჰყვება) ან პირდაპირ RGBA (თვალი, ტუჩი...)
const PAL = 0x01000000, solid = v => v >>> 24 > 127;
function project(cl, art) {
  const CODE = new Map(); F.ramps.forEach((R, m) => R.forEach((v, i) => CODE.set(v, (PAL | m << 8 | i) >>> 0)));
  const f = cl.f, member = p => (p >= PART.LOCK ? p : p === 1 || p >= 10 ? 1 : p === 8 || p === 9 ? p - 2 : p);
  // 1) კონტური: ყოველი რიგის კიდე ნახატის კიდეს უსწორდება (მხოლოდ იმდენით, რამდენიც პიქსელის დამთხვევას სჭირდება)
  const ext = new Map(), key = i => cl.row[i] * 16 + member(cl.part[i]);
  for (let i = 0; i < cl.n; i++) { const k = key(i), e = ext.get(k), x = f.x[i] + CX; if (!e) ext.set(k, [x, x]); else { if (x < e[0]) e[0] = x; if (x > e[1]) e[1] = x; } }
  for (const [k, e] of ext) { // e[2], e[3]: მარცხენა და მარჯვენა კიდის ძვრა; e[4], e[5]: დასაშვები შუალედები
    const o = Math.floor((k >> 4) / S) * MW;
    let bl = 2.2, br = 2.2;
    e[2] = e[3] = 0;
    if ((k & 15) >= PART.LOCK) continue; // გრძელი თმის კიდე სხეულის წინაა და არა სილუეტზე
    for (let x = 0; x < MW; x++) if (solid(art[o + x])) {
      const l = Math.abs(x + 0.25 - e[0]), r = Math.abs(x + 0.75 - e[1]);
      if (!(x && solid(art[o + x - 1])) && l < bl) { bl = l; e[4] = [x - 0.2 - e[0], x + 0.7 - e[0]]; }
      if (!(x < MW - 1 && solid(art[o + x + 1])) && r < br) { br = r; e[5] = [x + 0.3 - e[1], x + 1.2 - e[1]]; }
    }
  }
  for (let n = 0; n < 12; n++) { // მეზობელი რიგები ერთნაირად იძვრის, რომ კიდე მობრუნებისას დაკბილული არ იყოს
    const next = [];
    for (const [k, e] of ext) for (const j of [2, 3]) {
      let v = 0, w = 0;
      for (let r = -3; r <= 3; r++) { const u = ext.get(k + r * 16); if (u) { v += u[j]; w++; } }
      v /= w; next.push([e, j, e[j + 2] ? clamp(v, ...e[j + 2]) : v]);
    }
    for (const [e, j, v] of next) e[j] = v;
  }
  for (let i = 0; i < cl.n; i++) { const e = ext.get(key(i)), t = (f.x[i] + CX - e[0]) / (e[1] - e[0] || 1); f.x[i] += e[2] * (1 - t) + e[3] * t; }
  // 2) ფერი: წინიდან ხილულ წერტილს ნახატის პიქსელი ეძლევა (გარე კონტურის ნაცვლად უახლოესი შიდა ფერი)
  const isHair = v => (CODE.get(v) >> 8 & 255) === MAT.HAIR && CODE.has(v), buf = newBuffers(), inner = (o, m) => { // m: საცვლის წერტილს კანის პიქსელი არ ეძლევა
    for (let r = 0; r < 4; r++) for (const d of r ? [r, -r, r * MW, -r * MW] : [0]) { const v = art[o + d]; if (v && solid(v) && v !== LINE && !(m >= MAT.BRIEF && (CODE.get(v) >> 8 & 255) < MAT.BRIEF) && !(F.long && isHair(v) !== (m === MAT.HAIR))) return CODE.get(v) || v; }
    return 0;
  };
  render(cl, 0, buf);
  for (let i = 0; i < cl.n; i++) {
    if (f.nz[i] <= 0) continue;
    const x = Math.floor(f.x[i] + CX), y = Math.floor(cl.row[i] / S), j = buf.idx[(y * RW + x) * S];
    if (x >= 0 && x < MW && j >= 0 && groupOf(cl.part[j]) === groupOf(cl.part[i])) cl.c[i] = inner(y * MW + x, cl.mat[i]);
  }
  return cl;
}
export function bodyCloud(art) { return (F.body = F.body || project(F.long ? buildWoman() : build(), art)); }


// ---------- დახატვა ----------
const LX = -0.42, LY = -0.6, LZ = 0.68;
export function newBuffers() { const n = RW * RH; return { z: new Float32Array(n), idx: new Int32Array(n), out: new Uint32Array(n) }; }
// ერთმანეთზე შეზრდილი ნაწილები, რომელთა შორის ხაზი არ უნდა გაივლოს: მხარი და ტანი, წვივი და ტერფი, კისერი და ტანი
const joined = (a, b, row) => {
  const p = Math.min(a, b), q = Math.max(a, b), y = row / S - OY;
  return (p === 3 && q <= 5 && y < 19) || (p >= 6 && p <= 7 && q === p + 2) || (p === 2 && q <= 5) || (p === 3 && (q === 6 || q === 7)) || (p >= PART.HAIR);
};
// clouds-ის ერთი კადრი კუთხეზე deg (0 = წინიდან, 180 = ზურგიდან) -> buf.out (RGBA)
export function render(m, deg, buf) {
  const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), { z: zb, idx, out } = buf, { x, z, nx, ny, nz, ao, bias } = m.f, { row, start } = m, N = m.n;
  zb.fill(-1e9); idx.fill(-1); out.fill(0);
  const cb = Math.max(0, c), nb = c > 0 ? Math.max(0, 1 - Math.abs(s) * 3) : 0;
  let px = 0, pd = 0;
  for (let i = 0; i < N; i++) {
    const sx = (x[i] * c + z[i] * s + CX) * S - 0.5, d = -x[i] * s + z[i] * c + bias[i] * (m.lid[i] === 255 ? cb : m.part[i] === PART.NECK ? nb : 1);
    if (!start[i] && sx < px) { // წინა მხარე: მარჯვნიდან მარცხნივ მიდის
      const o = row[i] * RW, a = Math.max(0, Math.ceil(sx)), b = Math.min(RW - 1, Math.ceil(px) - 1), w = px - sx;
      for (let q = a; q <= b; q++) {
        const k = (q - sx) / w, dd = d + (pd - d) * k;
        if (dd > zb[o + q]) { zb[o + q] = dd; idx[o + q] = k < 0.5 ? i : i - 1; }
      }
    }
    px = sx; pd = d;
  }
  // ფეხსაცმლის გვერდი ნახევრად მობრუნებულზე: წვრილი ზოლები უჯრებში აღარ ეტევა და ჭადრაკად იშლებოდა, ამიტომ მეზობელი ფერები საშუალოვდება
  const soft = new Map(), as = Math.abs(s);
  if (as > 0.26 && as < 0.85) for (let y = 190 * S; y < RH; y += S) for (let q = 0; q < RW; q += S) {
    let R = 0, G = 0, B = 0, n = 0, own = -1;
    for (let k = S / 2 - S; k < S * 1.5; k++) {
      const x = q + k, i = x >= 0 && x < RW ? idx[y * RW + x] : -1;
      if (i < 0 || m.mat[i] !== MAT.CLOTH || (m.part[i] !== PART.FOOT_L && m.part[i] !== PART.FOOT_R) || (own >= 0 && m.part[i] !== own)) continue;
      own = m.part[i]; const v = m.c2[i]; R += v & 255; G += v >> 8 & 255; B += v >> 16 & 255; n++;
    }
    if (n > 2) soft.set(y * RW + q, ((255 << 24) | (Math.round(B / n) << 16) | (Math.round(G / n) << 8) | Math.round(R / n)) >>> 0);
  }
  for (let y = 0; y < RH; y += S) for (let q = 0; q < RW; q += S) { // მსხვილი პიქსელები: SxS უჯრა = ყველაზე წინა წერტილი
    let n = 0, best = -1;
    for (let k = 0; k < S * S; k++) { const p = (y + (k / S | 0)) * RW + q + k % S; if (idx[p] >= 0) { n++; if (best < 0 || zb[p] > zb[best]) best = p; } }
    const i = n * 2 >= S * S ? idx[best] : -1, d = best < 0 ? -1e9 : zb[best];
    for (let k = 0; k < S * S; k++) { const p = (y + (k / S | 0)) * RW + q + k % S; idx[p] = i; zb[p] = i < 0 ? -1e9 : d; }
  }
  const clothK = Math.min(1, Math.max(Math.abs(s), -c) * 1.4), cols = Math.abs(s) > 0.26 ? m.c2 : m.c;
  for (let o = 0; o < out.length; o++) {
    const i = idx[o]; if (i < 0) continue;
    const mt = m.mat[i];
    const X = nx[i] * c + nz[i] * s, Zn = -nx[i] * s + nz[i] * c, dot = X * LX + ny[i] * LY + Zn * LZ;
    if (mt === MAT.CLOTH) { // ტანსაცმელს წინიდან თავისი დახატული ჩრდილები აქვს; მობრუნებისას ფორმის ჩრდილი ემატება
      const k = 1 - clothK * 0.5 * clamp(0.86 - (0.42 + 0.58 * dot), 0, 1), p = soft.size && m.part[i] >= PART.FOOT_L && m.part[i] <= PART.FOOT_R && soft.get((o / RW / S | 0) * S * RW + (o % RW / S | 0) * S) || cols[i], q = Math.round(k * 24) / 24;
      out[o] = ((p & 0xff000000) | (Math.round((p >> 16 & 255) * q) << 16) | (Math.round((p >> 8 & 255) * q) << 8) | Math.round((p & 255) * q)) >>> 0;
      continue;
    }
    let R = F.ramps[mt], n = R.length - 1, v = ((0.4 + 0.6 * dot) * ao[i] - 0.1) / 0.84 * n;
    if (m.c[i]) { // წინა მხარე: ნახატის ფერი + ის, რამდენითაც შუქი ამ კუთხეზე შეიცვალა; გვერდისკენ ფორმის საკუთარ ჩრდილში გადადის
      const w = 1 - (1 - smooth(0.2, 0.65, nz[i])) * smooth(0, 0.5, Math.abs(s)), p = m.c[i];
      if (p >>> 24 === 255) { if (w > 0.5) { out[o] = p; continue; } } else {
        const T = p >> 8 & 255, q = (p & 255) + 0.5 * (dot - (nx[i] * LX + ny[i] * LY + nz[i] * LZ)) * (F.ramps[T].length - 1);
        if (T === mt) v = q * w + v * (1 - w); else if (w > 0.5) { R = F.ramps[T]; n = R.length - 1; v = q; }
      }
    }
    out[o] = R[clamp(Math.round(v), 0, n)];
  }
  // კონტურები: გარე კიდე; შიგნით, სადაც ერთი ნაწილი მეორის წინ დგას (ხელი ტანის წინ, ყბა კისრის წინ, ტანსაცმლის კიდე)
  const lid = m.lid, edge = [];
  for (let y = 0; y < RH; y += S) for (let q = 0; q < RW; q += S) {
    const o = y * RW + q, i = idx[o]; if (i < 0) continue;
    const li = lid[i], cloth = li >= 2 && li < 255;
    let hit = 0;
    for (let k = 0; k < 4 && hit < 2; k++) {
      const on = k === 0 ? q > 0 : k === 1 ? q < RW - S : k === 2 ? y > 0 : y < RH - S, p = on ? o + S * (k === 0 ? -1 : k === 1 ? 1 : k === 2 ? -RW : RW) : -1, j = p < 0 ? -1 : idx[p];
      if (j < 0) { hit = 2; break; }
      const lj = lid[j];
      if (cloth && lj < li) hit = 2;                                                   // ტანსაცმლის კიდე
      else if (cloth && m.part[j] >= PART.LOCK && zb[p] > zb[o]) hit = 1;               // კულულის კიდე ტანსაცმელზე
      else if (m.part[i] !== m.part[j] && !joined(m.part[i], m.part[j], y) && zb[p] - zb[o] > (cloth ? 2 : 1.2) && (lj === li || li === 1 && lj === 255)) hit = Math.max(hit, 1); // უკან მდგომი ნაწილი
    }
    if (hit === 2 || hit && !(m.c[i] && !cloth && Math.abs(s) < 0.2)) edge.push(o, hit, i); // თითქმის წინიდან შიდა ხაზები უკვე ნახატშია
  }
  const dark = (p, k) => ((p & 0xff000000) | (Math.round((p >> 16 & 255) * k) << 16) | (Math.round((p >> 8 & 255) * k) << 8) | Math.round((p & 255) * k)) >>> 0;
  for (let e = 0; e < edge.length; e += 3) {
    const o = edge[e], c = edge[e + 1] === 2 ? LINE : dark(out[o], m.mat[edge[e + 2]] === MAT.CLOTH ? 0.45 : 0.6);
    for (let k = 0; k < S * S; k++) out[o + (k / S | 0) * RW + k % S] = c;
  }
  return out;
}
