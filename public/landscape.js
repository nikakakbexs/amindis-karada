// ამინდის პეიზაჟი კაცუნას უკან: პიქსელური ბუნება (მთები, გორები, ხეები, სახლი, ბილიკი, ტბორი, ბალახი, ყვავილები),
// რომელიც ცოცხლობს (ბალახი და ხეები ქანაობს, ჩიტები, პეპლები, ციცინათელები, კვამლი) და იცვლება
// ამინდის (მზე, ღრუბლები, წვიმა, ჭექა, თოვლი, ნისლი, ქარი), დღე-ღამის (განთიადი, დღე, დაისი, ღამე) და სეზონის მიხედვით.
// ყველაფერი კოდითაა დახატული, სურათები არ სჭირდება. ერთი პიქსელი = P ეკრანის პიქსელი, ~20 კადრი წამში,
// ეკრანს გარეთ ან დამალულ ჩანართში ჩერდება.

const P = 3;
const FPS = 20;

// ---------- ფერები ----------
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (c, a = 1) => a >= 1 ? `rgb(${c.map(v => Math.round(v)).join(',')})` : `rgba(${c.map(v => Math.round(v)).join(',')},${a.toFixed(3)})`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rng(seed) {
  return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const hash = (x, y, k = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
const tri = v => 1 - 2 * Math.abs((v - Math.floor(v)) - .5);

const SKY = { clear: ['#3f8fe0', '#bfe2fb'], partly: ['#5aa3e4', '#cfe8f8'], cloudy: ['#8395a8', '#cfd8e0'], fog: ['#aab4bc', '#e2e6e9'],
  drizzle: ['#6b7d90', '#b3bfca'], rain: ['#57687b', '#a0aebb'], storm: ['#2c3444', '#646f7d'], snow: ['#9fb2c4', '#e6edf3'] };
const OVERCAST = { clear: 0, partly: 0, cloudy: .3, fog: .35, drizzle: .4, rain: .45, storm: .62, snow: .22 };

const SEASONS = {
  spring: { grass: ['#86c95c', '#6aae48', '#a6dc78'], trees: [['#5aa845', '#8ccd5e', '#3a7d35']], blossom: true, flowers: 1,
    fcol: ['#ffffff', '#f7d54a', '#f49ac1', '#b48ae0', '#e8453c'], leaves: ['#f6c0d0', '#8fd06a'] },
  summer: { grass: ['#6db24b', '#539839', '#93cc62'], trees: [['#3f8f3a', '#6cb64c', '#2a6630']], flowers: .85,
    fcol: ['#e8453c', '#f7d54a', '#ffffff', '#5b8de8', '#f08a3c'], leaves: ['#6cb64c'] },
  autumn: { grass: ['#a3aa4e', '#848d3e', '#c2c26a'], trees: [['#e08a2c', '#f2b048', '#a95a22'], ['#e8c23a', '#f6dc6a', '#b08a26'],
    ['#c4532e', '#e07a46', '#8a3420'], ['#5f9a3e', '#86b855', '#3f7230']], flowers: .3,
    fcol: ['#b48ae0', '#f7d54a', '#ffffff'], leaves: ['#e08a2c', '#e8c23a', '#c4532e'] },
  winter: { grass: ['#87a05c', '#6b8546', '#a4b874'], trees: [['#9a7a4a', '#b8975e', '#6e5434']], sparse: true, flowers: 0,
    fcol: [], leaves: ['#b08a50', '#9a7a4a'] },
};
const PINE = ['#2f6b47', '#4a8a5c', '#1d4a33'];
const SNOW = ['#f5f8fc', '#dbe6f0', '#bccbdc'];

// ---------- პატარა ტილო, რომელზეც პიქსელებს ვხატავთ ----------
class Bmp {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  set(x, y, c, a = 1) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4, d = this.d;
    if (a >= 1 || d[i + 3] === 0) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = Math.round(255 * a); return; }
    d[i] += (c[0] - d[i]) * a; d[i + 1] += (c[1] - d[i + 1]) * a; d[i + 2] += (c[2] - d[i + 2]) * a; d[i + 3] = Math.max(d[i + 3], 255 * a);
  }
  has(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[(y * this.w + x) * 4 + 3] > 0; }
  canvas() {
    const c = document.createElement('canvas'); c.width = this.w; c.height = this.h;
    c.getContext('2d').putImageData(new ImageData(this.d, this.w, this.h), 0, 0); return c;
  }
}

// ---------- განწყობა: ცის ფერები და საერთო განათება ----------
function mood(o) {
  const ov = OVERCAST[o.kind] ?? .3;
  let [top, bot] = (SKY[o.kind] || SKY.cloudy).map(hex);
  if (o.phase === 'dawn' || o.phase === 'dusk') {
    const w = clamp(1 - ov * 1.2, .15, 1);
    const warm = o.phase === 'dusk' ? ['#4b4f9e', '#ff9560'] : ['#7d8fd0', '#ffbf8a'];
    top = mix(top, hex(warm[0]), w * .8); bot = mix(bot, hex(warm[1]), w * .85);
  }
  if (o.phase === 'night') {
    if (ov < .2) { top = hex('#081130'); bot = hex('#2a3c6c'); } else { top = hex('#121925'); bot = hex(o.kind === 'snow' ? '#4a5568' : '#343d4e'); }
  }
  let tint = null, tintA = 0;
  if (o.phase === 'night') { tint = hex('#0b1430'); tintA = .6; }
  else if (o.phase === 'dusk') { tint = hex('#ff8450'); tintA = .2; }
  else if (o.phase === 'dawn') { tint = hex('#ffae7a'); tintA = .15; }
  const fog = o.kind === 'fog' ? .35 : 0;
  return { top, bot, ov, tint, tintA, fog, haze: mix(top, bot, .78) };
}
function shader(m) {
  return (h, haze = 0) => {
    let c = typeof h === 'string' ? hex(h) : h.slice();
    if (m.ov) { const g = c[0] * .3 + c[1] * .59 + c[2] * .11; c = mix(c, [g * .93, g * .96, g], m.ov * .75); c = c.map(v => v * (1 - m.ov * .2)); }
    const hz = clamp(haze + m.fog * (haze > 0 ? 1.3 : .3), 0, .92);
    if (hz) c = mix(c, m.haze, hz);
    if (m.tint) c = mix(c, m.tint, m.tintA * (1 - hz * .5));
    return c;
  };
}

// ---------- სპრაიტები ----------
// ხის ვარჯი: რამდენიმე წრის გაერთიანება, განათება ზემოდან-მარცხნიდან, ფოთლების „გროვები“ და შავი კონტური ახლოს.
function crownSprite(r, cols, { outline = true, sparse = false, blossom = false, snow = false, seed = 1 } = {}) {
  const R = rng(seed), pad = 2, w = Math.ceil(r * 2.6) + pad * 2, h = Math.ceil(r * 2.2) + pad * 2;
  const cx = w / 2, cy = h / 2 + r * .1;
  const blobs = [[0, 0, r], [-r * .62, r * .22, r * .62], [r * .6, r * .18, r * .66], [-r * .2, -r * .42, r * .7], [r * .32, -r * .3, r * .55]]
    .map(([x, y, rr]) => [x + (R() - .5) * r * .2, y + (R() - .5) * r * .2, rr * (.9 + R() * .2)]);
  const inside = (x, y) => blobs.some(([bx, by, br]) => (x - cx - bx) ** 2 + (y - cy - by) ** 2 <= br * br);
  const b = new Bmp(w, h);
  const [mid, light, dark] = cols, ol = mix(dark, [20, 24, 30], .5);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x + .5, y + .5)) continue;
    if (sparse && hash(x >> 1, y >> 1, seed) > .5) continue;
    const edge = !inside(x + 1.5, y + .5) || !inside(x - .5, y + .5) || !inside(x + .5, y + 1.5) || !inside(x + .5, y - .5);
    if (edge && outline && !sparse) { b.set(x, y, ol); continue; }
    const clump = hash(x >> 1, y >> 1, seed + 3) - .5;
    const l = (-(x - cx) * .45 - (y - cy) * .85) / r + clump * .7;
    let c = l > .38 ? light : l < -.3 ? dark : mid;
    if (blossom && l > -.1 && hash(x, y, seed + 9) > .55) c = hash(x, y, seed + 2) > .4 ? hex('#f7bfd2') : hex('#fde9f0');
    b.set(x, y, c);
  }
  if (snow) for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    if (!b.has(x, y)) continue;
    if (!b.has(x, y - 1) || (y > 1 && !b.has(x, y - 2) && hash(x, y, 5) > .4)) b.set(x, y, SNOW[!b.has(x - 1, y) ? 0 : hash(x, y) > .5 ? 0 : 1]);
  }
  return { cv: b.canvas(), w, h };
}
// ნაძვი: იარუსებად, მარცხენა მხარე ნათელი
function pineSprite(hgt, { outline = true, snow = false, cols = PINE } = {}) {
  const w = Math.ceil(hgt * .7) | 1, h = hgt + 2, b = new Bmp(w, h), cx = (w - 1) / 2;
  const tiers = Math.max(2, Math.round(hgt / 5)), tl = hgt / tiers;
  const [mid, light, dark] = cols, ol = mix(dark, [15, 20, 25], .45);
  for (let y = 0; y < hgt; y++) {
    const k = (y % tl) / tl, d = y / hgt;
    const hw = Math.max(.5, (.35 + .65 * k) * (.25 + .75 * d) * w * .5);
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
      const edge = x === Math.round(cx - hw) || x === Math.round(cx + hw);
      const c = edge && outline ? ol : x < cx - hw * .3 ? light : x > cx + hw * .35 ? dark : mid;
      b.set(x, y, snow && k < .3 && !edge ? SNOW[x < cx ? 0 : 1] : c);
    }
  }
  b.set(cx, hgt, hex('#5a3b24')); b.set(cx, hgt + 1, hex('#5a3b24'));
  if (snow) b.set(cx, 0, SNOW[0]);
  return { cv: b.canvas(), w, h };
}
// ღრუბელი: ბრტყელი ძირით, სამი ტონი
function cloudSprite(cw, R, cols) {
  const ch = Math.ceil(cw * .42), b = new Bmp(cw, ch);
  const nb = 3 + Math.floor(cw / 14) + Math.floor(R() * 2);
  const bumps = Array.from({ length: nb }, (_, i) => {
    const x = cw * (.2 + .6 * i / (nb - 1)); const r = cw * (.14 + R() * .12) * (1 - Math.abs(i / (nb - 1) - .5) * .7);
    return [x, ch - cw * .1 - r * .55, r];
  });
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const inB = bumps.some(([bx, by, br]) => (x - bx) ** 2 + (y - by) ** 2 <= br * br);
    const rb = cw * .11, dx = Math.max(0, Math.abs(x - cw / 2) - (cw * .4 - rb));
    const base = dx * dx + (y - (ch - rb)) ** 2 <= rb * rb && y >= ch - rb * 1.6;
    if (!inB && !base) continue;
    const top = !bumps.some(([bx, by, br]) => (x - bx) ** 2 + (y - 2 - by) ** 2 <= br * br) && !base;
    b.set(x, y, y > ch - 3 ? cols[2] : top ? cols[0] : y > ch * .62 ? cols[2] : cols[1]);
  }
  return { cv: b.canvas(), w: cw, h: ch };
}

// ---------- სცენის აგება ----------
function build(W, H, o) {
  const m = mood(o), S = shader(m), R = rng(7);
  const season = SEASONS[o.season] || SEASONS.summer;
  const snowy = o.kind === 'snow';
  const frozen = o.temp != null && o.temp <= -1;
  const wet = ['drizzle', 'rain', 'storm'].includes(o.kind);
  const sc = {};

  // ცა: გრადიენტი პიქსელურ ზოლებად (დიზერინგით)
  const sky = new Bmp(W, H);
  for (let y = 0; y < H; y++) {
    const t = clamp(y / (H * .62), 0, 1), q = t * 9;
    for (let x = 0; x < W; x++) {
      const step = Math.floor(q) + ((q % 1) > BAYER[(y & 3) * 4 + (x & 3)] ? 1 : 0);
      sky.set(x, y, mix(m.top, m.bot, Math.min(1, step / 9)));
    }
  }
  sc.sky = sky.canvas();

  // შორეული მთები, ახლო ქედი, გორები, მდელო: ერთი უძრავი ფენა
  const bk = new Bmp(W, H);
  const p1 = R(), p2 = R(), p3 = R(), p4 = R(), p5 = R();
  const mtn = x => { const u = x / W; return H * .47 - H * .2 * (.55 * tri(u * 1.6 + p1) + .3 * tri(u * 3.7 + p2) + .15 * tri(u * 8.3 + p3)); };
  const ridge = x => { const u = x / W; return H * .53 - H * .07 * (.6 * tri(u * 2.4 + p4) + .4 * tri(u * 6.1 + p5)); };
  const hills = x => { const u = x / W; return H * .575 - H * .025 * Math.sin(u * 7 + p2 * 6) - H * .012 * Math.sin(u * 17 + p3 * 6); };
  const mid = x => { const u = x / W; return H * .625 - H * .03 * Math.sin(u * 3.2 + 1.3) - H * .008 * Math.sin(u * 11 + p1 * 6); };
  const meadow = x => { const u = x / W; return H * .685 - H * .012 * Math.sin(u * 5 + p4 * 6); };
  sc.meadow = meadow;

  const mtnS = x => { const u = x / W; return -(.55 * tri(u * 1.6 + p1) + .3 * tri(u * 3.7 + p2)); };
  const ridgeS = x => { const u = x / W; return -(.6 * tri(u * 2.4 + p4) + .4 * tri(u * 6.1 + p5)); };
  const rockL = S('#8e9bb4', .5), rockD = S('#6c7a96', .55), snowL = S(SNOW[0], .35), snowD = S('#c6d3e6', .4);
  for (let x = 0; x < W; x++) {
    const top = Math.round(mtn(x));
    const snowLine = H * .36 + (hash(x, 1) - .5) * 3;
    for (let y = top; y < H; y++) {
      const xs = x + (y - top) * .7, lit = mtnS(xs + 1) < mtnS(xs - 1);
      const isSnow = y < snowLine + (snowy ? H * .08 : 0) || (o.season === 'winter' && y < snowLine + H * .04);
      bk.set(x, y, isSnow ? (lit ? snowL : snowD) : (lit ? rockL : rockD));
    }
  }
  const rgL = S(snowy ? SNOW[1] : '#5f7f86', .38), rgD = S(snowy ? SNOW[2] : '#4b6971', .42);
  for (let x = 0; x < W; x++) {
    const top = Math.round(ridge(x));
    for (let y = top; y < H; y++) { const xs = x + (y - top) * .7; bk.set(x, y, ridgeS(xs + 1) < ridgeS(xs - 1) ? rgL : rgD); }
  }
  // გორები ნაძვების მწკრივით
  const hillC = S(snowy ? SNOW[1] : season.grass[1], .3), hillT = S(snowy ? '#3f5c58' : PINE[2], .3);
  for (let x = 0; x < W; x++) { const top = Math.round(hills(x)); for (let y = top; y < H; y++) bk.set(x, y, hillC); }
  for (let x = 1; x < W; x += 2 + Math.floor(R() * 3)) {
    const top = Math.round(hills(x)), th = 2 + Math.floor(R() * 4);
    for (let i = 0; i < th; i++) { bk.set(x, top - i, hillT); if (i < th - 1 && i > 0) { bk.set(x - 1, top - i + 1, hillT); bk.set(x + 1, top - i + 1, hillT); } }
  }
  // შუა გორა (აქ დგას სახლი)
  const midC = S(snowy ? SNOW[0] : season.grass[0], .14), midD = S(snowy ? SNOW[1] : season.grass[1], .14);
  for (let x = 0; x < W; x++) {
    const top = Math.round(mid(x));
    for (let y = top; y < H; y++) bk.set(x, y, hash(x >> 1, y, 4) > .82 ? midD : midC);
  }
  // მდელო
  const g = season.grass.map(c => S(c));
  const gSnow = SNOW.map(c => S(c));
  for (let x = 0; x < W; x++) {
    const top = Math.round(meadow(x));
    for (let y = top; y < H; y++) {
      const d = (y - top) / (H - top), r = hash(x >> (d > .5 ? 1 : 0), y >> (d > .5 ? 1 : 0), 9);
      if (snowy) bk.set(x, y, y === top ? gSnow[0] : r > .9 ? gSnow[1] : gSnow[0]);
      else bk.set(x, y, y === top ? g[2] : r > .86 - d * .08 ? g[1] : r < .06 ? g[2] : g[0]);
    }
  }
  // სახლი (წითელი კრამიტით) შუა გორაზე, ბილიკი მისკენ
  const hx = Math.round(W * .22), hy = Math.round(mid(hx)) + 1;
  sc.house = { x: hx, y: hy };
  // ბილიკი: კაცუნას ფეხებიდან სახლამდე
  const pathTop = hy + 1;
  const pathAt = y => { const s = clamp((y - pathTop) / (H - pathTop), 0, 1);
    return { cx: hx + 4 + (W * .5 - hx - 4) * Math.pow(s, .8) - Math.sin(s * Math.PI) * W * .06, hw: .6 + Math.pow(s, 1.5) * W * .17 }; };
  sc.pathAt = pathAt; sc.pathTop = pathTop;
  const dirt = S(snowy ? '#e4ebf2' : '#c9a46a'), dirtD = S(snowy ? '#cdd8e4' : '#a8824e'), dirtL = S(snowy ? '#f7fafc' : '#dcbd86');
  for (let y = pathTop; y < H; y++) {
    const { cx, hw } = pathAt(y);
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
      const edge = x <= Math.round(cx - hw) || x >= Math.round(cx + hw);
      bk.set(x, y, edge ? dirtD : hash(x, y, 2) > .9 ? dirtD : hash(x, y, 3) > .92 ? dirtL : dirt);
    }
  }
  // წვიმისას გუბეები ბილიკზე
  sc.puddles = [];
  if (wet) for (const s of [.55, .8]) {
    const y = Math.round(pathTop + (H - pathTop) * s), { cx, hw } = pathAt(y), pw = Math.max(2, Math.round(hw * .5));
    const px = Math.round(cx + (s > .7 ? -hw * .2 : hw * .15));
    for (let x = -pw; x <= pw; x++) for (let yy = -1; yy <= 1; yy++) if ((x / pw) ** 2 + yy * yy <= 1.1) bk.set(px + x, y + yy, S(mix(m.top, m.bot, .5)));
    sc.puddles.push({ x: px, y, w: pw });
  }
  // ტბორი მარცხნივ
  const pd = { x: Math.round(W * .13), y: Math.round(H * .865), rx: Math.max(7, Math.round(W * .11)) };
  pd.ry = Math.max(2.5, pd.rx * .3); sc.pond = pd; sc.frozen = frozen || snowy && o.temp != null && o.temp <= 0;
  const water = sc.frozen ? [S('#cfe3ef'), S('#b5cfe0'), S('#eaf4fa')] : [S(mix(m.top, m.bot, .35)), S(mix(m.top, [20, 40, 70], .35)), S(mix(m.bot, [255, 255, 255], .3))];
  for (let y = -Math.ceil(pd.ry) - 1; y <= Math.ceil(pd.ry) + 1; y++) for (let x = -pd.rx - 1; x <= pd.rx + 1; x++) {
    const e = (x / pd.rx) ** 2 + (y / pd.ry) ** 2;
    if (e <= 1) bk.set(pd.x + x, pd.y + y, y > pd.ry * .4 ? water[1] : (hash(x, y, 11) > .93 || (sc.frozen && hash(x >> 2, y, 3) > .8)) ? water[2] : water[0]);
    else if (e <= 1.35 && y >= 0) bk.set(pd.x + x, pd.y + y, snowy ? gSnow[1] : g[1]);
  }
  // ბუჩქები
  sc.bushes = [];
  for (const [bx, by, br] of [[.33, .74, .045], [.93, .8, .06], [.04, .96, .07], [.62, .72, .03]]) {
    const bc = snowy ? ['#e2eaf2', '#ffffff', '#a9bccb'] : o.season === 'winter' ? ['#4f7a46', '#6b9a5a', '#355a32'] : season.trees[0];
    const r = Math.max(2, Math.round(W * br)), spr = crownSprite(r, bc.map(c => S(c)), { seed: Math.round(bx * 100), outline: by > .78 });
    const x = Math.round(W * bx - spr.w / 2), y = Math.round(H * by - spr.h * .8);
    sc.bushes.push({ spr, x, y, berries: o.season === 'winter' && !snowy });
  }
  // შორეული ყვავილები მდელოზე (წერტილებად)
  if (!snowy && season.flowers) for (let i = 0; i < W * 1.1 * season.flowers; i++) {
    const x = Math.floor(R() * W), top = meadow(x), y = Math.floor(top + 1 + R() * (H * .1));
    const { cx, hw } = pathAt(y); if (Math.abs(x - cx) <= hw + 1 && y >= pathTop) continue;
    bk.set(x, y, S(season.fcol[Math.floor(R() * season.fcol.length)]));
  }
  sc.back = bk.canvas();

  // ხეები: დიდი მარჯვნივ, პატარა მარცხნივ, რამდენიმე შუა გორაზე. ყველა ქანაობს ქარზე.
  const treeCols = i => season.trees[i % season.trees.length].map(c => S(c));
  const pineCols = PINE.map(c => S(c));
  sc.trees = [];
  const addTree = (x, baseY, size, type, i, depth) => {
    const near = depth > .5;
    // ზამთარში ფოთლოვანი ხეები შიშველია, ამიტომ სცენაში მარადმწვანე ნაძვები დგას
    if (season.sparse && type === 'round') { type = 'pine'; size = Math.round(size * (depth > .9 ? .85 : 1)); }
    if (type === 'pine') {
      const spr = pineSprite(Math.round(size * 2.6), { outline: near, snow: snowy, cols: depth < .3 ? PINE.map(c => S(c, .15)) : pineCols });
      sc.trees.push({ spr, x: Math.round(x - spr.w / 2), y: Math.round(baseY - spr.h + 1), crownH: spr.h - 2, amp: .5 + size * .05, ph: R() * 6 });
    } else {
      // თოვლში ზამთრის ხე თოვლით დაფარული ვარჯია (შიშველი ტოტების ნაცვლად)
      const snowCrown = snowy && season.sparse;
      const cols = snowCrown ? ['#e6edf4', '#ffffff', '#b4c4d6'].map(c => S(c, depth < .3 ? .15 : 0))
        : depth < .3 ? season.trees[i % season.trees.length].map(c => S(c, .15)) : treeCols(i);
      const spr = crownSprite(size, cols, { outline: near, sparse: season.sparse && !snowCrown, blossom: season.blossom && i % 2 === 0,
        snow: snowy && !snowCrown, seed: i * 13 + 5 });
      const trunkH = Math.round(size * 1.1 + 2), tw = Math.max(1, Math.round(size / 5));
      sc.trees.push({ spr, x: Math.round(x - spr.w / 2), y: Math.round(baseY - trunkH - spr.h * .75), crownH: spr.h,
        trunk: { x: Math.round(x - tw / 2), y: Math.round(baseY - trunkH - size * .3), w: tw, h: Math.round(trunkH + size * .3),
          branches: (season.sparse && !snowCrown) || size > 6, size }, amp: .4 + size * .07, ph: R() * 6 });
    }
  };
  // შუა გორის ხეები (შორს)
  const midXs = [.42, .55, .68, .78, .9, .98].map(u => u + (R() - .5) * .05);
  midXs.forEach((u, i) => { const x = u * W; addTree(x, mid(x) + 1, 2 + Math.round(R() * 2), i % 3 === 1 ? 'pine' : 'round', i, .2); });
  addTree(W * .035, H * .745, Math.max(5, Math.round(W * .06)), 'round', 2, .7);
  addTree(W * .98, H * .79, Math.max(9, Math.round(W * .12)), 'round', 0, 1);
  addTree(W * .86, H * .71, Math.max(4, Math.round(W * .04)), 'pine', 1, .6);

  // ბალახის ღეროები და ყვავილები (წინა პლანი)
  sc.blades = [];
  const bladeCount = Math.round(W * (snowy ? .35 : 1.6));
  for (let i = 0; i < bladeCount; i++) {
    const x = Math.floor(R() * W), top = meadow(x), d = Math.sqrt(R()), y = Math.round(top + 2 + d * (H - top - 2));
    if (y >= pathTop) { const { cx, hw } = pathAt(y); if (Math.abs(x - cx) < hw - 1) continue; }
    if ((x - pd.x) ** 2 / (pd.rx + 1) ** 2 + (y - pd.y) ** 2 / (pd.ry + 1) ** 2 < 1) continue;
    const h = Math.round(1 + d * 4.5 + R() * 1.5);
    sc.blades.push({ x, y, h, c: g[R() > .5 ? 1 : 2], ph: R() * 6 });
  }
  sc.flowers = [];
  const fc = snowy ? 0 : Math.round(W * .35 * season.flowers);
  for (let i = 0; i < fc; i++) {
    const x = Math.floor(R() * W), top = meadow(x), d = Math.sqrt(R()), y = Math.round(top + 3 + d * (H - top - 4));
    if (y >= pathTop) { const { cx, hw } = pathAt(y); if (Math.abs(x - cx) < hw + 1) continue; }
    if ((x - pd.x) ** 2 / (pd.rx + 2) ** 2 + (y - pd.y) ** 2 / (pd.ry + 2) ** 2 < 1) continue;
    const col = season.fcol[Math.floor(R() * season.fcol.length)];
    sc.flowers.push({ x, y, h: Math.round(2 + d * 4), big: d > .72, c: S(col), cc: S(col === '#ffffff' ? '#f7d54a' : '#fff3b0'), ph: R() * 6 });
  }
  // ლერწამი ტბორთან
  sc.reeds = sc.frozen && snowy ? [] : Array.from({ length: 5 }, (_, i) => ({ x: pd.x - pd.rx + 1 + i, y: pd.y - 1 + (i % 2), h: 4 + (i * 7) % 4, ph: i }));

  // ღრუბლები
  const cc = o.phase === 'night'
    ? (o.kind === 'storm' || wet ? ['#3c4556', '#2f3747', '#252c3a'] : ['#59647e', '#465069', '#3a4259'])
    : o.kind === 'storm' ? ['#7d8796', '#646e7d', '#4c5564']
      : wet ? ['#c9d1da', '#aeb9c5', '#8f9cab']
        : o.kind === 'cloudy' || o.kind === 'fog' || snowy ? ['#f4f6f8', '#dde3ea', '#bcc6d1'] : ['#ffffff', '#eef4fa', '#cfdcea'];
  const cloudCols = cc.map(c => { let x = hex(c); if (o.phase === 'dusk' || o.phase === 'dawn') x = mix(x, hex('#ffb08a'), .35 * (1 - m.ov)); return x; });
  const nClouds = { clear: 1, partly: 3, cloudy: 6, fog: 3, drizzle: 6, rain: 8, storm: 9, snow: 6 }[o.kind] ?? 4;
  sc.clouds = Array.from({ length: nClouds }, (_, i) => {
    const deck = m.ov > .25 && i < nClouds / 2;
    const spr = cloudSprite(Math.round(W * (deck ? .45 + R() * .3 : .18 + R() * .2)), R, cloudCols);
    return { spr, x: R() * (W + spr.w) - spr.w, y: Math.round(deck ? -spr.h * .35 + R() * H * .06 : H * (.05 + R() * .22)), v: .4 + R() * .8 };
  });
  // ვარსკვლავები
  sc.stars = o.phase === 'night' && m.ov < .35 ? Array.from({ length: Math.round(W * .35) }, () => ({ x: Math.floor(R() * W), y: Math.floor(R() * H * .42), ph: R() * 6, big: R() > .88 })) : [];
  // ნისლის ზოლი
  if (o.kind === 'fog') {
    const fb = new Bmp(W * 2, Math.round(H * .16));
    for (let i = 0; i < 26; i++) {
      const bx = R() * W * 2, by = fb.h * (.3 + R() * .4), br = H * (.03 + R() * .05);
      for (let y = 0; y < fb.h; y++) for (let x = Math.floor(bx - br * 2); x < bx + br * 2; x++) {
        const e = ((x - bx) / (br * 2)) ** 2 + ((y - by) / br) ** 2;
        if (e < 1 && (1 - e) * .5 > BAYER[(y & 3) * 4 + (((x % (W * 2)) + W * 2) & 3)] * .5) fb.set(((x % (W * 2)) + W * 2) % (W * 2), y, hex('#eef1f3'), .5);
      }
    }
    sc.fog = fb.canvas();
  }
  // სახლი
  sc.houseSpr = houseSprite(S, snowy);
  sc.S = S; sc.m = m; sc.season = season; sc.snowy = snowy; sc.wet = wet;
  return sc;
}

function houseSprite(S, snowy) {
  const b = new Bmp(13, 12);
  const wall = S('#efe2c6'), wallD = S('#cdbb98'), roof = S(snowy ? SNOW[0] : '#c0502f'), roofD = S(snowy ? SNOW[2] : '#8e3420'),
    ol = S('#3b2a22'), door = S('#6a4328'), chim = S('#8a6a5a');
  for (let y = 0; y < 5; y++) for (let x = 6 - y - 1; x <= 6 + y + 1; x++) b.set(x, y + 1, x === 6 - y - 1 || x === 6 + y + 1 ? ol : y === 4 ? roofD : (x + y) % 3 === 0 && !snowy ? roofD : roof);
  for (let y = 6; y < 12; y++) for (let x = 1; x <= 11; x++) b.set(x, y, x === 1 || x === 11 || y === 11 ? ol : x > 8 ? wallD : wall);
  for (let y = 8; y < 11; y++) b.set(3, y, door), b.set(4, y, door);
  b.set(9, 1, chim); b.set(9, 2, chim); b.set(9, 0, ol); b.set(10, 0, ol); b.set(10, 1, chim); b.set(10, 2, chim);
  return { cv: b.canvas(), w: 13, h: 12, win: { x: 7, y: 8 }, chimney: { x: 10, y: -1 } };
}

// ---------- ანიმაცია ----------
export function mountLandscape(stage, opts) {
  const cv = document.createElement('canvas');
  cv.className = 'landscape'; cv.setAttribute('aria-hidden', 'true');
  stage.prepend(cv);
  const ctx = cv.getContext('2d');
  const o = { kind: 'partly', phase: 'day', season: 'summer', wind: 10, temp: 15, ...opts };
  const wf = clamp((o.wind ?? 0) / 40, 0, 1.3);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, sc = null, parts = null, visible = true, last = 0, t0 = performance.now();

  function setup() {
    const r = stage.getBoundingClientRect();
    const w = Math.max(40, Math.round(r.width / P)), h = Math.max(60, Math.round(r.height / P));
    if (w === W && h === H) return;
    W = cv.width = w; H = cv.height = h;
    sc = build(W, H, o);
    const R = rng(99);
    const day = o.phase !== 'night';
    parts = {
      drops: [], flakes: [], splashes: [], ripples: [], smoke: [], leaves: [],
      birds: day && ['clear', 'partly', 'cloudy'].includes(o.kind) && wf < 1
        ? Array.from({ length: 4 }, (_, i) => ({ x: R() * W, y: H * (.1 + R() * .16), v: 4 + R() * 3, ph: R() * 6, dx: i * 5, dy: (i % 2) * 2 })) : [],
      flies: day && ['clear', 'partly'].includes(o.kind) && (o.temp ?? 0) >= 13 && wf < .7 && sc.season.flowers
        ? Array.from({ length: 3 }, (_, i) => ({ x: R() * W, y: H * (.72 + R() * .2), ph: R() * 6, c: hex(['#ffffff', '#f7d54a', '#f08a3c'][i]) })) : [],
      fireflies: !day && !sc.wet && !sc.snowy && (o.temp ?? 0) >= 12
        ? Array.from({ length: 10 }, () => ({ x: R() * W, y: H * (.66 + R() * .3), ph: R() * 6 })) : [],
      bolt: null, nextBolt: 2 + R() * 4, flash: 0, shoot: null, nextShoot: 4 + R() * 6, nextSmoke: 0, R,
    };
    const area = W * H / 20000;
    const nDrops = { drizzle: 45, rain: 120, storm: 170 }[o.kind] || 0;
    for (let i = 0; i < nDrops * area; i++) parts.drops.push(newDrop(R, true));
    if (sc.snowy) for (let i = 0; i < 110 * area; i++) parts.flakes.push({ x: R() * W, y: R() * H, v: 4 + R() * 6, ph: R() * 6, big: R() > .75 });
    const nLeaves = wf >= .5 ? 12 : o.season === 'autumn' ? 4 : 0;
    for (let i = 0; i < nLeaves; i++) parts.leaves.push(newLeaf(R, true));
  }
  function newDrop(R, anywhere) {
    const x = R() * (W + 30) - 15;
    return { x, y: anywhere ? R() * H : -R() * 20, v: (o.kind === 'drizzle' ? 70 : 120) + R() * 40, len: o.kind === 'drizzle' ? 2 : 3 + Math.round(R() * 2),
      stop: sc.meadow(clamp(x, 0, W - 1)) + R() * (H - sc.meadow(clamp(x, 0, W - 1))) };
  }
  function newLeaf(R, anywhere) {
    const fromTree = wf < .5;
    return { x: fromTree ? W * (.85 + R() * .15) : anywhere ? R() * W : -5 - R() * 30, y: fromTree ? H * (.42 + R() * .15) : H * (.3 + R() * .5),
      v: fromTree ? 2 + R() * 3 : 18 + wf * 25 + R() * 10, ph: R() * 6, c: hex(sc.season.leaves[Math.floor(R() * sc.season.leaves.length)]), fromTree };
  }

  function draw(time, dt) {
    const { S } = sc, R = parts.R;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(sc.sky, 0, 0);
    // ვარსკვლავები და მოწყვეტილი ვარსკვლავი
    for (const s of sc.stars) {
      const a = .45 + .55 * Math.sin(time * 1.7 + s.ph) ** 2;
      ctx.fillStyle = css([255, 250, 230], a); ctx.fillRect(s.x, s.y, 1, 1);
      if (s.big && a > .8) { ctx.fillStyle = css([255, 250, 230], a * .45); ctx.fillRect(s.x - 1, s.y, 3, 1); ctx.fillRect(s.x, s.y - 1, 1, 3); }
    }
    if (sc.stars.length) {
      parts.nextShoot -= dt;
      if (parts.nextShoot <= 0 && !parts.shoot) parts.shoot = { x: W * (.2 + R() * .5), y: H * (.04 + R() * .12), t: 0 };
      if (parts.shoot) {
        const s = parts.shoot; s.t += dt;
        for (let i = 0; i < 6; i++) { ctx.fillStyle = css([255, 255, 240], (1 - i / 6) * (1 - s.t / .7)); ctx.fillRect(Math.round(s.x + s.t * 60 - i), Math.round(s.y + s.t * 22 - i * .37), 1, 1); }
        if (s.t > .7) { parts.shoot = null; parts.nextShoot = 6 + R() * 10; }
      }
    }
    // მზე ან მთვარე
    drawSunMoon(time);
    // ღრუბლები
    for (const c of sc.clouds) {
      c.x += c.v * (1 + wf * 5) * dt;
      if (c.x > W + 2) { c.x = -c.spr.w - 2; }
      ctx.drawImage(c.spr.cv, Math.round(c.x), c.y);
    }
    // ელვა
    if (o.kind === 'storm') {
      parts.nextBolt -= dt;
      if (parts.nextBolt <= 0) { parts.bolt = boltPath(R); parts.flash = .35; parts.nextBolt = 4 + R() * 6; }
      if (parts.bolt) {
        ctx.fillStyle = css([255, 255, 235], Math.min(1, parts.flash * 4));
        for (const [x, y] of parts.bolt) ctx.fillRect(x, y, 1, 1);
      }
    }
    // ჩიტები
    for (const b of parts.birds) {
      b.x += b.v * dt; if (b.x > W + 20) { b.x = -25; b.y = H * (.08 + R() * .18); }
      for (let k = 0; k < 3; k++) {
        const x = Math.round(b.x - k * 4 - b.dx * .3), y = Math.round(b.y + k * 2 + b.dy), up = Math.sin(time * 9 + b.ph + k) > 0;
        ctx.fillStyle = css(o.phase === 'day' ? [45, 52, 66] : [40, 30, 40]);
        ctx.fillRect(x, y, 1, 1); ctx.fillRect(x - 1, y + (up ? -1 : 0), 1, 1); ctx.fillRect(x + 1, y + (up ? -1 : 0), 1, 1);
        ctx.fillRect(x - 2, y + (up ? -2 : 1), 1, 1); ctx.fillRect(x + 2, y + (up ? -2 : 1), 1, 1);
      }
    }
    ctx.drawImage(sc.back, 0, 0);
    // სახლი, ფანჯრის შუქი, კვამლი
    const hs = sc.houseSpr, hx = sc.house.x - 6, hy = sc.house.y - hs.h + 1;
    ctx.drawImage(hs.cv, hx, hy);
    const lit = o.phase !== 'day' || o.kind === 'storm' || o.kind === 'rain';
    ctx.fillStyle = lit ? '#ffd56b' : css(S('#7fa6c4')); ctx.fillRect(hx + hs.win.x, hy + hs.win.y, 2, 2);
    if (lit) { ctx.fillStyle = 'rgba(255,214,107,.22)'; ctx.fillRect(hx + hs.win.x - 1, hy + hs.win.y - 1, 4, 4); }
    if ((o.temp ?? 20) < 16 || o.phase === 'night') {
      parts.nextSmoke -= dt;
      if (parts.nextSmoke <= 0) { parts.smoke.push({ x: hx + hs.chimney.x, y: hy + hs.chimney.y, t: 0 }); parts.nextSmoke = .55; }
      for (const s of parts.smoke) {
        s.t += dt; s.y -= 3.2 * dt; s.x += (1 + wf * 6) * dt + Math.sin(s.t * 2) * .05;
        const a = .55 * (1 - s.t / 4), sz = s.t > 1.5 ? 2 : 1;
        ctx.fillStyle = css(o.phase === 'night' ? [150, 160, 180] : [235, 238, 242], Math.max(0, a));
        ctx.fillRect(Math.round(s.x), Math.round(s.y), sz, sz);
      }
      parts.smoke = parts.smoke.filter(s => s.t < 4);
    }
    // ბუჩქები
    for (const b of sc.bushes) {
      ctx.drawImage(b.spr.cv, b.x, b.y);
      if (b.berries) { ctx.fillStyle = css(S('#d23a3a')); for (let i = 0; i < 4; i++) ctx.fillRect(b.x + 2 + (i * 5) % (b.spr.w - 3), b.y + 2 + (i * 3) % (b.spr.h - 3), 1, 1); }
    }
    // ტბორი: ბზინვა და წვიმის წრეები
    const pd = sc.pond;
    if (!sc.frozen) {
      for (let i = 0; i < 3; i++) {
        const sx = pd.x + Math.round(Math.sin(time * .6 + i * 2.1) * pd.rx * .6), sy = pd.y - 1 + (i % 2);
        ctx.fillStyle = o.phase === 'night' ? 'rgba(240,235,200,.5)' : 'rgba(255,255,255,.55)'; ctx.fillRect(sx, sy, 2 + (i & 1), 1);
      }
    }
    // ხეები (ქანაობა: ვარჯის ზედა რიგები უფრო მეტად იხრება)
    for (const tr of sc.trees) drawTree(tr, time);
    // ლერწამი
    for (const r of sc.reeds) {
      const bend = Math.sin(time * 1.5 + r.ph) * (.5 + wf) + wf * 1.5;
      ctx.fillStyle = css(S('#5f7d3a'));
      for (let i = 0; i < r.h; i++) ctx.fillRect(Math.round(r.x + bend * (i / r.h) ** 2), r.y - i, 1, 1);
      ctx.fillStyle = css(S('#6b4226')); ctx.fillRect(Math.round(r.x + bend), r.y - r.h - 1, 1, 2);
    }
    // ბალახი და ყვავილები
    const sp = 1.6 + wf * 2.5, amp = .5 + wf * 1.2, lean = wf * 1.6;
    for (const b of sc.blades) {
      const bend = Math.sin(time * sp + b.ph + b.x * .15) * amp + lean;
      ctx.fillStyle = css(b.c);
      for (let i = 1; i < b.h; i++) ctx.fillRect(Math.round(b.x + bend * (i / b.h) ** 2), b.y - i, 1, 1);
    }
    for (const f of sc.flowers) {
      const bend = Math.sin(time * sp + f.ph + f.x * .15) * amp + lean;
      ctx.fillStyle = css(S('#4c8c37'));
      for (let i = 1; i < f.h; i++) ctx.fillRect(Math.round(f.x + bend * (i / f.h) ** 2), f.y - i, 1, 1);
      const fx = Math.round(f.x + bend), fy = f.y - f.h;
      ctx.fillStyle = css(f.c);
      if (f.big) { ctx.fillRect(fx - 1, fy, 3, 1); ctx.fillRect(fx, fy - 1, 1, 3); ctx.fillStyle = css(f.cc); ctx.fillRect(fx, fy, 1, 1); }
      else ctx.fillRect(fx, fy, 1, 1);
    }
    // პეპლები
    for (const f of parts.flies) {
      f.ph += dt;
      const x = Math.round(f.x + Math.sin(f.ph * .7) * W * .12), y = Math.round(f.y + Math.sin(f.ph * 1.9) * 4), open = Math.sin(time * 18 + f.ph) > 0;
      ctx.fillStyle = css(f.c); ctx.fillRect(x - (open ? 1 : 0), y, open ? 3 : 1, open ? 2 : 2);
      ctx.fillStyle = 'rgba(40,30,30,.8)'; ctx.fillRect(x, y, 1, 1);
    }
    // ციცინათელები
    for (const f of parts.fireflies) {
      const a = Math.max(0, Math.sin(time * 1.3 + f.ph * 3)), x = Math.round(f.x + Math.sin(time * .4 + f.ph) * 6), y = Math.round(f.y + Math.cos(time * .5 + f.ph) * 3);
      ctx.fillStyle = `rgba(220,255,120,${a * .25})`; ctx.fillRect(x - 1, y - 1, 3, 3);
      ctx.fillStyle = `rgba(235,255,150,${a})`; ctx.fillRect(x, y, 1, 1);
    }
    // ფოთლები (ქარში ან შემოდგომაზე ხიდან ცვივა)
    for (const l of parts.leaves) {
      l.ph += dt * (l.fromTree ? 2 : 6);
      if (l.fromTree) { l.y += l.v * dt; l.x += Math.sin(l.ph) * .4 - .15; if (l.y > H * .95) Object.assign(l, newLeaf(R, false)); }
      else { l.x += l.v * dt; l.y += Math.sin(l.ph) * .6; if (l.x > W + 5) Object.assign(l, newLeaf(R, false)); }
      ctx.fillStyle = css(S(l.c)); ctx.fillRect(Math.round(l.x), Math.round(l.y), Math.sin(l.ph) > 0 ? 2 : 1, 1);
    }
    // წვიმა
    if (parts.drops.length) {
      const slant = wf * .6;
      ctx.fillStyle = o.phase === 'night' ? 'rgba(170,190,220,.55)' : 'rgba(225,238,250,.7)';
      for (const d of parts.drops) {
        d.y += d.v * dt; d.x += d.v * dt * slant;
        for (let i = 0; i < d.len; i++) ctx.fillRect(Math.round(d.x - i * slant), Math.round(d.y - i), 1, 1);
        if (d.y >= d.stop) {
          if (parts.splashes.length < 60) parts.splashes.push({ x: Math.round(d.x), y: Math.round(d.stop), t: 0 });
          Object.assign(d, newDrop(R, false));
        }
      }
      ctx.fillStyle = 'rgba(230,240,250,.7)';
      for (const s of parts.splashes) { s.t += dt; ctx.fillRect(s.x - 1, s.y - (s.t < .08 ? 1 : 0), 1, 1); ctx.fillRect(s.x + 1, s.y - (s.t < .08 ? 1 : 0), 1, 1); }
      parts.splashes = parts.splashes.filter(s => s.t < .16);
      // წრეები ტბორზე და გუბეებში
      if (!sc.frozen && R() < dt * 6) parts.ripples.push({ x: pd.x + (R() - .5) * pd.rx * 1.4, y: pd.y + (R() - .5) * pd.ry, t: 0 });
      for (const p of sc.puddles) if (R() < dt * 3) parts.ripples.push({ x: p.x + (R() - .5) * p.w, y: p.y, t: 0 });
      ctx.fillStyle = 'rgba(235,245,255,.6)';
      for (const r of parts.ripples) {
        r.t += dt; const rr = 1 + r.t * 5;
        ctx.fillRect(Math.round(r.x - rr), Math.round(r.y), 1, 1); ctx.fillRect(Math.round(r.x + rr), Math.round(r.y), 1, 1);
        if (rr > 2) { ctx.fillRect(Math.round(r.x), Math.round(r.y - rr * .35), 1, 1); ctx.fillRect(Math.round(r.x), Math.round(r.y + rr * .35), 1, 1); }
      }
      parts.ripples = parts.ripples.filter(r => r.t < .45);
    }
    // თოვლი
    for (const f of parts.flakes) {
      f.y += f.v * (f.big ? 1.3 : 1) * dt; f.x += (Math.sin(time * 1.2 + f.ph) * 3 + wf * 14) * dt;
      if (f.y > H) { f.y = -2; f.x = R() * W; } if (f.x > W) f.x -= W;
      ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fillRect(Math.round(f.x), Math.round(f.y), f.big ? 2 : 1, f.big ? 2 : 1);
    }
    // ნისლი
    if (sc.fog) {
      const off = (time * (1.5 + wf * 4)) % (W * 2);
      ctx.drawImage(sc.fog, Math.round(off - W * 2), Math.round(H * .5)); ctx.drawImage(sc.fog, Math.round(off), Math.round(H * .5));
      const off2 = (W * 2 - (time * 1.1) % (W * 2));
      ctx.globalAlpha = .7; ctx.drawImage(sc.fog, Math.round(off2 - W * 2), Math.round(H * .66)); ctx.drawImage(sc.fog, Math.round(off2), Math.round(H * .66)); ctx.globalAlpha = 1;
    }
    // ელვის ციმციმი
    if (parts.flash > 0) {
      parts.flash -= dt;
      const a = parts.flash > .25 || (parts.flash > .08 && parts.flash < .16) ? .45 : 0;
      if (a) { ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(0, 0, W, H); }
      if (parts.flash <= 0) parts.bolt = null;
    }
  }

  function drawSunMoon(time) {
    const ov = sc.m.ov;
    if (o.phase === 'night') {
      if (ov > .35) return;
      const x = Math.round(W * .8), y = Math.round(H * .13), r = Math.max(4, Math.round(W * .035));
      for (const [k, a] of [[3.2, .05], [2.2, .08], [1.5, .12]]) disc(x, y, r * k, [230, 235, 255], a);
      disc(x, y, r, [246, 240, 210], 1);
      ctx.fillStyle = 'rgba(200,190,160,.8)'; ctx.fillRect(x - 1, y - 1, 2, 1); ctx.fillRect(x + 1, y + 2, 1, 1); ctx.fillRect(x - 2, y + 1, 1, 1);
      return;
    }
    if (!['clear', 'partly'].includes(o.kind)) return;
    const low = o.phase === 'dawn' || o.phase === 'dusk';
    const x = Math.round(W * (o.phase === 'dawn' ? .2 : .8)), y = Math.round(H * (low ? .4 : .13));
    const r = Math.max(5, Math.round(W * (low ? .06 : .045)));
    const col = low ? [255, 170, 90] : [255, 222, 110], core = low ? [255, 214, 140] : [255, 246, 200];
    const pulse = 1 + Math.sin(time * 1.4) * .06;
    for (const [k, a] of [[3.4, .06], [2.4, .1], [1.6, .18]]) disc(x, y, r * k * pulse, col, a * (1 - ov * 2));
    disc(x, y, r, col, 1); disc(x - r * .2, y - r * .2, r * .62, core, 1);
  }
  function disc(cx, cy, r, c, a) {
    ctx.fillStyle = css(c, a);
    for (let y = Math.floor(-r); y <= r; y++) { const hw = Math.floor(Math.sqrt(Math.max(0, r * r - y * y))); ctx.fillRect(cx - hw, cy + y, hw * 2 + 1, 1); }
  }
  function boltPath(R) {
    const pts = []; let x = Math.round(W * (.15 + R() * .7)), y = Math.round(H * .12);
    while (y < H * .45) { pts.push([x, y]); y += 1; if (R() < .45) x += R() < .5 ? -1 : 1; if (R() < .06) { let bx = x, by = y; for (let i = 0; i < 5; i++) { bx += 1; by += 1; pts.push([bx, by]); } } }
    return pts;
  }
  function drawTree(tr, time) {
    const { S } = sc;
    if (tr.trunk) {
      const k = tr.trunk;
      ctx.fillStyle = css(S('#6b4a30')); ctx.fillRect(k.x, k.y, k.w, k.h);
      ctx.fillStyle = css(S('#4a321f')); if (k.w > 1) ctx.fillRect(k.x + k.w - 1, k.y, 1, k.h);
      if (k.branches) {
        ctx.fillStyle = css(S('#5a3d26'));
        const sway = Math.round(Math.sin(time * (1 + wf) + tr.ph) * tr.amp * .4);
        for (let i = 0; i < k.size * .9; i++) {
          ctx.fillRect(k.x - Math.round(i * .8) + Math.round(sway * i / k.size), k.y + Math.round(k.size * .2) - i, 1, 1);
          ctx.fillRect(k.x + k.w + Math.round(i * .7) + Math.round(sway * i / k.size), k.y + Math.round(k.size * .1) - i, 1, 1);
          if (i < k.size * .6) ctx.fillRect(k.x + Math.round(k.w / 2) + Math.round(sway * i / k.size), k.y - i, 1, 1);
        }
      }
    }
    const a = tr.amp * (1 + wf * 1.8), sp = 1.1 + wf * 1.5, lean = wf * tr.amp * 1.2;
    const { cv, w, h } = tr.spr;
    for (let y = 0; y < h; y++) {
      const f = 1 - y / tr.crownH;
      const off = Math.round((Math.sin(time * sp + tr.ph) * a + lean) * Math.max(0, f));
      ctx.drawImage(cv, 0, y, w, 1, tr.x + off, tr.y + y, w, 1);
    }
  }

  function loop(ts) {
    if (!cv.isConnected) { ro.disconnect(); io.disconnect(); return; }
    if (!still) requestAnimationFrame(loop);
    if (!visible || document.hidden) return;
    if (ts - last < 1000 / FPS - 2) return;
    const dt = last ? Math.min(.1, (ts - last) / 1000) : 1 / FPS; last = ts;
    draw((ts - t0) / 1000, dt);
  }
  const ro = new ResizeObserver(() => { setup(); if (still) draw(0, 0); });
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; });
  setup(); ro.observe(stage); io.observe(stage);
  draw(0, 0);
  requestAnimationFrame(loop);
  return cv;
}

// დღე-ღამე მზის ამოსვლა/ჩასვლის მიხედვით: dawn | day | dusk | night
export function dayPhase(f) {
  const now = f?.current?.time || f?.hours?.[0]?.time;
  const mins = s => s ? +s.slice(11, 13) * 60 + +s.slice(14, 16) : NaN;
  const n = mins(now);
  if (!Number.isFinite(n)) return 'day';
  let rise = mins(f.sun?.rise), set = mins(f.sun?.set);
  if (!Number.isFinite(rise)) rise = 6 * 60 + 30;
  if (!Number.isFinite(set)) set = 19 * 60;
  if (n < rise - 35 || n > set + 40) return 'night';
  if (n < rise + 45) return 'dawn';
  if (n > set - 50) return 'dusk';
  return 'day';
}
// სეზონი თვის მიხედვით (სამხრეთ ნახევარსფეროში პირიქით)
export function seasonOf(f, lat = 42) {
  const s = f?.current?.time || f?.hours?.[0]?.time;
  let mo = s ? +s.slice(5, 7) : new Date().getMonth() + 1;
  if (lat < 0) mo = (mo + 5) % 12 + 1;
  return mo >= 3 && mo <= 5 ? 'spring' : mo >= 6 && mo <= 8 ? 'summer' : mo >= 9 && mo <= 11 ? 'autumn' : 'winter';
}
