// პიქსელური კაცუნა 3D-ში: თითით ან მაუსით ტრიალებს, ჩანს გვერდიდან და ზურგიდანაც.
// როგორ: ყოველი რიგი (პიქსელის ხაზი) სხეულის ნაწილისთვის (თავი, ტანი, ხელი, ფეხი...) არის ოვალი,
// რომლის წინა ზედაპირი წინა ნახატიდან იღებს ფერს, უკანა ზურგის ნახატიდან (public/man/*-back.png).
// ტანსაცმელი იმავე ოვალებს ოდნავ დიდად ეკვრის. დახატვა ხდება 87x254 ბადეზე (იგივე პიქსელები),
// ბოლოს გარე კონტური თავიდან ივლება, ამიტომ ნებისმიერ კუთხეზე პიქსელ-არტად რჩება.
const MW = 87, MH = 254, CX = MW / 2, OX = 3, OY = 44;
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
  const [bf, bb, hf, hb, pm] = await Promise.all(['/man/body.png', '/man/body-back.png', '/man/head.png', '/man/head-back.png', '/man/parts.png']
    .map(loadImg));
  const parts = grid(pm).map(c => c & 255);
  return (base = { bf: grid(bf), bb: grid(bb), hf: grid(hf), hb: grid(hb), parts });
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
  [66, 11.5, 12.5], [76, 11, 14.5], [84, 10, 12]];
const LEG = [[70, 1.1, 1.15], [110, 1.1, 1.05], [130, 1, 0.95], [140, 1.05, 0.9], [152, 0.95, 1.3], [168, 0.95, 1.2], [185, 0.95, 0.95]];
const HEAD = [[-44, 1, 1.15], [-30, 1.05, 1.2], [-20, 1.1, 1.05], [-10, 1.05, 0.85], [-4, 0.95, 0.8]];
const fb = (f, k, n = 2) => ({ b: (f + k) / 2, cz: (f - k) / 2, n });
function partShape(p, a, y) {
  const sy = y - OY; // sweater-ის კოორდინატები (tools/draw-man.py)
  switch (p) {
    case 1: { const [f, k] = lerpTab(HEAD, sy); return fb(a * f, a * k); }   // თავი: კეფა უკან, სახე წინ
    case 10: return { b: Math.min(a, 1.6), cz: -2, n: 2 };                     // ყური
    case 2: return fb(a * 0.95, a * 1.05);                                     // კისერი
    case 3: { const [f, k] = lerpTab(TORSO, sy); return fb(Math.min(f, a * 1.1), Math.min(k, a * 1.1)); } // ტანი
    case 4: case 5: return fb(a * (sy > 79 ? 0.9 : 1.1), a * (sy > 79 ? 0.9 : 1.1)); // ხელი / მტევანი
    case 6: case 7: { const [f, k] = lerpTab(LEG, sy); return fb(a * f, a * k); } // ფეხი: მუხლი წინ, წვივი უკან
    case 8: case 9: { const t = Math.max(0, Math.min(1, (sy - 191) / 15)); // ტერფი წინ არის წაწეული
      return { b: a * 0.9 + t * 6, cz: t * 4.5, n: 2.2 }; }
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

// ნივთი ზოლიანი/უჯრედიანია? (მთავარი ფერისგან აშკარად განსხვავებული ფერი ბევრ რიგშია)
function isPatterned(tex) {
  let rows = 0, hit = 0;
  for (let y = 0; y < MH; y++) {
    const cs = []; for (let x = 0; x < MW; x++) { const v = tex[y * MW + x]; if (alpha(v) >= 128 && !nearOutline(v)) cs.push(v); }
    if (cs.length < 12) continue;
    rows++; cs.sort((p, q) => luma(p) - luma(q));
    const m = cs[cs.length >> 1], far = v => Math.hypot((v & 255) - (m & 255), (v >> 8 & 255) - (m >> 8 & 255), (v >> 16 & 255) - (m >> 16 & 255)) > 85;
    if (cs.filter(far).length > cs.length * 0.15) hit++;
  }
  return rows > 10 && hit > rows * 0.6;
}

// ზედაპირის წერტილები: რიგის ერთი მონაკვეთი (x0..x1) ოვალურ კონტურად, თანაბარი ბიჯით
const P = { x: [], z: [], nx: [], nz: [], y: [], c: [], c2: [], bias: [], lid: [] };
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
  const mF = med(front), dark = Math.min(70, luma(mF) * 0.55), maxSkip = medSide ? 3 : 2;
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
  // ზოლიანი/უჯრედიანი ნივთი: გვერდით კედელზე ერთი ფერის მაგივრად იგივე ნახატია, გვერდიდან „დაპროექტებული“ (სვეტი
  // სიღრმეზეა დამოკიდებული), ამიტომ ზოლები სწორია. ვიღებთ ზურგის ნახატს: იქ ღილები და ჯიბე არ არის
  const mid = (x0 + x1 + 1) / 2;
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
      if (sh.pattern && Math.abs(nx) > 0.5) {
        const v = back[row + Math.max(loB, Math.min(hiB, Math.floor(mid + z)))];
        side = alpha(v) >= 128 && luma(v) >= dark && !nearOutline(v) ? v : side;
      }
      if (sh.side && Math.abs(nx) > 0.45) side = sh.side(z) || side;
      P.x.push(x - CX); P.z.push(z); P.nx.push(nx); P.nz.push(nz); P.y.push(y);
      P.c.push(color); P.c2.push(side); P.bias.push(isFront ? biasFront : biasBack); P.lid.push(lid);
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
  const TOE = 9; // ცხვრის სიმაღლე რიგებში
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
      const A = Math.max(a, 3);
      let sh = shoeProfile(bot - y, A);
      if (S) {
        // ნივთის გვერდითი ხატულიდან: ამ სიმაღლეზე სად იწყება (ქუსლი) და სად მთავრდება (ცხვირი) ფეხსაცმელი.
        // სიგრძე ძირის სიგანიდან (ფეხსაცმელი ~3.9-ჯერ გრძელია ნახევარსიგანეზე), ტერფის ღერძი ქუსლიდან 32%-ზე
        let sl = c, sr = c; while (sl > 0 && alpha(g.front[bot * MW + sl - 1]) >= 128) sl--; while (sr < MW - 1 && alpha(g.front[bot * MW + sr + 1]) >= 128) sr++;
        const A0 = Math.max(3, (sr - sl + 1) / 2), Lz = 3.9 * A0, H = 0.32 * Lz;
        const v = (y - top + 0.5) / Math.max(1, bot - top + 1);
        let sy = Math.min(S.h - 1, Math.max(0, Math.floor(v * S.h)));
        for (let k = 0; k < S.h && !S.spans[sy]; k++) sy = S.spans[sy + k] ? sy + k : S.spans[sy - k] ? sy - k : sy;
        const sp = S.spans[sy];
        const zOf = x => (S.toeRight ? x : S.w - x) / S.w * Lz - H; // x: ხატულის სვეტის კიდე
        if (sp) {
          const [l, r] = sp, zs = [zOf(l), zOf(r)];
          let F = Math.max(...zs), K = -Math.min(...zs);
          if (F + K < 2) F += 1, K += 1;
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
      ring(y, x0, x1, sh, g.front, g.back, 2 + gi, 0.4 * gi, 0.4 * gi);
      for (let x = x0; x <= x1; x++) { const o = y * MW + x; DF[o] = Math.max(DF[o], sh.cz + sh.b); DB[o] = Math.max(DB[o], sh.b - sh.cz); }
    });
  }
}

// garments: [{ front: Uint32Array, back: Uint32Array }] ქვემოდან ზემოთ (ფეხსაცმელი, შარვალი, ზედა, ქურთუკი)
function buildModel(B, garments) {
  for (const k in P) P[k] = [];
  const body = []; // body[y] = [{x0,x1,b,cz}]
  // სხეულის ის ადგილები, რომლებიც წინიდან ტანსაცმლის ქვეშაა (თავის და კისრის გარდა), საერთოდ არ იხატება
  const cover = new Uint8Array(MW * MH);
  for (const g of garments) for (let i = 0; i < cover.length; i++) if (alpha(g.front[i]) >= 128 && B.parts[i] !== 1 && B.parts[i] !== 2 && B.parts[i] !== 10) cover[i] = 1;
  for (let y = 0; y < MH; y++) {
    body[y] = [];
    runs(y, i => alpha(B.bf[i]) >= 128 ? B.parts[i] || 3 : 0, (x0, x1, p) => {
      const sh = partShape(p, (x1 - x0 + 1) / 2, y);
      body[y].push({ x0, x1, p, ...sh });
      ring(y, x0, x1, sh, B.bf, B.bb, 1, 0, 0, cover);
    });
    // თავი ტანსაცმლის ზემოთ ჩანს (წინიდან), ამიტომ წინა ზედაპირს უპირატესობა აქვს
    runs(y, i => alpha(B.hf[i]) >= 128 ? B.parts[i] || 1 : 0, (x0, x1, p) => {
      ring(y, x0, x1, partShape(p, (x1 - x0 + 1) / 2, y), B.hf, B.hb, 255, 4, 0.2);
    });
  }
  // სხეულის (და უკვე ჩაცმულის) სიღრმის რუკა: თითო პიქსელზე რამდენად წინ (DF) და უკან (DB) არის ზედაპირი.
  // ტანსაცმელი ამ ფორმას ედება ზემოდან, ამიტომ ნებისმიერი ნივთი სხეულის ფორმას მიჰყვება (მკერდი, უკანალი, წვივი...)
  const DF = new Float32Array(MW * MH).fill(-1), DB = new Float32Array(MW * MH).fill(-1);
  for (let y = 0; y < MH; y++) for (const r of body[y]) {
    const a = (r.x1 - r.x0 + 1) / 2, cx = r.x0 + a;
    for (let x = r.x0; x <= r.x1; x++) {
      const u = Math.min(1, Math.abs(x + 0.5 - cx) / a), z = r.b * Math.pow(1 - Math.pow(u, r.n), 1 / r.n), o = y * MW + x;
      // თავის გასწვრივ (კაპიუშონი, მაღალი საყელო) ტანსაცმელი თავის უკან დგას, სახეს არ ფარავს
      DF[o] = Math.max(DF[o], r.p === 1 || r.p === 10 ? 0.5 : r.cz + z);
      DB[o] = Math.max(DB[o], z - r.cz);
    }
  }
  const blur = (v, r) => v.map((_, i) => { let s = 0, n = 0; for (let k = -r; k <= r; k++) if (v[i + k] !== undefined) { s += v[i + k]; n++; } return s / n; });
  garments.forEach((g, gi) => {
    const pad = 1.3;
    const upd = [], pattern = g.cat !== 'shoes' && isPatterned(g.front);
    if (g.cat === 'shoes') { shoeRings(g, gi, DF, DB); return; }
    for (let y = 0; y < MH; y++) {
      runs(y, i => alpha(g.front[i]) >= 128 || alpha(g.back[i]) >= 128 ? 1 : 0, (x0, x1) => { // წინ გამჭვირვალე ადგილი (V საყელო) ზურგიდან ქსოვილია
        const w = x1 - x0 + 1, a = w / 2, cx = x0 + a;
        // უახლოესი რიგი, სადაც ქვეშ სხეულია (ფართო ბოლოები, კაპიუშონის თავი...)
        let yy = -1;
        for (let dy = 0; dy <= 16 && yy < 0; dy++) for (const t of dy ? [y - dy, y + dy] : [y]) {
          if (t < 0 || t >= MH || yy >= 0) continue;
          for (let x = x0; x <= x1; x++) if (DF[t * MW + x] >= 0) { yy = t; break; }
        }
        let f = new Array(w).fill(-1), k = new Array(w).fill(-1);
        if (yy >= 0) for (let x = x0; x <= x1; x++) { f[x - x0] = DF[yy * MW + x]; k[x - x0] = DB[yy * MW + x]; }
        // ცარიელი სვეტები (ქსოვილი სხეულს გარეთ): მეზობლებს შორის გადაბმა
        const fill = v => {
          const idx = v.map((z, i) => z >= 0 ? i : -1).filter(i => i >= 0);
          if (!idx.length) return v.map((_, i) => Math.min(a * 0.6, 11) * Math.sqrt(Math.max(0, 1 - ((i + 0.5 - a) / a) ** 2)));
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
          for (let r = 0; r < 2; r++) m = m.map((z, i) => Math.max(z, m[i - 1] ?? z, m[i + 1] ?? z));
          return blur(blur(m, 2), 2);
        };
        f = drape(fill(f)); k = drape(fill(k));
        // ფართო ნივთი (პალტო, პარკა) კიდესთან თხელდება, მაგრამ ქვეშ მყოფს (ფეხი, შარვალი) მაინც ფარავს
        const uf = [], ub = [];
        for (let x = x0; x <= x1; x++) { uf.push(DF[y * MW + x]); ub.push(DB[y * MW + x]); }
        const poly = [];
        const edge = u => Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(u)), 6)), 1 / 6);
        const zf = i => Math.max((f[i] + pad) * edge((i + 0.5 - a) / a), uf[i] >= 0 ? uf[i] + 0.7 : 0);
        const zb = i => Math.max((k[i] + pad) * edge((i + 0.5 - a) / a), ub[i] >= 0 ? ub[i] + 0.7 : 0);
        const mid = (zf(w - 1) - zb(w - 1)) / 2, midL = (zf(0) - zb(0)) / 2;
        poly.push([x1 + 0.99, mid, true]);
        // ზედაპირი სვეტებს შორის გლუვად (საფეხურების გარეშე)
        const at = (fn, x) => { const t = Math.max(0, Math.min(w - 1, x - 0.5)), i = Math.floor(t), k = t - i; return fn(i) * (1 - k) + fn(Math.min(w - 1, i + 1)) * k; };
        for (let x = w - 0.25; x > 0; x -= 0.5) poly.push([x0 + x, at(zf, x), true]);
        poly.push([x0 + 0.01, midL, true], [x0 + 0.01, midL, false]);
        for (let x = 0.25; x < w; x += 0.5) poly.push([x0 + x, -at(zb, x), false]);
        poly.push([x1 + 0.99, mid, false]);
        ring(y, x0, x1, { poly, pattern }, g.front, g.back, 2 + gi, 0.4 * gi, 0.4 * gi);
        for (let i = 0; i < w; i++) upd.push([y * MW + x0 + i, zf(i), zb(i)]);
      });
    }
    // შემდეგი (ზედა) ფენა ამ ნივთს ზემოდან ედება
    for (const [o, zf, zb] of upd) { DF[o] = Math.max(DF[o], zf); DB[o] = Math.max(DB[o], zb); }
  });
  const N = P.x.length, f = k => Float32Array.from(P[k]);
  return { N, x: f('x'), z: f('z'), nx: f('nx'), nz: f('nz'), bias: f('bias'), y: Uint16Array.from(P.y),
    c: Uint32Array.from(P.c), c2: Uint32Array.from(P.c2), lid: Uint8Array.from(P.lid) };
}

// ერთი კადრი კუთხეზე deg (0 = წინიდან, 180 = ზურგიდან)
const zbuf = new Float32Array(MW * MH), lidb = new Uint8Array(MW * MH);
function render(m, deg, out) {
  const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
  const shadeK = Math.min(1, Math.abs(s) * 1.4) * 0.8; // წინიდან და ზურგიდან ნახატის საკუთარი ჩრდილები საკმარისია
  const cols = Math.abs(s) > 0.26 ? m.c2 : m.c;
  zbuf.fill(-1e9); lidb.fill(0); out.fill(0);
  for (let i = 0; i < m.N; i++) {
    const x = m.x[i], z = m.z[i];
    const col = Math.floor(x * c + z * s + CX);
    if (col < 0 || col >= MW) continue;
    const d = -x * s + z * c + m.bias[i], o = m.y[i] * MW + col;
    if (d <= zbuf[o]) continue;
    zbuf[o] = d; lidb[o] = m.lid[i];
    let px = cols[i];
    if (shadeK) {
      const nx = m.nx[i] * c + m.nz[i] * s, nz = -m.nx[i] * s + m.nz[i] * c;
      const lit = Math.max(0, -0.6 * nx + 0.8 * nz);
      const k = 1 - shadeK * (1 - lit) * 0.55;
      px = (px & 0xff000000) | (Math.round((px >> 16 & 255) * k) << 16) | (Math.round((px >> 8 & 255) * k) << 8) | Math.round((px & 255) * k);
    }
    out[o] = px;
  }
  // კონტური: სილუეტის კიდე და ტანსაცმლის კიდე მის ქვეშ მყოფ ფენაზე
  const edge = [];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const o = y * MW + x, L = lidb[o];
    if (!L) continue;
    const nb = [x > 0 ? lidb[o - 1] : 0, x < MW - 1 ? lidb[o + 1] : 0, y > 0 ? lidb[o - MW] : 0, y < MH - 1 ? lidb[o + MW] : 0];
    if (nb.some(v => !v) || (L >= 2 && L < 255 && nb.some(v => v && v < L))) edge.push(o);
  }
  for (const o of edge) out[o] = OUTLINE;
}

// ---------- ტრიალი, ბარი ----------
const VIEWS = [[0, 'წინიდან'], [45, 'ნახევრად გვერდიდან'], [90, 'გვერდიდან'], [135, 'ნახევრად ზურგიდან'], [180, 'ზურგიდან']];
const norm = d => ((d % 360) + 540) % 360 - 180; // -180..180

// man: .pxman; stage: სცენა (აქ ვიჭერთ თითს/მაუსს და აქ ჩნდება ბარი)
export function attach3d(man, stage) {
  if (man._3d) return man._3d;
  const cv = document.createElement('canvas');
  cv.className = 'pm-3d'; cv.width = MW; cv.height = MH;
  man.append(cv);
  const ctx = cv.getContext('2d'), img = ctx.createImageData(MW, MH), out = new Uint32Array(img.data.buffer);
  const bar = document.createElement('div');
  bar.className = 'turn-bar';
  bar.innerHTML = `<div class="tb-track"><i style="left:0"></i><i style="left:25%"></i><i style="left:50%"></i><i style="left:75%"></i><i style="left:100%"></i>
    <b class="tb-dot"></b></div><div class="tb-labels"><span>ზურგი</span><span>გვერდი</span><span>წინ</span><span>გვერდი</span><span>ზურგი</span></div>`;
  bar.setAttribute('role', 'slider'); bar.setAttribute('aria-label', 'კაცუნას მობრუნება');
  bar.setAttribute('aria-valuemin', '-180'); bar.setAttribute('aria-valuemax', '180');
  stage.append(bar);
  const dot = bar.querySelector('.tb-dot'), labels = [...bar.querySelectorAll('.tb-labels span')];

  let angle = 0, model = null, building = null, dirty = true, vel = 0, raf = 0, hideT = 0, drag = null;
  const st = { get angle() { return angle; } };

  async function ensure() {
    if (model && !dirty) return model;
    if (building) return building;
    building = (async () => {
      dirty = false;
      const B = await loadBase();
      const gs = [];
      for (const el of man.querySelectorAll('.pm-clothes .pm-cloth')) {
        const a = el._art; if (!a) continue;
        const rect = { x: a.x + OX, y: a.y + OY, w: a.w, h: a.h };
        gs.push({ front: grid(a.cv, rect), back: grid(a.back || a.cv, rect), cat: el.dataset.cat, side: a.side && sideTex(a.side) });
      }
      model = buildModel(B, gs);
      building = null;
      if (dirty) return ensure();
      draw();
      return model;
    })().catch(e => { building = null; throw e; });
    return building;
  }
  function draw() {
    const a = norm(angle), turned = Math.abs(a) > 0.5;
    if (turned && (dirty || !model) && !building) ensure().catch(() => {});
    man.classList.toggle('turned', turned && !!model);
    if (turned && model) { render(model, a, out); ctx.putImageData(img, 0, 0); }
    dot.style.left = `${(a + 180) / 360 * 100}%`;
    const near = Math.round((a + 180) / 90); // უახლოესი წარწერა (ზურგი, გვერდი, წინ...) მუქდება
    labels.forEach((l, i) => l.classList.toggle('on', i === near));
    bar.setAttribute('aria-valuenow', String(Math.round(a)));
    bar.setAttribute('aria-valuetext', VIEWS.reduce((p, q) => Math.abs(q[0] - Math.abs(a)) < Math.abs(p[0] - Math.abs(a)) ? q : p)[1]);
  }
  const setAngle = d => { angle = d; draw(); };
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
  st.refresh = () => { dirty = true; if (Math.abs(norm(angle)) > 0.5) ensure().catch(() => {}); };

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
  return (man._3d = st);
}
