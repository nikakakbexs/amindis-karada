// კაცუნა 3D-ში: თითით ან მაუსით ტრიალებს, ჩანს გვერდიდან და ზურგიდანაც.
// სხეული და დახატვა body3d.js-შია; აქ არის ტანსაცმელი (ნივთის ნახატი სხეულის ფორმას ეკვრის) და ტრიალი/ბარი.
import { MW, MH, S, RW, RH, OX, OY, CX, MAT, PART, Cloud, bodyCloud, groupOf, armSlice, newBuffers, render } from './body3d.js';

function grid(src, rect) { // სურათი -> 87x254 RGBA ბადე (უახლოესი პიქსელით)
  const cv = document.createElement('canvas'); cv.width = MW; cv.height = MH;
  const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.imageSmoothingEnabled = false;
  if (rect) ctx.drawImage(src, rect.x, rect.y, rect.w, rect.h); else ctx.drawImage(src, 0, 0, MW, MH);
  return new Uint32Array(ctx.getImageData(0, 0, MW, MH).data.buffer);
}
const alpha = c => c >>> 24;
const luma = c => 0.3 * (c & 255) + 0.59 * (c >> 8 & 255) + 0.11 * (c >> 16 & 255);
const nearOutline = c => Math.abs((c & 255) - 26) + Math.abs((c >> 8 & 255) - 22) + Math.abs((c >> 16 & 255) - 37) < 30;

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

// ნახატის მუქი გარე ხაზი გვერდით კედელზე ფერად არ გამოდგება (გვერდიდან შავი იქნებოდა): კიდის მუქ პიქსელებს
// უახლოესი შიდა ქსოვილის ფერი ეძლევა. კონტური დახატვისას თავიდან ივლება
function noOutline(tex) {
  const solid = o => alpha(tex[o]) >= 128, out = tex.slice();
  let near = new Uint8Array(tex.length); // კიდესთან (3 პიქსელში)
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    if (!solid(y * MW + x)) continue;
    for (let k = -3; k <= 3 && !near[y * MW + x]; k++) if (x + k < 0 || x + k >= MW || y + k < 0 || y + k >= MH || !solid(y * MW + x + k) || !solid((y + k) * MW + x)) near[y * MW + x] = 1;
  }
  let todo = [];
  for (let o = 0; o < tex.length; o++) if (near[o] && solid(o) && (nearOutline(tex[o]) || luma(tex[o]) < 38)) todo.push(o);
  const bad = new Set(todo);
  for (let r = 0; r < 5 && todo.length; r++) {
    const set = [];
    for (const o of todo) for (const p of [o - 1, o + 1, o - MW, o + MW]) if (tex[p] !== undefined && solid(p) && !bad.has(p)) { set.push([o, out[p]]); break; }
    if (!set.length) break;
    for (const [o, v] of set) { out[o] = v; bad.delete(o); }
    todo = todo.filter(o => bad.has(o));
  }
  return out;
}
// რიგის ტიპური (მედიანური) ფერი x0..x1-ში, მეზობელ რიგებთან ერთად (ერთ რიგზე დაყრდნობა ზოლებს ტოვებს)
function typical(tex, y, x0, x1, dy = 3) {
  const cs = [];
  for (let t = Math.max(0, y - dy); t <= Math.min(MH - 1, y + dy); t++) for (let x = x0; x <= x1; x++) { const v = tex[t * MW + x]; if (alpha(v) >= 128) cs.push(v); }
  if (!cs.length) return 0;
  cs.sort((p, q) => luma(p) - luma(q));
  return cs[Math.floor(cs.length * 0.6)];
}

// ზედაპირის ერთი რიგი: x0..x1 მონაკვეთი დახურულ კონტურად (sh.poly ან ოვალი sh.b, sh.cz, sh.n)
// ny(x, წინაა) -> ზედაპირის დახრა ზემოთ/ქვემოთ (ჩრდილისთვის)
let cloud = null;
function ring(y, x0, x1, sh, front, back, lid, bias, part, sideF, sideB, ny) {
  const pts = sh.poly || (sh.b > 0 ? ovalPoly(x0, x1, sh) : null);
  if (!pts) return;
  const row = y * MW, step = 0.5, mid = (x0 + x1 + 1) / 2, N = pts.length, list = [];
  let acc = step;
  for (let i = 1; i < N; i++) {
    const [xa, za] = pts[i - 1], [xb, zb, isFront] = pts[i], L = Math.hypot(xb - xa, zb - za);
    const [xp, zp] = pts[Math.max(0, i - 2)], [xn, zn] = pts[Math.min(N - 1, i + 1)]; // ნორმალი კონტურის მიმართულებიდან
    let nx = zn - zp, nz = -(xn - xp);
    const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
    acc += L;
    while (acc >= step) {
      acc -= step;
      const k = 1 - acc / (L || 1), x = xa + (xb - xa) * k, z = za + (zb - za) * k;
      const raw = Math.max(x0, Math.min(x1, Math.floor(x)));
      let color = (isFront ? front : back)[row + raw];
      if (alpha(color) < 128) color = front[row + raw];
      if (alpha(color) < 128 && !isFront) color = sideB;
      if (alpha(color) < 128) { list.push(null); continue; }
      // გვერდიდან ყურებისას გვერდითი კედელი რიგის ტიპურ ფერს იღებს (კიდის ნაკერები ზოლებად არ იწელება)
      let side = Math.abs(nx) > 0.6 && sideF ? (isFront ? sideF : sideB) : color;
      if (sh.pattern && Math.abs(nx) > 0.5) { // ზოლიანი/უჯრედიანი: იგივე ნახატი გვერდიდან „დაპროექტებული“ (ზურგიდან: იქ ღილები არ არის)
        const v = back[row + Math.max(x0, Math.min(x1, Math.floor(mid + z)))];
        if (alpha(v) >= 128 && !nearOutline(v)) side = v;
      }
      if (sh.side && Math.abs(nx) > 0.45) side = sh.side(z) || side;
      const v = ny ? ny(x, isFront) : 0, q = Math.hypot(1, v);
      list.push([x - CX, z, nx / q, v / q, nz / q, color, side]);
    }
  }
  if (list.length > 1) list.push(list[0]);
  for (let r = 0; r < S; r++) {
    let gap = true;
    for (const p of list) {
      if (!p) { gap = true; continue; }
      cloud.push(y * S + r, p[0], p[1], p[2], p[3], p[4], MAT.CLOTH, part, lid, gap, 1, p[5], p[6], bias);
      gap = false;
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
  const front = noOutline(g.front), back2 = noOutline(back);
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
      const tf = typical(front, y, x0, x1, 0), tb = typical(back2, y, x0, x1, 0);
      ring(y, x0, x1, sh, front, back2, 2 + gi, 0.4 * gi, x0 + x1 < MW ? PART.FOOT_L : PART.FOOT_R, tf, tb);
      for (let x = x0; x <= x1; x++) { const o = y * MW + x; DF[o] = Math.max(DF[o], sh.cz + sh.b); DB[o] = Math.max(DB[o], sh.b - sh.cz); }
    });
  }
}

// სხეულის სიღრმის რუკა ერთეულების ბადეზე: ჯგუფებად (თავი 1, ტანი და ფეხები 3, ხელები 4 და 5) რამდენად წინ (f) და უკან (k) არის
let depth = null;
function bodyDepth() {
  if (depth) return depth;
  const B = bodyCloud(), n = MW * MH, mk = () => ({ f: new Float32Array(n).fill(-99), k: new Float32Array(n).fill(-99) });
  const G = { 1: mk(), 3: mk(), 4: mk(), 5: mk() }, part = new Uint8Array(n), top = new Float32Array(n).fill(-99);
  for (let i = 0; i < B.n; i++) {
    const x = Math.floor(B.f.x[i] + CX); if (x < 0 || x >= MW) continue;
    const o = Math.floor(B.row[i] / S) * MW + x, z = B.f.z[i], p = B.part[i], g = G[groupOf(p)];
    if (z > g.f[o]) g.f[o] = z; if (-z > g.k[o]) g.k[o] = -z;
    if (z > top[o]) { top[o] = z; part[o] = p; }
  }
  return (depth = { G, part });
}
const blur = (v, r) => v.map((_, i) => { let s = 0, n = 0; for (let k = -r; k <= r; k++) if (v[i + k] !== undefined) { s += v[i + k]; n++; } return s / n; });

// ნივთის პიქსელები რომელ ნაწილს ეკუთვნის: სახელო (4/5) თუ ტანი (3) — რიგში უახლოესი სხეულის ნაწილით
function sleeves(g, part) {
  const lab = new Uint8Array(MW * MH);
  for (let y = 0; y < MH; y++) {
    const sy = y - OY, src = Math.max(OY + 13, Math.min(OY + 80, y)) * MW, arms = g.cat === 'top' || g.cat === 'outer' || g.cat === 'dress';
    // სახელოს და ტანს შორის ცარიელი სვეტი: საზღვარი ზუსტად იქ
    for (let x = 0; x < MW; x++) {
      if (alpha(g.front[y * MW + x]) < 128 && alpha(g.back[y * MW + x]) < 128) continue;
      let L = 3;
      if (arms && sy > 5 && sy <= 90) for (let k = 0; k < MW; k++) {
        const a = part[src + x - k], b = part[src + x + k], p = (x - k >= 0 && a) || (x + k < MW && b) || 0;
        if (p) { L = p === 4 || p === 5 ? p : 3; break; }
      }
      lab[y * MW + x] = L;
    }
  }
  return lab;
}

// შარვალი ზედას ქვეშ: სადაც ზედა ტანსაცმელი უფრო ვიწროა, შარვლის კიდე გვერდიდან აღარ გამოჩნდეს
function tuck(g, lab, garments) {
  for (const t of garments) if (t !== g && (t.cat === 'top' || t.cat === 'outer')) for (let y = OY + 40; y < OY + 100; y++) {
    let l = MW, r = -1;
    for (let x = Math.floor(CX) - 24; x <= CX + 24; x++) if (alpha(t.front[y * MW + x]) >= 128) { if (x < l) l = x; r = x; }
    // სახელო ცალკე დგას: ტანის მონაკვეთი შუიდან გარეთ, პირველ ცარიელ სვეტამდე
    const c = Math.floor(CX), on = (x, v = y) => alpha(t.front[v * MW + x]) >= 128 || alpha(t.back[v * MW + x]) >= 128;
    if (r < 0 || !on(c - 12, y + 3)) continue; // ბოლო რიგები რჩება, რომ ღრეჩო არ გაჩნდეს
    if (on(c)) { l = c; r = c; while (l > 0 && on(l - 1)) l--; while (r < MW - 1 && on(r + 1)) r++; }
    for (let x = 0; x < MW; x++) if (x < l || x > r) lab[y * MW + x] = 0;
  }
}
// ზურგის ნახატი: ელვა/ღილები და კაპიუშონის ღიობი მხოლოდ წინაა. შუა ზოლს მის გვერდით მყოფი ქსოვილი ფარავს,
// კაპიუშონის მუქ შიგნეულს კი ნივთის ტიპური ფერი (ბეწვი რჩება)
function backView(g, lab) {
  if (!g.open && !g.hood) return g.back;
  const out = g.back.slice(), c = Math.floor(CX), fab = typical(g.back, OY + 34, c - 16, c + 16, 14), W = 11, top = OY + 2;
  const mix = (p, q, k) => { const f = s => Math.round((p >> s & 255) * (1 - k) + (q >> s & 255) * k) << s; return ((255 << 24) | f(16) | f(8) | f(0)) >>> 0; };
  const mul = (v, k) => ((v & 0xff000000) | (Math.min(255, Math.round((v >> 16 & 255) * k)) << 16) | (Math.min(255, Math.round((v >> 8 & 255) * k)) << 8) | Math.min(255, Math.round((v & 255) * k))) >>> 0;
  const pick = (y, sg) => { for (let q = 0; q < 4; q++) { const v = g.back[y * MW + c + sg * (W + q)]; if (alpha(v) >= 128 && !nearOutline(v)) return v; } return 0; };
  for (let y = top; y < (g.open ? MH : OY + 48); y++) {
    const l = pick(y, -1), r = pick(y, 1); if (!l && !r) continue;
    for (let k = 1 - W; k < W; k++) { const o = y * MW + c + k; out[o] = mix(l || r, r || l, (k + W) / (2 * W)); lab[o] = lab[o] || 3; }
  }
  if (g.hood) for (let y = 0; y < OY + 8; y++) runs(y, i => (alpha(g.back[i]) >= 128 ? 1 : 0), (x0, x1) => {
    for (let x = x0 + 1; x < x1; x++) { const o = y * MW + x, u = (x - (x0 + x1) / 2) / ((x1 - x0) / 2 || 1); if (luma(g.back[o]) < luma(fab) * 1.35) out[o] = mul(fab, Math.round((1.06 - 0.22 * u * u) * 16) / 16); }
  });
  return out;
}

// garments: [{ front, back, cat, side, open, hood }] ქვემოდან ზემოთ (ფეხსაცმელი, შარვალი, ზედა, ქურთუკი)
function buildModel(garments) {
  const B = bodyCloud(), { G, part } = bodyDepth();
  cloud = new Cloud(300000);
  // სხეულის ის ადგილები, რომლებიც წინიდან ტანსაცმლის ქვეშაა (თავის და კისრის გარდა), არ იხატება
  const cover = new Uint8Array(MW * MH);
  for (const g of garments) for (let i = 0; i < cover.length; i++) if (alpha(g.front[i]) >= 128) cover[i] = 1;
  const f0 = B.f;
  cloud.append(B, i => {
    const p = B.part[i]; if (p <= 2 || p >= 10) return true;
    const x = Math.floor(f0.x[i] + CX), o = Math.floor(B.row[i] / S) * MW;
    if (cover[o + x] || (cover[o + x - 1] && cover[o + x + 1])) return false;
    if (p <= PART.ARM_R && p >= PART.ARM_L) { // სახელოიან რიგში ხელის კიდე სახელოს გარეთ არ გამოჩნდეს
      const ax = armSlice(B.row[i] / S - OY).cx;
      if (cover[o + Math.floor((p === PART.ARM_L ? ax : -ax) + CX)] && [-2, -1, 1, 2].some(k => cover[o + x + k])) return false;
    }
    return !(B.row[i] / S < OY + 16 && [-3, -2, -1, 1, 2, 3].some(k => cover[o + x + k] || cover[o + x + k * MW])); // მხრის კიდე ნაკერთან არ გამოჩნდეს
  });
  // თავის წინა ზედაპირს წინიდან უპირატესობა აქვს: კაპიუშონი და საყელო სახეს არ ფარავს
  for (let i = 0; i < cloud.n; i++)
    if (cloud.lid[i] === 255 && cloud.f.nz[i] >= -0.2) cloud.f.bias[i] = 4;
    else if (cloud.part[i] === PART.NECK && cloud.f.nz[i] > 0 && cloud.row[i] / S < OY - 2) cloud.f.bias[i] = 4; // ყელი წინიდან საყელოს ზემოთ ჩანს, როგორც ნახატში (render: მობრუნებისას მალე ქრება)
  // ტანის ფენა: თავის გასწვრივ ტანსაცმელი თავის უკან დგას
  const T = { f: G[3].f.slice(), k: G[3].k.slice() };
  for (let o = 0; o < MW * MH; o++) if (G[1].k[o] > -99) { T.f[o] = Math.max(T.f[o], 0.5); T.k[o] = Math.max(T.k[o], G[1].k[o]); }
  const DF = T.f, DB = T.k, under = { 4: [], 5: [] }; // under: ქვედა ფენის სახელოს სიღრმე რიგებად
  for (let o = 0; o < DF.length; o++) { if (DF[o] <= -99) DF[o] = -1; if (DB[o] <= -99) DB[o] = -1; }

  garments.forEach((g, gi) => {
    if (g.cat === 'shoes') { shoeRings(g, gi, DF, DB); return; }
    const pad = g.cat === 'outer' ? 1.7 : 1.2, pattern = isPatterned(g.front), lab = sleeves(g, part), lid = 2 + gi, bias = 0.4 * gi;
    if (g.cat === 'bottom') tuck(g, lab, garments);
    const front = noOutline(g.front), back = noOutline(backView(g, lab));
    // 1) სახელოები: მილები ხელის გარშემო
    const slv = { 4: [], 5: [] };
    for (let y = 0; y < MH; y++) runs(y, i => (lab[i] === 4 || lab[i] === 5 ? lab[i] : 0), (x0, x1, p) => { const q = slv[p][y]; if (!q || x1 - x0 > q[1] - q[0]) slv[p][y] = [x0, x1]; });
    const hidden = g.cat === 'top' && garments.some(t => t.cat === 'outer' && sleeves(t, part).some(v => v === 4)); // ქურთუკის სახელოში არ ჩანს
    for (const p of [4, 5]) {
      const ys = Object.keys(slv[p]).map(Number); if (!ys.length || hidden) continue;
      const dep = ys.map(y => {
        const a = armSlice(y - OY), w = (slv[p][y][1] - slv[p][y][0] + 1) / 2, d = pad, u = under[p][y];
        const top = Math.min(1, Math.max(0.45, (y - ys[0] + 2) / 7)); // მხარზე მრგვლდება
        const m = (a.zf + a.zb) / 2, h = Math.max((a.zf - a.zb) / 2 + d, w * 0.86) * Math.sqrt(top);
        return u ? [Math.max(m + h, u[0] + 0.9), Math.max(h - m, u[1] + 0.9)] : [m + h, h - m];
      });
      const F = blur(dep.map(d => d[0]), 3), K = blur(dep.map(d => d[1]), 3);
      ys.forEach((y, i) => { under[p][y] = [F[i], K[i]]; });
      ys.forEach((y, i) => {
        const [x0, x1] = slv[p][y], b = (F[i] + K[i]) / 2, cz = (F[i] - K[i]) / 2;
        ring(y, x0, x1, { b, cz, n: 2.1, pattern }, front, back, lid, bias, p, typical(front, y, x0, x1), typical(back, y, x0, x1), i < 5 ? () => -0.6 + i * 0.12 : null);
      });
    }
    // 2) ტანი / ფეხები: სიღრმის რუკა, რომელიც სხეულს ზემოდან ედება
    const rows = [], H = new Map(), KM = new Map();
    for (let y = 0; y < MH; y++) runs(y, i => (lab[i] === 3 ? 1 : 0), (x0, x1) => {
      const w = x1 - x0 + 1, a = w / 2;
      let yy = -1; // უახლოესი რიგი, სადაც ქვეშ სხეულია (ფართო ბოლოები, კაპიუშონის თავი...)
      for (let dy = 0; dy <= 16 && yy < 0; dy++) for (const t of dy ? [y - dy, y + dy] : [y]) {
        if (t < 0 || t >= MH || yy >= 0) continue;
        for (let x = x0; x <= x1; x++) if (DF[t * MW + x] >= 0) { yy = t; break; }
      }
      let f = new Array(w).fill(-1), k = new Array(w).fill(-1);
      if (yy >= 0) for (let x = x0; x <= x1; x++) { f[x - x0] = DF[yy * MW + x]; k[x - x0] = DB[yy * MW + x]; }
      const fill = v => { // ცარიელი სვეტები (ქსოვილი სხეულს გარეთ): მეზობლებს შორის გადაბმა
        const idx = v.map((z, i) => z >= 0 ? i : -1).filter(i => i >= 0);
        if (!idx.length) return v.map((_, i) => Math.min(a * 0.6, 11) * Math.sqrt(Math.max(0, 1 - ((i + 0.5 - a) / a) ** 2)));
        return v.map((z, i) => {
          if (z >= 0) return z;
          const l = idx.filter(j => j < i).pop(), r = idx.find(j => j > i);
          if (l === undefined) return v[r]; if (r === undefined) return v[l];
          return v[l] + (v[r] - v[l]) * (i - l) / (r - l);
        });
      };
      const drape = v => { // ქსოვილი ჩაღრმავებებში არ ჩადის (იღლია, ფეხებს შორის)
        let m = v;
        for (let r = 0; r < 2; r++) m = m.map((z, i) => Math.max(z, m[i - 1] ?? z, m[i + 1] ?? z));
        return blur(blur(m, 2), 2);
      };
      f = drape(fill(f)); k = drape(fill(k));
      if (g.cat === 'bottom') { // განიერი ტოტი გვერდიდანაც განიერია: სიღრმე წინა სიგანეს მიჰყვება
        const leg = x0 < CX - 4 && x1 > CX + 4 ? a / 2 : a, add = 0.86 * leg - pad - (Math.max(...f) + Math.max(...k)) / 2;
        if (add > 0) { f = f.map(v => v + add * 0.9); k = k.map(v => v + add * 1.1); }
      }
      rows.push({ y, x0, x1, w, a });
      for (let i = 0; i < w; i++) { H.set(y * MW + x0 + i, f[i]); KM.set(y * MW + x0 + i, k[i]); }
    });
    // სიმძიმე: ქსოვილი მკერდიდან და დუნდულებიდან ქვემოთ თავისუფლად ეშვება (წელში აღარ ვარდება), მერე სიმაღლეშიც გლუვდება
    for (const M of [H, KM]) {
      const fall = g.cat === 'bottom' ? 0.2 : g.cat === 'outer' ? 0.07 : 0.11;
      for (const [o, v] of M) { const u = M.get(o - MW); if (u !== undefined && o >= (OY + 8) * MW && u - fall > v) M.set(o, u - fall); }
      const c = new Map(M);
      for (const o of c.keys()) { let q = 0, n = 0; for (let k = -3; k <= 3; k++) { const v = c.get(o + k * MW); if (v !== undefined) { q += v; n++; } } M.set(o, q / n); }
    }
    const upd = [];
    for (const { y, x0, x1, w, a } of rows) {
      const edge = i => { const u = Math.min(1, Math.abs((i + 0.5 - a) / a)); return Math.pow(Math.max(0, 1 - Math.pow(u, 3.4)), 1 / 2.6); };
      const o0 = y * MW + x0, sit = (v, u) => (u >= 0 ? Math.max(v, u + 0.7) : v);
      const zf = i => sit((H.get(o0 + i) + pad) * edge(i), DF[o0 + i]), zb = i => sit((KM.get(o0 + i) + pad) * edge(i), DB[o0 + i]);
      const at = (fn, x) => { const t = Math.max(0, Math.min(w - 1, x - 0.5)), i = Math.floor(t), k = t - i; return fn(i) * (1 - k) + fn(Math.min(w - 1, i + 1)) * k; };
      const mid = (zf(w - 1) - zb(w - 1)) / 2, midL = (zf(0) - zb(0)) / 2, poly = [[x1 + 0.99, mid, true]];
      for (let x = w - 0.25; x > 0; x -= 0.5) poly.push([x0 + x, at(zf, x), true]);
      poly.push([x0 + 0.01, midL, true], [x0 + 0.01, midL, false]);
      for (let x = 0.25; x < w; x += 0.5) poly.push([x0 + x, -at(zb, x), false]);
      poly.push([x1 + 0.99, mid, false]);
      const ny = (x, isF) => { const M = isF ? H : KM, o = y * MW + Math.floor(x), u = M.get(o - 2 * MW), d = M.get(o + 2 * MW); return u === undefined || d === undefined ? 0 : -(d - u) / 4; };
      ring(y, x0, x1, { poly, pattern }, front, back, lid, bias, PART.TORSO, typical(front, y, x0, x1), typical(back, y, x0, x1), ny);
      for (let i = 0; i < w; i++) upd.push([o0 + i, zf(i), zb(i)]);
    }
    for (const [o, f, k] of upd) { DF[o] = Math.max(DF[o], f); DB[o] = Math.max(DB[o], k); } // შემდეგი ფენა ამას ედება
  });
  const m = cloud; cloud = null;
  return m;
}

// ---------- ტრიალი, ბარი ----------
const VIEWS = [[0, 'წინიდან'], [45, 'ნახევრად გვერდიდან'], [90, 'გვერდიდან'], [135, 'ნახევრად ზურგიდან'], [180, 'ზურგიდან']];
const norm = d => ((d % 360) + 540) % 360 - 180; // -180..180

// man: .pxman; stage: სცენა (აქ ვიჭერთ თითს/მაუსს და აქ ჩნდება ბარი)
export function attach3d(man, stage) {
  if (man._3d) return man._3d;
  const cv = document.createElement('canvas');
  cv.className = 'pm-3d'; cv.width = RW; cv.height = RH;
  man.append(cv);
  const ctx = cv.getContext('2d'), img = ctx.createImageData(RW, RH), buf = newBuffers();
  buf.out = new Uint32Array(img.data.buffer);
  const bar = document.createElement('div');
  bar.className = 'turn-bar';
  bar.innerHTML = `<div class="tb-track"><i style="left:0"></i><i style="left:25%"></i><i style="left:50%"></i><i style="left:75%"></i><i style="left:100%"></i>
    <b class="tb-dot"></b></div><div class="tb-labels"><span>ზურგი</span><span>გვერდი</span><span>წინ</span><span>გვერდი</span><span>ზურგი</span></div>`;
  bar.setAttribute('role', 'slider'); bar.setAttribute('aria-label', 'კაცუნას მობრუნება');
  bar.setAttribute('aria-valuemin', '-180'); bar.setAttribute('aria-valuemax', '180');
  stage.append(bar);
  const dot = bar.querySelector('.tb-dot'), labels = [...bar.querySelectorAll('.tb-labels span')];

  let angle = 0, model = null, dirty = true, vel = 0, raf = 0, hideT = 0, drag = null;
  const st = { get angle() { return angle; } };

  async function ensure() {
    if (model && !dirty) return model;
    const art = man.querySelector('.pm-body');
    if (!art.complete || !art.naturalWidth) { art.addEventListener('load', () => st.refresh(), { once: true }); return model; } // ფორმას კაცუნას ნახატი სჭირდება
    dirty = false;
    bodyCloud(grid(art));
    const gs = [];
    for (const el of man.querySelectorAll('.pm-clothes .pm-cloth')) {
      const a = el._art; if (!a) continue;
      const rect = { x: a.x + OX, y: a.y + OY, w: a.w, h: a.h };
      gs.push({ front: grid(a.cv, rect), back: grid(a.back || a.cv, rect), cat: el.dataset.cat, open: a.open, hood: a.hood, side: a.side && sideTex(a.side) });
    }
    model = buildModel(gs);
    draw();
    return model;
  }
  function draw() {
    const a = norm(angle), turned = Math.abs(a) > 0.5;
    if (turned && (dirty || !model)) { ensure().catch(() => {}); return; }
    man.classList.toggle('turned', turned && !!model);
    if (turned && model) { render(model, a, buf); ctx.putImageData(img, 0, 0); }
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
  // ფორმა წინასწარ, თავისუფალ დროს იანგარიშება, რომ პირველი შემობრუნება არ დაყოვნდეს
  const idle = window.requestIdleCallback || (f => setTimeout(f, 300));
  const prepare = () => idle(() => { if (man.isConnected && dirty) ensure().catch(() => {}); }, { timeout: 3000 });
  st.refresh = () => { dirty = true; if (Math.abs(norm(angle)) > 0.5) ensure().catch(() => {}); else prepare(); };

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

  draw(); prepare();
  return (man._3d = st);
}
