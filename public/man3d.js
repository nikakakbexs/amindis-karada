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
  const [bf, bb, hf, hb, pm] = await Promise.all(['body', 'body-back', 'head', 'head-back', 'parts']
    .map(n => loadImg(`/man/${n}.png?v=3d1`)));
  const parts = grid(pm).map(c => c & 255);
  return (base = { bf: grid(bf), bb: grid(bb), hf: grid(hf), hb: grid(hb), parts });
}

// სხეულის ნაწილის განივკვეთი რიგში: a ნახევარსიგანე -> { b სიღრმე, cz წინ წაწევა, n ფორმა (2 ოვალი, მეტი = კუთხოვანი) }
function partShape(p, a, y) {
  const sy = y - OY; // sweater-ის კოორდინატები (tools/draw-man.py)
  switch (p) {
    case 1: return { b: a * 1.08, cz: -0.5, n: 2 };                    // თავი
    case 10: return { b: Math.min(a, 1.6), cz: -2, n: 2 };              // ყური
    case 2: return { b: a * 0.95, cz: 0, n: 2 };                       // კისერი
    case 3: return { b: Math.min(a * 0.62, 11), cz: 0, n: 2.4 };        // ტანი
    case 4: case 5: return { b: a * (sy > 79 ? 0.75 : 0.95), cz: 0, n: 2 }; // ხელი / მტევანი
    case 6: case 7: return { b: a * 0.95, cz: 0, n: 2 };               // ფეხი
    case 8: case 9: { const t = Math.max(0, Math.min(1, (sy - 191) / 15)); // ტერფი წინ არის წაწეული
      return { b: a * 0.9 + t * 6, cz: t * 4.5, n: 2.2 }; }
  }
  return { b: a * 0.8, cz: 0, n: 2 };
}

// ზედაპირის წერტილები: რიგის ერთი მონაკვეთი (x0..x1) ოვალურ კონტურად, თანაბარი ბიჯით
const P = { x: [], z: [], nx: [], nz: [], y: [], c: [], c2: [], bias: [], lid: [] };
function ring(y, x0, x1, sh, front, back, lid, biasFront, biasBack, hide = null, medSide = lid > 1 && lid < 255) {
  const a = (x1 - x0 + 1) / 2, cx = x0 + a, { b, cz, n } = sh;
  if (b <= 0) return;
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
  const M = 160, pts = [];
  for (let i = 0; i <= M; i++) {
    const t = i / M * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    pts.push([(a - 0.01) * Math.sign(c) * Math.abs(c) ** (2 / n), b * Math.sign(s) * Math.abs(s) ** (2 / n), c, s]); // კიდე x0..x1 შიგნით
  }
  const step = 0.42;
  let acc = step;
  for (let i = 1; i < pts.length; i++) {
    const [xa, za] = pts[i - 1], [xb, zb, c, s] = pts[i];
    const L = Math.hypot(xb - xa, zb - za);
    acc += L;
    while (acc >= step) {
      acc -= step;
      const k = 1 - acc / (L || 1), x = xa + (xb - xa) * k, z = za + (zb - za) * k;
      // ნორმალი (სუპერელიფსი)
      let nx = Math.sign(c) * Math.abs(c) ** (2 * (n - 1) / n) / a, nz = Math.sign(s) * Math.abs(s) ** (2 * (n - 1) / n) / b;
      const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
      const raw = Math.max(x0, Math.min(x1, Math.floor(cx + x)));
      if (hide && hide[row + raw]) continue; // ტანსაცმლის ქვეშაა: არსაიდან ჩანს
      const isFront = z >= 0;
      let color = isFront ? front[row + Math.max(lo, Math.min(hi, raw))] : back[row + Math.max(loB, Math.min(hiB, raw))];
      if (alpha(color) < 128) color = front[row + Math.max(lo, Math.min(hi, raw))];
      if (alpha(color) < 128) continue;
      // გვერდიდან ყურებისას (კადრში კუთხე > 15°) გვერდითი კედელი რიგის ტიპურ ფერს იღებს
      const side = Math.abs(nx) > 0.5 && sideF ? (isFront ? sideF : sideB) : color;
      P.x.push(cx + x - CX); P.z.push(cz + z); P.nx.push(nx); P.nz.push(nz); P.y.push(y);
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
  garments.forEach((g, gi) => {
    const pad = 1.4 + gi * 1.1;
    for (let y = 0; y < MH; y++) {
      runs(y, i => alpha(g.front[i]) >= 128 ? 1 : 0, (x0, x1) => {
        const a = (x1 - x0 + 1) / 2;
        let F = -1, K = -1;
        for (let dy = 0; dy <= 14 && F < 0; dy++) for (const yy of [y - dy, y + dy]) {
          for (const r of body[yy] || []) if (r.x1 >= x0 && r.x0 <= x1) {
            // თავის გასწვრივ (კაპიუშონი, მაღალი საყელო) ტანსაცმელი თავის უკან დგას, სახეს არ ფარავს
            F = Math.max(F, r.p === 1 ? 0.5 : r.cz + r.b); K = Math.max(K, r.b - r.cz);
          }
          if (!dy) break;
        }
        if (F < 0) F = K = Math.min(a * 0.6, 11);
        const b = (F + K) / 2 + pad, cz = (F - K) / 2;
        ring(y, x0, x1, { b, cz, n: 2.6 }, g.front, g.back, 2 + gi, 0.6 * gi, 0.6 * gi);
      });
    }
  });
  const N = P.x.length, f = k => Float32Array.from(P[k]);
  return { N, x: f('x'), z: f('z'), nx: f('nx'), nz: f('nz'), bias: f('bias'), y: Uint16Array.from(P.y),
    c: Uint32Array.from(P.c), c2: Uint32Array.from(P.c2), lid: Uint8Array.from(P.lid) };
}

// ერთი კადრი კუთხეზე deg (0 = წინიდან, 180 = ზურგიდან)
const zbuf = new Float32Array(MW * MH), lidb = new Uint8Array(MW * MH);
function render(m, deg, out) {
  const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
  const shadeK = Math.abs(s) * 0.5; // წინიდან და ზურგიდან ნახატის საკუთარი ჩრდილები საკმარისია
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
      const lit = Math.max(0, -0.45 * nx + 0.89 * nz);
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
        gs.push({ front: grid(a.cv, rect), back: grid(a.back || a.cv, rect) });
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
