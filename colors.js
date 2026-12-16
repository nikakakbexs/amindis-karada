// მომხმარებლის არჩეული ფერი ნახატზე: თუ ნივთს ერთი ფერი აქვს მონიშნული და ფოტოდან აღებული ქსოვილის ფერი
// სხვა ფერად იკითხება, ქსოვილს ვღებავთ არჩეულ ფერად (ჩრდილები, ლოგოები და ნახატი რჩება).
// იგივე ფერები, რაც საიტზე (public/app.js COLOR_HEX).
export const NAMED = { black: '#111111', white: '#ffffff', gray: '#9a9a9a', beige: '#d9c7a7', brown: '#7a5232',
  navy: '#1d2b4f', blue: '#2f6fd1', lightblue: '#9cc8ec', green: '#3c8a4a', olive: '#7a7a3a', red: '#c8302c',
  burgundy: '#6e1f2c', pink: '#ec9cbc', purple: '#7a4aa8', yellow: '#efcb3a', orange: '#e8833a' };
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const RGB = Object.fromEntries(Object.entries(NAMED).map(([k, v]) => [k, hex(v)]));

// „redmean“ მანძილი: ადამიანის თვალთან უფრო ახლოსაა, ვიდრე უბრალო RGB
export function colorDist(a, b) {
  const rm = (a[0] + b[0]) / 2, dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
}
export function nearestNamed(rgb) {
  let best = null, bd = Infinity;
  for (const [k, c] of Object.entries(RGB)) { const d = colorDist(rgb, c); if (d < bd) { bd = d; best = k; } }
  return best;
}
// აბრუნებს ქსოვილის ახალ ფერს (RGB) ან null, თუ ფოტოს ფერი უკვე არჩეულ ფერს შეესაბამება
export function chosenFabric(fabricRgb, colors = []) {
  if (colors.length !== 1 || !RGB[colors[0]]) return null;
  const want = RGB[colors[0]];
  if (nearestNamed(fabricRgb) === colors[0] || colorDist(fabricRgb, want) < 90) return null;
  return want;
}

function toHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function toRgb([h, s, l]) {
  if (!s) return [l, l, l].map(v => Math.round(v * 255));
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(v => Math.round(Math.max(0, Math.min(1, v)) * 255));
}
// ქსოვილის ერთი ტონი (ღია/მუქი ვარიანტი) გადაგვაქვს ახალ ფერზე: სიკაშკაშის სხვაობა იგივე რჩება
export function shiftShade(rgb, fabricRgb, wantRgb) {
  const [, s, l] = toHsl(rgb), [, fs, fl] = toHsl(fabricRgb), [wh, ws, wl] = toHsl(wantRgb);
  const ns = fs < 0.08 ? ws : Math.min(1, ws * s / fs);
  return toRgb([wh, ns, Math.max(0.03, Math.min(0.98, wl + (l - fl)))]);
}
export const sameFamily = (a, b) => {
  const p = toHsl(a), q = toHsl(b), hd = Math.min(Math.abs(p[0] - q[0]), 1 - Math.abs(p[0] - q[0]));
  if (p[1] < 0.15 && q[1] < 0.15) return Math.abs(p[2] - q[2]) < 0.25;
  // ქსოვილის ჩრდილი შეიძლება ბევრად მუქი და ნაკლებად მკვეთრი იყოს: მთავარია იგივე ტონი
  return p[1] >= 0.08 && q[1] >= 0.15 && hd < 0.1 && Math.abs(p[2] - q[2]) < 0.6;
};

// უკვე დახატული ხატულის (PNG) გადაღებვა, როცა ფოტო აღარ გვაქვს: ქსოვილი = ყველაზე ხშირი ფერი (კონტურის გარდა)
export async function recolorSprite(b64, colors) {
  const sharp = (await import('sharp')).default;
  const { data, info } = await sharp(Buffer.from(b64, 'base64')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const cnt = new Map();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const l = (Math.max(data[i], data[i + 1], data[i + 2]) + Math.min(data[i], data[i + 1], data[i + 2])) / 510;
    if (l < 0.14) continue; // კონტური
    const k = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2]; cnt.set(k, (cnt.get(k) || 0) + 1);
  }
  if (!cnt.size) return null;
  const top = [...cnt].sort((a, b) => b[1] - a[1])[0][0], fab = [top >> 16, (top >> 8) & 255, top & 255];
  const want = chosenFabric(fab, colors); if (!want) return null;
  const map = new Map();
  for (const k of cnt.keys()) { const c = [k >> 16, (k >> 8) & 255, k & 255]; if (sameFamily(c, fab)) map.set(k, shiftShade(c, fab, want)); }
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const n = map.get((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]); if (!n) continue;
    data[i] = n[0]; data[i + 1] = n[1]; data[i + 2] = n[2];
  }
  const png = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer();
  return png.toString('base64');
}
