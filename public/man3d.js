// პიქსელური კაცუნა 3D-ში: თითით ან მაუსით ტრიალებს, ჩანს გვერდიდან და ზურგიდანაც.
// როგორ: ყოველი რიგი (პიქსელის ხაზი) სხეულის ნაწილისთვის (თავი, ტანი, ხელი, ფეხი...) არის ოვალი,
// რომლის წინა ზედაპირი წინა ნახატიდან იღებს ფერს, უკანა ზურგის ნახატიდან (public/man/*-back.png).
// ტანსაცმელი იმავე ოვალებს ოდნავ დიდად ეკვრის. დახატვა ხდება 87x254 ბადეზე (იგივე პიქსელები),
// ბოლოს გარე კონტური თავიდან ივლება, ამიტომ ნებისმიერ კუთხეზე პიქსელ-არტად რჩება.
// S: დეტალიზაცია — 1 sweater-ის პიქსელი = S×S კაცუნას პიქსელი (public/man/*.png 174x508)
const S = 2, MW = 87 * S, MH = 254 * S, CX = MW / 2, OX = 3, OY = 44;
// დასახატი ტილო გვერდებზე უფრო განიერია: ხელები სხეულს შორდება და ტრიალისას ქანაობს
const PAD = 16 * S, RW = MW + 2 * PAD, RCX = RW / 2;
const SKIN_F = (255 << 24) | (122 << 16) | (160 << 8) | 224, HAIR_F = (255 << 24) | (36 << 16) | (52 << 8) | 78; // tools/draw-man.py
// მხრის სახსარი (ხელი აქ ბრუნავს), სხეულის ცენტრიდან; ხელის მტევანი ~67 პიქსელითაა ქვემოთ
const PIV = { 1: [-22.5 * S, 57 * S], 2: [22.5 * S, 57 * S] }, ARM_L = 67, HAND_X = 34;
const A0 = 7 * Math.PI / 180; // ხელები ოდნავ განზე (ბუნებრივი დგომა)
const OUTLINE = (255 << 24) | (37 << 16) | (22 << 8) | 26; // rgb(26,22,37), little-endian Uint32

const loadImg = src => new Promise((ok, fail) => {
  const im = new Image(); im.onload = () => ok(im); im.onerror = fail; im.src = src;
});
function grid(src, rect) { // სურათი -> 87x254 RGBA ბადე (უახლოესი პიქსელით)
  const cv = document.createElement('canvas'); cv.width = MW; cv.height = MH;
  const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.imageSmoothingEnabled = false;
  if (rect) ctx.drawImage(src, rect.x, rect.y, rect.w, rect.h); else ctx.drawImage(src, 0, 0, MW, MH);
  return new Uint32Array(ctx.getImageData(0, 0, MW, MH).data.buffer);
}
const alpha = c => c >>> 24;
const luma = c => 0.3 * (c & 255) + 0.59 * (c >> 8 & 255) + 0.11 * (c >> 16 & 255);
const nearOutline = c => Math.abs((c & 255) - 26) + Math.abs((c >> 8 & 255) - 22) + Math.abs((c >> 16 & 255) - 37) < 30;

let base = null; // სხეულის ნახატები (ერთხელ იტვირთება)
async function loadBase() {
  if (base) return base;
  const [bf, bb, hf, hb, pm, bl] = await Promise.all(['body', 'body-back', 'head', 'head-back', 'parts', 'blink']
    .map(n => loadImg(`/man/${n}.png?v=3d3`)));
  const pg = grid(pm), parts = pg.map(c => c & 255), under = pg.map(c => c >> 8 & 255);
  // ხელის ნაწილი: თითო პიქსელისთვის უახლოესი სხეულის ნაწილი (ტანსაცმლის სახელოც ხელთან ერთად მოძრაობს)
  const near = new Uint8Array(MW * MH), q = [];
  for (let i = 0; i < near.length; i++) if (parts[i]) { near[i] = parts[i]; q.push(i); }
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % MW;
    for (const j of [x > 0 ? i - 1 : -1, x < MW - 1 ? i + 1 : -1, i - MW, i + MW]) if (j >= 0 && j < near.length && !near[j]) { near[j] = near[i]; q.push(j); }
  }
  const arm = near.map(v => v === 4 ? 1 : v === 5 ? 2 : 0);
  // ხელის ქვეშ მყოფი ტანი (1 პიქსელით გაფართოებული, რომ ნაკერთან ხვრელი არ დარჩეს)
  const und = new Uint8Array(MW * MH);
  for (let i = 0; i < und.length; i++) if (under[i] || (arm[i] && [i - 1, i + 1, i - MW, i + MW].some(j => under[j] || (parts[j] === 3 && !arm[j])))) und[i] = 1;
  return (base = { bf: grid(bf), bb: grid(bb), hf: grid(hf), hb: grid(hb), bl: grid(bl), parts, arm, und });
}

// სხეულის ნაწილის განივკვეთი რიგში: a ნახევარსიგანე -> { b სიღრმე, cz წინ წაწევა, n ფორმა (2 ოვალი, მეტი = კუთხოვანი) }
// წინა (bf) და უკანა (bk) სიღრმე ცალ-ცალკეა, რომ გვერდიდან ადამიანის ფორმა ჩანდეს: მკერდი, მუცელი, წელის მოხრა, უკანალი, წვივი
const lerpTab = (tab, v) => {
  if (v <= tab[0][0]) return tab[0].slice(1);
  for (let i = 1; i < tab.length; i++) if (v <= tab[i][0]) {
    const [y0, ...a] = tab[i - 1], [y1, ...b] = tab[i], k = (v - y0) / (y1 - y0), e = k * k * (3 - 2 * k);
    return a.map((x, j) => x + (b[j] - x) * e);
  }
  return tab[tab.length - 1].slice(1);
};
//            sy   წინ  უკან
const TORSO = [[-3, 6, 6.5], [4, 9, 10], [12, 12.5, 12], [22, 14.5, 12.5], [32, 13.5, 11], [44, 12, 9.5], [56, 11.5, 10],
  [66, 11.5, 12.5], [76, 11, 14.5], [84, 10, 12]].map(([y, f, k]) => [y, f * S, k * S]);
const LEG = [[70, 1.1, 1.15], [110, 1.1, 1.05], [130, 1, 0.95], [140, 1.05, 0.9], [152, 0.95, 1.3], [168, 0.95, 1.2], [185, 0.95, 0.95]];
const HEAD = [[-44, 1, 1.15], [-30, 1.05, 1.2], [-20, 1.1, 1.05], [-10, 1.05, 0.85], [-4, 0.95, 0.8]];
//          sy   სახე  კეფა/კისერი (sweater-ის პიქსელებში)
const JAW = [[-26, 14, 13.5], [-18, 13.6, 11.5], [-12, 12, 8.5], [-8, 10, 6.5], [-5, 7.5, 5.8], [-3, 6.5, 5.8]].map(([y, f, k]) => [y, f * S, k * S]);
const fb = (f, k, n = 2) => ({ b: (f + k) / 2, cz: (f - k) / 2, n });
function partShape(p, a, y) {
  const sy = y / S - OY; // sweater-ის კოორდინატები (tools/draw-man.py)
  switch (p) {
    case 1: { // თავი: კეფა უკან, სახე წინ; ქვემოთ ყბა წინიდან ვიწროა, მაგრამ გვერდიდან ღრმა (ნიკაპიდან კისრამდე)
      const [f, k] = lerpTab(HEAD, sy);
      if (sy < -27) return fb(a * f, a * k);
      const [F, K] = lerpTab(JAW, sy), w = Math.min(1, (sy + 27) / 3);
      return fb(a * f * (1 - w) + F * w, a * k * (1 - w) + K * w);
    }
    case 10: return { b: Math.min(a, 1.6 * S), cz: -2 * S, n: 2 };                     // ყური
    case 2: return { ...fb(a * 0.95, a * 1.05), neck: true };                                     // კისერი
    case 3: { const [f, k] = lerpTab(TORSO, sy); return fb(Math.min(f, a * 1.1), Math.min(k, a * 1.1)); } // ტანი
    case 4: case 5: return fb(a * (sy > 79 ? 0.9 : 1.1), a * (sy > 79 ? 0.9 : 1.1)); // ხელი / მტევანი
    case 6: case 7: { const [f, k] = lerpTab(LEG, sy); return fb(a * f, a * k); } // ფეხი: მუხლი წინ, წვივი უკან
    case 8: case 9: { const t = Math.max(0, Math.min(1, (sy - 191) / 15)); // ტერფი წინ არის წაწეული
      return { b: a * 0.9 + t * 6 * S, cz: t * 4.5 * S, n: 2.2 }; }
  }
  return { b: a * 0.8, cz: 0, n: 2 };
}
// ოვალის კონტური (აბსოლუტური x, z, წინაა თუ არა), საათის ისრის საწინააღმდეგოდ: მარჯვნიდან წინ, მარცხნივ, უკან
function ovalPoly(x0, x1, { b, cz, n }) {
  const a = (x1 - x0 + 1) / 2, cx = x0 + a, out = [];
  for (let i = 0; i <= 160; i++) {
    const t = i / 160 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    out.push([cx + (a - 0.01) * Math.sign(c) * Math.abs(c) ** (2 / n), cz + b * Math.sign(s) * Math.abs(s) ** (2 / n), s >= 0]);
  }
  return out;
}

// ზედაპირის წერტილები: რიგის ერთი მონაკვეთი (x0..x1) ოვალურ კონტურად, თანაბარი ბიჯით
const P = { x: [], z: [], nx: [], nz: [], y: [], c: [], c2: [], bias: [], lid: [], g: [] };
let curG = 0; // 0 = სხეული, 1/2 = მარცხენა/მარჯვენა ხელი (სახელოთი)
function ring(y, x0, x1, sh, front, back, lid, biasFront, biasBack, hide = null, medSide = lid > 1 && lid < 255) {
  const pts = sh.poly || (sh.b > 0 ? ovalPoly(x0, x1, sh) : null);
  if (!pts) return;
  // კიდის მუქი კონტური ფერად არ გამოდგება (გვერდიდან მთლიანად შავი იქნებოდა): ვიღებთ შიდა პიქსელს
  const row = y * MW;
  // რიგის ტიპური (მედიანური) ფერი; მისი ნახევარზე მუქი კიდის პიქსელები კონტურია
  const med = tex => {
    const cs = [];
    for (let x = x0; x <= x1; x++) { const v = tex[row + x]; if (alpha(v) >= 128) cs.push(v); }
    if (!cs.length) return 0;
    cs.sort((p, q) => luma(p) - luma(q));
    return cs[Math.floor(cs.length * 0.6)];
  };
  const mF = med(front), dark = Math.min(70, luma(mF) * 0.55), maxSkip = (medSide ? 3 : 2) * S;
  const inner = tex => {
    let lo = x0, hi = x1;
    for (let k = 0; k < maxSkip && hi - lo >= 3 && (luma(tex[row + lo]) < dark || nearOutline(tex[row + lo])); k++) lo++;
    for (let k = 0; k < maxSkip && hi - lo >= 3 && (luma(tex[row + hi]) < dark || nearOutline(tex[row + hi])); k++) hi--;
    return [lo, hi];
  };
  const [lo, hi] = inner(front), [loB, hiB] = inner(back);
  // გვერდითი კედლის ფერი (მხოლოდ ტანსაცმელს): ტიპური ფერი, რომ კიდის ნაკერები ზოლებად არ გაიწელოს
  const sideF = medSide ? mF : 0, sideB = medSide ? med(back) || sideF : 0;
  const step = 0.42;
  let acc = step;
  const N = pts.length;
  for (let i = 1; i < N; i++) {
    const [xa, za] = pts[i - 1], [xb, zb, isFront] = pts[i];
    const L = Math.hypot(xb - xa, zb - za);
    // ნორმალი კონტურის მიმართულებიდან (გარეთ)
    const [xp, zp] = pts[Math.max(0, i - 2)], [xn, zn] = pts[Math.min(N - 1, i + 1)];
    let nx = zn - zp, nz = -(xn - xp);
    const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
    acc += L;
    while (acc >= step) {
      acc -= step;
      const k = 1 - acc / (L || 1), x = xa + (xb - xa) * k, z = za + (zb - za) * k;
      const raw = Math.max(x0, Math.min(x1, Math.floor(x)));
      if (hide && hide[row + raw]) continue; // ტანსაცმლის ქვეშაა: არსაიდან ჩანს
      let color = isFront ? front[row + Math.max(lo, Math.min(hi, raw))] : back[row + Math.max(loB, Math.min(hiB, raw))];
      if (alpha(color) < 128) color = front[row + Math.max(lo, Math.min(hi, raw))];
      if (alpha(color) < 128) continue;
      // გვერდიდან ყურებისას (კადრში კუთხე > 15°) გვერდითი კედელი რიგის ტიპურ ფერს იღებს
      let side = Math.abs(nx) > 0.5 && sideF ? (isFront ? sideF : sideB) : color;
      if (sh.side && Math.abs(nx) > 0.45) side = sh.side(z) || side;
      if (sh.colorAt) { const cc = sh.colorAt(x, z, isFront); if (cc) color = side = cc; }
      if (sh.neck && nearOutline(color)) color = side = SKIN_F; // კისერზე თავის კონტურის ნარჩენი
      P.x.push(x - CX); P.z.push(z); P.nx.push(nx); P.nz.push(nz); P.y.push(y);
      P.c.push(color); P.c2.push(side); P.bias.push(isFront ? biasFront : biasBack); P.lid.push(lid); P.g.push(curG);
    }
  }
}
// რიგის მონაკვეთები ერთი ნიშნით (label) — key(i) აბრუნებს ნიშანს ან 0-ს
function runs(y, key, cb) {
  let x = 0;
  while (x < MW) {
    const k = key(y * MW + x);
    if (!k) { x++; continue; }
    let e = x; while (e + 1 < MW && key(y * MW + e + 1) === k) e++;
    cb(x, e, k); x = e + 1;
  }
}

// ფეხსაცმელი: წინა ხედის ნახატი, გვერდიდან კი ნამდვილი ფორმა — გრძელი ძირი, ცხვირი წინ და დაბლა იხრება,
// ქუსლი უკან, ზემოთ ყელი (ჩექმაზე მაღალი). d = რამდენი რიგია ძირამდე; ზომები ფეხსაცმლის ნახევარსიგანეზე (a)
function shoeProfile(d, a) {
  d /= S; const TOE = 9; // ცხვრის სიმაღლე რიგებში
  let F, K;
  if (d <= 1) F = 2.45 * a, K = 1.25 * a;                       // ძირი: ყველაზე გრძელი
  else if (d <= TOE) {                                          // ცხვირი: ზემოთ მრგვლად ვიწროვდება
    const k = (d - 1) / (TOE - 1);
    F = a * (1.05 + 1.4 * Math.pow(Math.max(0, 1 - Math.pow(k, 2.2)), 0.5));
    K = a * (1.2 - 0.1 * k);
  } else F = a * 1.0, K = a * 1.05;                             // ყელი / ტერფის თავი (ჩექმის ყელი)
  return { b: (F + K) / 2, cz: (F - K) / 2, n: d <= 1 ? 2.6 : 2.2 };
}
// ფეხსაცმლის გვერდითი ხატულა: პიქსელები + რომელ მხარესაა ცხვირი (ქუსლის მხარე უფრო მაღალია)
function sideTex(cv) {
  const w = cv.width, h = cv.height, d = new Uint32Array(cv.getContext('2d').getImageData(0, 0, w, h).data.buffer);
  const colH = x => { let n = 0; for (let y = 0; y < h; y++) if (alpha(d[y * w + x]) >= 128) n++; return n; };
  let L = 0, R = 0;
  for (let x = 0; x < w / 4; x++) { L += colH(x); R += colH(w - 1 - x); }
  // თითო რიგის სიგრძე (ქუსლიდან ცხვრამდე): ამით 3D-ში ფეხსაცმელს ზუსტად ნივთის ფორმა აქვს
  const spans = [];
  for (let y = 0; y < h; y++) {
    let l = -1, r = -1;
    for (let x = 0; x < w; x++) if (alpha(d[y * w + x]) >= 128) { if (l < 0) l = x; r = x; }
    spans.push(l < 0 ? null : [l, r + 1]);
  }
  return { w, h, d, toeRight: L > R, spans };
}
function shoeRings(g, gi, DF, DB) {
  const S = g.side;
  let top = MH; for (let i = 0; i < g.front.length; i++) if (alpha(g.front[i]) >= 128) { top = Math.floor(i / MW); break; }
  // ქუსლი (ზურგიდან): თასმები და ენა არ ჩანს — თითო რიგი მისი ტიპური ფერით, კონტური კიდეზე რჩება
  const back = g.front.slice();
  for (let y = top; y < MH; y++) runs(y, i => alpha(g.front[i]) >= 128 ? 1 : 0, (x0, x1) => {
    const cs = []; for (let x = x0; x <= x1; x++) cs.push(g.front[y * MW + x]);
    cs.sort((p, q) => luma(p) - luma(q)); const m = cs[Math.floor(cs.length * 0.6)];
    for (let x = x0 + 1; x < x1; x++) back[y * MW + x] = m;
  });
  // თუ ნივთის გვერდითი ხატულა გვაქვს, ზურგიდან ქუსლის ნამდვილი ფერები ჩანს (ხატულის ქუსლის მხარე, იმავე სიმაღლეზე)
  if (S) {
    let bot = MH - 1; while (bot > top && !back.slice(bot * MW, bot * MW + MW).some(c => alpha(c) >= 128)) bot--;
    for (let y = top; y <= bot; y++) {
      const v = (y - top + 0.5) / (bot - top + 1);
      let sy = Math.min(S.h - 1, Math.floor(v * S.h));
      for (let k = 0; k < S.h && !S.spans[sy]; k++) sy = S.spans[sy + k] ? sy + k : S.spans[sy - k] ? sy - k : sy;
      const sp = S.spans[sy]; if (!sp) continue;
      let hx = S.toeRight ? sp[0] : sp[1] - 1, c = 0;
      for (let k = 0; k < 12 && !c; k++) { const t = S.d[sy * S.w + Math.min(S.w - 1, Math.max(0, hx + (S.toeRight ? k : -k)))]; if (alpha(t) >= 128 && luma(t) >= 30) c = t; }
      if (!c) continue;
      runs(y, i => alpha(g.front[i]) >= 128 ? 1 : 0, (x0, x1) => { for (let x = x0 + 1; x < x1; x++) back[y * MW + x] = c; });
    }
  }
  g = { ...g, back };
  for (let y = 0; y < MH; y++) {
    runs(y, i => alpha(g.front[i]) >= 128 ? 1 : 0, (x0, x1) => {
      const a = (x1 - x0 + 1) / 2, c = Math.round(x0 + a - 0.5);
      let bot = y; while (bot + 1 < MH && alpha(g.front[(bot + 1) * MW + c]) >= 128) bot++;
      const A = Math.max(a, 3 * S);
      let sh = shoeProfile(bot - y, A);
      if (S) {
        // ნივთის გვერდითი ხატულიდან: ამ სიმაღლეზე სად იწყება (ქუსლი) და სად მთავრდება (ცხვირი) ფეხსაცმელი.
        // სიგრძე ძირის სიგანიდან (ფეხსაცმელი ~3.9-ჯერ გრძელია ნახევარსიგანეზე), ტერფის ღერძი ქუსლიდან 32%-ზე
        let sl = c, sr = c; while (sl > 0 && alpha(g.front[bot * MW + sl - 1]) >= 128) sl--; while (sr < MW - 1 && alpha(g.front[bot * MW + sr + 1]) >= 128) sr++;
        const A0 = Math.max(3 * S, (sr - sl + 1) / 2), Lz = 3.9 * A0, H = 0.32 * Lz;
        const v = (y - top + 0.5) / Math.max(1, bot - top + 1);
        let sy = Math.min(S.h - 1, Math.max(0, Math.floor(v * S.h)));
        for (let k = 0; k < S.h && !S.spans[sy]; k++) sy = S.spans[sy + k] ? sy + k : S.spans[sy - k] ? sy - k : sy;
        const sp = S.spans[sy];
        const zOf = x => (S.toeRight ? x : S.w - x) / S.w * Lz - H; // x: ხატულის სვეტის კიდე
        if (sp) {
          const [l, r] = sp, zs = [zOf(l), zOf(r)];
          let F = Math.max(...zs), K = -Math.min(...zs);
          if (F + K < 2 * S) F += S, K += S;
          sh = { b: (F + K) / 2, cz: (F - K) / 2, n: 2.2 };
        }
        // გვერდზე: ნივთის ნამდვილი გვერდითი ხედი (ქუსლი უკან, ცხვირი წინ, ლოგო, ძირი)
        sh.side = z => {
          const u = (z + H) / Lz, sx = Math.min(S.w - 1, Math.max(0, Math.floor(S.toeRight ? u * S.w : S.w - u * S.w)));
          for (let k = 0; k < S.h; k++) { // გამჭვირვალეზე: ქვემოთ/ზემოთ უახლოესი ფერი
            for (const yy of [sy + k, sy - k]) { const c = S.d[yy * S.w + sx]; if (yy >= 0 && yy < S.h && alpha(c) >= 128) return c; }
          }
          return 0;
        };
      }
      ring(y, x0, x1, sh, g.front, g.back, 2 + gi, 0.4 * S * gi, 0.4 * S * gi);
      for (let x = x0; x <= x1; x++) { const o = y * MW + x; DF[o] = Math.max(DF[o], sh.cz + sh.b); DB[o] = Math.max(DB[o], sh.b - sh.cz); }
    });
  }
}

// თმის ხაზი თავის გარშემო: კუთხე სახიდან (რად.) -> რომელ რიგამდე (sweater y) არის თმა.
// საფეთქელი, ბაკენბარდი ყურის წინ, ყურის თავზე მაღლა, ყურის უკან კეფამდე ჩამოდის
const HAIRLINE = [[0.8, -30], [1.1, -28], [1.3, -25], [1.42, -25], [1.55, -27.5], [1.95, -27], [2.25, -19], [2.6, -12], [3.2, -10]];
const HAIR_D = (255 << 24) | (26 << 16) | (34 << 8) | 52;
const EAR_RIM = (255 << 24) | (95 << 16) | (129 << 8) | 196;
function hairline(ph) {
  const T = HAIRLINE;
  if (ph <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (ph <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * (ph - T[i - 1][0]) / (T[i][0] - T[i - 1][0]);
  return T[T.length - 1][1];
}

// garments: [{ front: Uint32Array, back: Uint32Array }] ქვემოდან ზემოთ (ფეხსაცმელი, შარვალი, ზედა, ქურთუკი)
function buildModel(B, garments) {
  for (const k in P) P[k] = [];
  const body = [[], [], []]; // body[ჯგუფი][y] = [{x0,x1,p,b,cz,n}]
  // სხეულის ის ადგილები, რომლებიც წინიდან ტანსაცმლის ქვეშაა (თავის და კისრის გარდა), საერთოდ არ იხატება
  const cover = new Uint8Array(MW * MH);
  for (const g of garments) for (let i = 0; i < cover.length; i++) if (alpha(g.front[i]) >= 128 && B.parts[i] !== 1 && B.parts[i] !== 2 && B.parts[i] !== 10) cover[i] = 1;
  // ჯგუფი 0: სხეული (ხელის ქვეშ მყოფი ტანიც), 1/2: ხელები მტევნით
  const bodyKey = [
    i => { if (alpha(B.bf[i]) < 128) return 0; const p = B.parts[i] || 3; return p === 4 || p === 5 ? (B.und[i] ? 3 : 0) : p; },
    i => alpha(B.bf[i]) >= 128 && B.parts[i] === 4 ? 4 : 0,
    i => alpha(B.bf[i]) >= 128 && B.parts[i] === 5 ? 5 : 0];
  for (let y = 0; y < MH; y++) for (let g = 0; g < 3; g++) {
    body[g][y] = []; curG = g;
    runs(y, bodyKey[g], (x0, x1, p) => {
      const sh = partShape(p, (x1 - x0 + 1) / 2, y);
      body[g][y].push({ x0, x1, p, ...sh });
      ring(y, x0, x1, sh, B.bf, B.bb, 1, 0, 0, cover);
    });
  }
  curG = 0;
  for (let y = 0; y < MH; y++) {
    // თავი ტანსაცმლის ზემოთ ჩანს (წინიდან), ამიტომ წინა ზედაპირს უპირატესობა აქვს.
    // სახე ნახატიდანაა, დანარჩენი (გვერდი, კეფა) ერთფეროვანი თმა ან კანი თმის ხაზის მიხედვით
    const sy = y / S - OY;
    runs(y, i => alpha(B.hf[i]) >= 128 ? B.parts[i] || 1 : 0, (x0, x1, p) => {
      const a = (x1 - x0 + 1) / 2, sh = partShape(p, a, y);
      if (p === 1) {
        const cx = x0 + a;
        sh.colorAt = (x, z, isFront) => {
          const ph = Math.abs(Math.atan2((x - cx) / a, (z - sh.cz) / sh.b));
          if (isFront && ph < 0.8) return 0;
          if (!isFront && ph > 2.55 && sy < -12) return 0; // კეფა: ზურგის ნახატიდან (თმის ღერებით)
          // ყური გვერდიდან: კანის ფერი მუქი კიდით, თმის ზემოთ
          const e = ((ph - 1.68) / 0.22) ** 2 + ((sy + 22) / 4.4) ** 2;
          if (e < 1) return e > 0.5 || (e < 0.15 && sy > -23) ? EAR_RIM : SKIN_F;
          if (sy >= hairline(ph)) return SKIN_F;
          const h = (Math.floor(ph * 40) * 73856093 ^ y * 19349663) >>> 0; // თმის ღერები გვერდზეც
          return h % 9 === 0 ? HAIR_D : HAIR_F;
        };
        // ცხვირი: პატარა ამოწეული ნაწილი სახის შუაში (გვერდიდან პროფილი ჩანს)
        if (sy >= -21 && sy < -16) {
          const nb = (sy >= -18.5 ? 1.3 : sy < -20 ? 0.6 : 0.9) * S;
          ring(y, (39 + OX) * S, (41 + OX) * S + S - 1, { b: nb, cz: sh.cz + sh.b - 0.35 * S, n: 2 }, B.hf, B.hf, 255, 4.5 * S, 4.5 * S);
        }
      }
      if (p === 10) { sh.colorAt = (x, z, isFront) => isFront ? 0 : SKIN_F; sh.side = () => SKIN_F; } // ყური: კიდის კონტური გვერდზე არ ჩანს
      ring(y, x0, x1, sh, B.hf, B.hb, 255, 4 * S, 0.2 * S);
    });
  }
  // სხეულის (და უკვე ჩაცმულის) სიღრმის რუკა თითო ჯგუფისთვის: თითო პიქსელზე რამდენად წინ (DF) და უკან (DB) არის ზედაპირი.
  // ტანსაცმელი ამ ფორმას ედება ზემოდან, ამიტომ ნებისმიერი ნივთი სხეულის ფორმას მიჰყვება (მკერდი, უკანალი, წვივი...)
  const DF = [0, 1, 2].map(() => new Float32Array(MW * MH).fill(-1)), DB = [0, 1, 2].map(() => new Float32Array(MW * MH).fill(-1));
  for (let g = 0; g < 3; g++) for (let y = 0; y < MH; y++) for (const r of body[g][y]) {
    const a = (r.x1 - r.x0 + 1) / 2, cx = r.x0 + a;
    for (let x = r.x0; x <= r.x1; x++) {
      const u = Math.min(1, Math.abs(x + 0.5 - cx) / a), z = r.b * Math.pow(1 - Math.pow(u, r.n), 1 / r.n), o = y * MW + x;
      // თავის გასწვრივ (კაპიუშონი, მაღალი საყელო) ტანსაცმელი თავის უკან დგას, სახეს არ ფარავს
      DF[g][o] = Math.max(DF[g][o], r.p === 1 || r.p === 10 ? 0.5 * S : r.cz + z);
      DB[g][o] = Math.max(DB[g][o], z - r.cz);
    }
  }
  const blur = (v, r) => v.map((_, i) => { let s = 0, n = 0; for (let k = -r; k <= r; k++) if (v[i + k] !== undefined) { s += v[i + k]; n++; } return s / n; });
  // ტანის ნაწილი ხელის ქვეშ: სახელო გადაიწევს, ქვეშ ტანსაცმლის ქსოვილი ჩანს (იმავე რიგის ახლო ფერი)
  const underArm = tex => {
    const o2 = tex.slice();
    for (let i = 0; i < tex.length; i++) {
      if (!B.arm[i] || !B.und[i] || alpha(tex[i]) < 128) continue;
      const x = i % MW, dir = x < CX ? 1 : -1, row = i - x;
      for (let k = 1; k < 30 * S; k++) {
        const xx = x + dir * k; if (xx < 0 || xx >= MW) break;
        const j = row + xx, c = tex[j];
        if (B.arm[j] || alpha(c) < 128 || nearOutline(c)) continue;
        const j2 = row + Math.max(0, Math.min(MW - 1, xx + dir)), c2 = tex[j2]; // ნაკერს გამოვტოვებთ
        o2[i] = !B.arm[j2] && alpha(c2) >= 128 && !nearOutline(c2) ? c2 : c; break;
      }
    }
    return o2;
  };
  garments.forEach((g0, gi) => {
    const pad = 1.3 * S;
    if (g0.cat === 'shoes') { curG = 0; shoeRings(g0, gi, DF[0], DB[0]); return; }
    const has = i => alpha(g0.front[i]) >= 128 || alpha(g0.back[i]) >= 128; // წინ გამჭვირვალე ადგილი (V საყელო) ზურგიდან ქსოვილია
    const gS = { front: underArm(g0.front), back: underArm(g0.back) };
    const keys = [i => has(i) && (!B.arm[i] || B.und[i]) ? 1 : 0, i => has(i) && B.arm[i] === 1 ? 1 : 0, i => has(i) && B.arm[i] === 2 ? 1 : 0];
    for (let grp = 0; grp < 3; grp++) {
    curG = grp;
    const g = grp ? g0 : gS, df = DF[grp], db = DB[grp];
    const upd = [];
    for (let y = 0; y < MH; y++) {
      runs(y, keys[grp], (x0, x1) => {
        const w = x1 - x0 + 1, a = w / 2;
        // უახლოესი რიგი, სადაც ქვეშ სხეულია (ფართო ბოლოები, კაპიუშონის თავი...)
        let yy = -1;
        for (let dy = 0; dy <= 16 * S && yy < 0; dy++) for (const t of dy ? [y - dy, y + dy] : [y]) {
          if (t < 0 || t >= MH || yy >= 0) continue;
          for (let x = x0; x <= x1; x++) if (df[t * MW + x] >= 0) { yy = t; break; }
        }
        let f = new Array(w).fill(-1), k = new Array(w).fill(-1);
        if (yy >= 0) for (let x = x0; x <= x1; x++) { f[x - x0] = df[yy * MW + x]; k[x - x0] = db[yy * MW + x]; }
        // ცარიელი სვეტები (ქსოვილი სხეულს გარეთ): მეზობლებს შორის გადაბმა
        const fill = v => {
          const idx = v.map((z, i) => z >= 0 ? i : -1).filter(i => i >= 0);
          if (!idx.length) return v.map((_, i) => Math.min(a * 0.6, 11 * S) * Math.sqrt(Math.max(0, 1 - ((i + 0.5 - a) / a) ** 2)));
          return v.map((z, i) => {
            if (z >= 0) return z;
            const l = idx.filter(j => j < i).pop(), r = idx.find(j => j > i);
            if (l === undefined) return v[r]; if (r === undefined) return v[l];
            return v[l] + (v[r] - v[l]) * (i - l) / (r - l);
          });
        };
        // ქსოვილი ჩაღრმავებებში არ ჩადის (იღლია, ფეხებს შორის): ცოტა იჭიმება და რბილდება
        const drape = v => {
          let m = v;
          for (let r = 0; r < 2 * S; r++) m = m.map((z, i) => Math.max(z, m[i - 1] ?? z, m[i + 1] ?? z));
          return blur(blur(m, 2 * S), 2 * S);
        };
        f = drape(fill(f)); k = drape(fill(k));
        // ფართო ნივთი (პალტო, პარკა) კიდესთან თხელდება, მაგრამ ქვეშ მყოფს (ფეხი, შარვალი) მაინც ფარავს
        const uf = [], ub = [];
        for (let x = x0; x <= x1; x++) { uf.push(df[y * MW + x]); ub.push(db[y * MW + x]); }
        const poly = [];
        const edge = u => Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(u)), 6)), 1 / 6);
        const zf = i => Math.max((f[i] + pad) * edge((i + 0.5 - a) / a), uf[i] >= 0 ? uf[i] + 0.7 * S : 0);
        const zb = i => Math.max((k[i] + pad) * edge((i + 0.5 - a) / a), ub[i] >= 0 ? ub[i] + 0.7 * S : 0);
        const mid = (zf(w - 1) - zb(w - 1)) / 2, midL = (zf(0) - zb(0)) / 2;
        poly.push([x1 + 0.99, mid, true]);
        // ზედაპირი სვეტებს შორის გლუვად (საფეხურების გარეშე)
        const at = (fn, x) => { const t = Math.max(0, Math.min(w - 1, x - 0.5)), i = Math.floor(t), k = t - i; return fn(i) * (1 - k) + fn(Math.min(w - 1, i + 1)) * k; };
        for (let x = w - 0.25; x > 0; x -= 0.5) poly.push([x0 + x, at(zf, x), true]);
        poly.push([x0 + 0.01, midL, true], [x0 + 0.01, midL, false]);
        for (let x = 0.25; x < w; x += 0.5) poly.push([x0 + x, -at(zb, x), false]);
        poly.push([x1 + 0.99, mid, false]);
        ring(y, x0, x1, { poly }, g.front, g.back, 2 + gi, 0.4 * S * gi, 0.4 * S * gi);
        for (let i = 0; i < w; i++) upd.push([y * MW + x0 + i, zf(i), zb(i)]);
      });
    }
    // შემდეგი (ზედა) ფენა ამ ნივთს ზემოდან ედება
    for (const [o, zf, zb] of upd) { df[o] = Math.max(df[o], zf); db[o] = Math.max(db[o], zb); }
    }
  });
  curG = 0;
  const N = P.x.length, f = k => Float32Array.from(P[k]);
  const blink = [];
  for (let i = 0; i < B.bl.length; i++) if (alpha(B.bl[i]) >= 128) blink.push([i % MW, Math.floor(i / MW), B.bl[i]]);
  return { N, x: f('x'), z: f('z'), nx: f('nx'), nz: f('nz'), bias: f('bias'), y: Uint16Array.from(P.y),
    c: Uint32Array.from(P.c), c2: Uint32Array.from(P.c2), lid: Uint8Array.from(P.lid), g: Uint8Array.from(P.g), blink };
}

// ერთი კადრი კუთხეზე deg (0 = წინიდან, 180 = ზურგიდან). pose: ხელების კუთხეები { 1: {a, b}, 2: {a, b} }
// a = განზე გაწევა (რად.), b = წინ/უკან ქანაობა (რად.)
const zbuf = new Float32Array(RW * MH), dbuf = new Float32Array(RW * MH), lidb = new Uint8Array(RW * MH), grpb = new Uint8Array(RW * MH), emark = new Uint8Array(RW * MH);
function render(m, deg, out, pose = { 1: { a: A0, b: 0 }, 2: { a: A0, b: 0 } }, blink = false) {
  const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
  const shadeK = Math.min(1, Math.abs(s) * 1.4) * 0.8; // მხოლოდ ტანსაცმელზე; კანი ერთფეროვანია
  const cols = Math.abs(s) > 0.26 ? m.c2 : m.c;
  zbuf.fill(-1e9); lidb.fill(0); grpb.fill(0); out.fill(0);
  const T = [null, 1, 2].map(g => g && { px: PIV[g][0], py: PIV[g][1], ca: Math.cos(pose[g].a), sa: Math.sin(pose[g].a) * (g === 1 ? 1 : -1),
    cb: Math.cos(pose[g].b), sb: Math.sin(pose[g].b) });
  for (let i = 0; i < m.N; i++) {
    let x = m.x[i], y = m.y[i], z = m.z[i], nz0 = m.nz[i];
    const g = m.g[i];
    if (g) { // ხელი მხარში ბრუნავს: ჯერ განზე, მერე წინ/უკან
      const R = T[g], dx = x - R.px, dy = y + 0.5 - R.py;
      const x1 = R.px + dx * R.ca - dy * R.sa, dy1 = dx * R.sa + dy * R.ca;
      x = x1; y = R.py + dy1 * R.cb - z * R.sb - 0.5; z = dy1 * R.sb + z * R.cb; nz0 *= R.cb;
    }
    const col = Math.floor(x * c + z * s + RCX), row = Math.round(y);
    if (col < 0 || col >= RW || row < 0 || row >= MH) continue;
    const d = -x * s + z * c + m.bias[i], o = row * RW + col;
    if (d <= zbuf[o]) continue;
    zbuf[o] = d; dbuf[o] = d - m.bias[i]; lidb[o] = m.lid[i]; grpb[o] = g;
    let px = cols[i];
    const L = m.lid[i];
    if (shadeK && L >= 2 && L < 255) {
      const nx = m.nx[i] * c + nz0 * s, nz = -m.nx[i] * s + nz0 * c;
      const lit = Math.max(0, -0.6 * nx + 0.8 * nz);
      const k = 1 - shadeK * (1 - lit) * 0.45;
      px = (px & 0xff000000) | (Math.round((px >> 16 & 255) * k) << 16) | (Math.round((px >> 8 & 255) * k) << 8) | Math.round((px & 255) * k);
    }
    out[o] = px;
  }
  // პატარა ხვრელები (ზედაპირის წერტილებს შორის) ივსება მეზობლით, რომ კონტურად არ გამოჩნდეს
  for (let y = 1; y < MH - 1; y++) for (let x = 1; x < RW - 1; x++) {
    const o = y * RW + x;
    if (lidb[o]) continue;
    let src = -1;
    if (lidb[o - 1] && lidb[o + 1]) src = zbuf[o - 1] > zbuf[o + 1] ? o - 1 : o + 1;
    else if (lidb[o - RW] && lidb[o + RW]) src = zbuf[o - RW] > zbuf[o + RW] ? o - RW : o + RW;
    if (src < 0) continue;
    out[o] = out[src]; lidb[o] = lidb[src]; zbuf[o] = zbuf[src]; dbuf[o] = dbuf[src]; grpb[o] = grpb[src];
  }
  // კონტური: სილუეტის კიდე, ტანსაცმლის კიდე მის ქვეშ მყოფ ფენაზე, და ხაზი იქ, სადაც წინ რამე დგას (ხელი ტანის წინ)
  const edge = [];
  for (let y = 0; y < MH; y++) for (let x = 0; x < RW; x++) {
    const o = y * RW + x, L = lidb[o];
    if (!L) continue;
    let e = 0;
    for (const n of [x > 0 ? o - 1 : -1, x < RW - 1 ? o + 1 : -1, y > 0 ? o - RW : -1, y < MH - 1 ? o + RW : -1]) {
      const v = n < 0 ? 0 : lidb[n];
      if (!v || (L >= 2 && L < 255 && v < L)) { e = 1; break; }
      if (dbuf[n] - dbuf[o] > (grpb[n] !== grpb[o] ? 2 : 7) * S) e = 2;
    }
    if (e) { edge.push(o); emark[o] = e; }
  }
  // სიღრმის ხაზის ცალკეული წერტილები (ხმაური) არ იხატება: საჭიროა მინიმუმ 2 მეზობელი ხაზი
  for (const o of edge) {
    if (emark[o] === 2) {
      let k = 0;
      for (const d of [-1, 1, -RW, RW, -RW - 1, -RW + 1, RW - 1, RW + 1]) if (emark[o + d]) k++;
      if (k < 2) continue;
    }
    out[o] = OUTLINE;
  }
  for (const o of edge) emark[o] = 0;
  if (blink && c > 0.9) for (const [x, y, col0] of m.blink) { // თვალის დახამხამება
    const col = Math.floor((x + 0.5 - CX) * c + 13 * S * s + RCX), o = y * RW + col;
    if (col >= 0 && col < RW && lidb[o] === 255) out[o] = col0;
  }
}
// ---------- ტრიალი, ბარი ----------
const VIEWS = [[0, 'წინიდან'], [45, 'ნახევრად გვერდიდან'], [90, 'გვერდიდან'], [135, 'ნახევრად ზურგიდან'], [180, 'ზურგიდან']];
const norm = d => ((d % 360) + 540) % 360 - 180; // -180..180

// man: .pxman; stage: სცენა (აქ ვიჭერთ თითს/მაუსს და აქ ჩნდება ბარი)
export function attach3d(man, stage) {
  if (man._3d) return man._3d;
  const cv = document.createElement('canvas');
  cv.className = 'pm-3d'; cv.width = RW; cv.height = MH;
  cv.style.left = `${(-PAD / MW * 100).toFixed(4)}%`; cv.style.width = `${(RW / MW * 100).toFixed(4)}%`;
  man.append(cv);
  const ctx = cv.getContext('2d'), img = ctx.createImageData(RW, MH), out = new Uint32Array(img.data.buffer);
  const bar = document.createElement('div');
  bar.className = 'turn-bar';
  bar.innerHTML = `<div class="tb-track"><i style="left:0"></i><i style="left:25%"></i><i style="left:50%"></i><i style="left:75%"></i><i style="left:100%"></i>
    <b class="tb-dot"></b></div><div class="tb-labels"><span>ზურგი</span><span>გვერდი</span><span>წინ</span><span>გვერდი</span><span>ზურგი</span></div>`;
  bar.setAttribute('role', 'slider'); bar.setAttribute('aria-label', 'კაცუნას მობრუნება');
  bar.setAttribute('aria-valuemin', '-180'); bar.setAttribute('aria-valuemax', '180');
  stage.append(bar);
  const dot = bar.querySelector('.tb-dot'), labels = [...bar.querySelectorAll('.tb-labels span')];

  let angle = 0, model = null, building = null, dirty = true, vel = 0, raf = 0, hideT = 0, drag = null;
  let hold = false, blinkOn = false;
  const st = { get angle() { return angle; } };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- ხელების ფიზიკა ----------
  // ხელი ქანქარაა მხარში: ტრიალის აჩქარებისას ინერციით ჩამორჩება (ერთი წინ, მეორე უკან),
  // სწრაფ ტრიალზე ცოტა განზე გაიწევა, მერე ზამბარასავით ბრუნდება და ქანაობა ქრება.
  // relax: ჩაცმის/ჩატვირთვის შემდეგ ხელები სხეულიდან ნელა შორდება ბუნებრივ პოზამდე
  const K = 55, C = 2.4, KR = 38, CR = 6.5, GAIN = 0.9;
  const arm = { 1: { b: 0, bv: 0, a: 0, av: 0 }, 2: { b: 0, bv: 0, a: 0, av: 0 } };
  let relax = 0, relaxV = 0, wS = 0, accS = 0, lastA = 0, lastT = 0, tickRaf = 0;
  const pose = () => ({ 1: { a: A0 * relax + arm[1].a, b: arm[1].b }, 2: { a: A0 * relax + arm[2].a, b: arm[2].b } });
  function physics(dt) {
    const w = norm(angle - lastA) * Math.PI / 180 / dt; lastA = angle;
    const w0 = wS; wS += (w - wS) * Math.min(1, dt / 0.06);
    accS += ((wS - w0) / dt - accS) * Math.min(1, dt / 0.05);
    const acc = Math.max(-60, Math.min(60, accS)), cf = Math.min(80, wS * wS);
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (let k = 0; k < n; k++) {
      for (const g of [1, 2]) {
        const p = arm[g], xh = (g === 1 ? -1 : 1) * HAND_X / ARM_L;
        p.bv += (-K * p.b - C * p.bv + xh * acc * GAIN) * h; p.b += p.bv * h;
        if (Math.abs(p.b) > 0.7) { p.b = Math.sign(p.b) * 0.7; p.bv = 0; }
        p.av += (-K * p.a - C * 1.5 * p.av + cf * HAND_X / ARM_L * 0.25) * h; p.a += p.av * h;
        if (p.a < -A0 * 0.8) { p.a = -A0 * 0.8; p.av = 0; } if (p.a > 0.4) { p.a = 0.4; p.av = 0; }
      }
      relaxV += (KR * (1 - relax) - CR * relaxV) * h; relax += relaxV * h;
    }
  }
  const moving = () => Math.abs(wS) > 0.02 || Math.abs(1 - relax) > 2e-3 || Math.abs(relaxV) > 2e-3 ||
    [1, 2].some(g => Math.abs(arm[g].b) + Math.abs(arm[g].bv) + Math.abs(arm[g].a) + Math.abs(arm[g].av) > 2e-3);
  function kick() {
    if (tickRaf) return;
    lastT = performance.now();
    const tick = now => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000)); lastT = now;
      if (reduced()) { relax = 1; relaxV = 0; wS = 0; lastA = angle; for (const g of [1, 2]) Object.assign(arm[g], { b: 0, bv: 0, a: 0, av: 0 }); }
      else physics(dt);
      draw();
      tickRaf = moving() ? requestAnimationFrame(tick) : 0;
    };
    tickRaf = requestAnimationFrame(tick);
  }
  // თვალის დახამხამება (როგორც წინა ნახატზე)
  const blinkLoop = () => {
    if (!man.isConnected) return;
    blinkOn = true; draw();
    setTimeout(() => { blinkOn = false; draw(); setTimeout(blinkLoop, 3800 + Math.random() * 2200); }, 140);
  };
  setTimeout(blinkLoop, 4300);

  async function ensure() {
    if (model && !dirty) return model;
    if (building) return building;
    building = (async () => {
      dirty = false;
      const B = await loadBase();
      const gs = [];
      for (const el of man.querySelectorAll('.pm-clothes .pm-cloth')) {
        const a = el._art; if (!a) continue;
        const rect = { x: (a.x + OX) * S, y: (a.y + OY) * S, w: a.w * S, h: a.h * S };
        gs.push({ front: grid(a.cv, rect), back: grid(a.back || a.cv, rect), cat: el.dataset.cat, side: a.side && sideTex(a.side) });
      }
      model = buildModel(B, gs);
      building = null;
      if (dirty) return ensure();
      if (hold) { hold = false; relax = 0; relaxV = 0; } // ჩაცმის შემდეგ ხელები ისევ ნელა შორდება სხეულს
      draw(); kick();
      return model;
    })().catch(e => { building = null; throw e; });
    return building;
  }
  function draw() {
    const a = norm(angle), show = !!model && !hold;
    if ((dirty || !model) && !building) ensure().catch(() => {});
    man.classList.toggle('turned', show);
    if (show) { render(model, a, out, pose(), blinkOn); ctx.putImageData(img, 0, 0); }
    dot.style.left = `${(a + 180) / 360 * 100}%`;
    const near = Math.round((a + 180) / 90); // უახლოესი წარწერა (ზურგი, გვერდი, წინ...) მუქდება
    labels.forEach((l, i) => l.classList.toggle('on', i === near));
    bar.setAttribute('aria-valuenow', String(Math.round(a)));
    bar.setAttribute('aria-valuetext', VIEWS.reduce((p, q) => Math.abs(q[0] - Math.abs(a)) < Math.abs(p[0] - Math.abs(a)) ? q : p)[1]);
  }
  const setAngle = d => { angle = d; kick(); };
  const showBar = () => { clearTimeout(hideT); bar.classList.add('show'); };
  const hideBar = (ms = 1400) => { clearTimeout(hideT); hideT = setTimeout(() => !drag && bar.classList.remove('show'), ms); };

  function spin() { // ინერცია, მერე წინ მიბრუნების შემთხვევაში ზუსტად 0-ზე ჩერდება
    cancelAnimationFrame(raf);
    let last = performance.now();
    const step = now_ => {
      const dt = Math.min(0.05, (now_ - last) / 1000); last = now_;
      vel *= Math.pow(0.04, dt);
      if (Math.abs(vel) < 8) {
        vel = 0;
        const a = norm(angle);
        if (Math.abs(a) < 8) { setAngle(0); return; }
        return;
      }
      setAngle(angle + vel * dt);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  // კაცუნას შემობრუნება კონკრეტულ კუთხეზე (ანიმაციით)
  st.turnTo = (target = 0, ms = 450) => new Promise(done => {
    cancelAnimationFrame(raf); vel = 0;
    const from = norm(angle), diff = norm(target - from);
    if (Math.abs(diff) < 0.5) { setAngle(target); return done(); }
    const t0 = performance.now();
    const step = t => {
      const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3;
      setAngle(from + diff * e);
      if (k < 1) raf = requestAnimationFrame(step); else { setAngle(target); done(); }
    };
    raf = requestAnimationFrame(step);
  });
  st.refresh = () => { dirty = true; ensure().catch(() => {}); };
  // ჩაცმის ანიმაციის დროს ჩანს ჩვეულებრივი (წინა) ნახატი, მერე ისევ 3D
  st.hold = () => { hold = true; draw(); };

  // თითით/მაუსით ტრიალი (ჰორიზონტალური მოძრაობა; ვერტიკალური გვერდს ასქროლებს)
  stage.style.touchAction = 'pan-y';
  stage.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { showBar(); ensure().catch(() => {}); } });
  stage.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hideBar(600); });
  stage.addEventListener('pointerdown', e => {
    if (e.button > 0 || e.target.closest('button, a, .chip, .turn-bar')) return;
    showBar(); ensure().catch(() => {});
    cancelAnimationFrame(raf); vel = 0;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), on: false };
  });
  stage.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.on) {
      if (Math.abs(dx) < 6) return;
      if (Math.abs(e.clientY - drag.y) > Math.abs(dx)) { drag = null; hideBar(); return; } // ასქროლებს
      drag.on = true; try { stage.setPointerCapture(e.pointerId); } catch { /* */ }
    }
    const w = Math.max(320, stage.getBoundingClientRect().width * 1.4); // სცენის ~1.4 სიგანე = სრული წრე
    const t = performance.now(), dA = dx / w * 360;
    vel = 0.7 * vel + 0.3 * (dA / Math.max(0.008, (t - drag.t) / 1000));
    drag.x = e.clientX; drag.t = t;
    if (model) setAngle(angle + dA);
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const was = drag.on; drag = null;
    if (was) spin();
    hideBar(e.pointerType === 'mouse' ? 2500 : 1600);
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  // ორჯერ დაჭერა: ისევ წინიდან
  stage.addEventListener('dblclick', e => { if (!e.target.closest('button, a, .turn-bar')) st.turnTo(0); });

  // თავად ბარიც სლაიდერია
  const fromBar = e => {
    const r = bar.querySelector('.tb-track').getBoundingClientRect();
    const k = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    if (model) setAngle(k * 360 - 180);
  };
  bar.addEventListener('pointerdown', e => {
    e.stopPropagation(); showBar(); cancelAnimationFrame(raf); vel = 0;
    ensure().then(() => fromBar(e)).catch(() => {});
    bar.setPointerCapture(e.pointerId); bar._drag = true;
  });
  bar.addEventListener('pointermove', e => { if (bar._drag) fromBar(e); });
  const barEnd = e => { bar._drag = false; const a = norm(angle); if (Math.abs(a) < 6) setAngle(0); hideBar(e.pointerType === 'mouse' ? 2500 : 1600); };
  bar.addEventListener('pointerup', barEnd);
  bar.addEventListener('pointercancel', barEnd);

  draw();
  ensure().catch(() => {});
  return (man._3d = st);
}
