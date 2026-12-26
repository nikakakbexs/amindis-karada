// ვიდეოს ტანსაცმელი: საიტის იგივე შაბლონები (public/garments.js), უბრალოდ ჩვენი შერჩეული ფერებით.
import { COLOR_HEX } from './rig.js';
import { paintGarment, templateFor, furFor, legsLong } from '/garments.js';
import { setColors } from '/pxman.js';

export const HEX = { ...COLOR_HEX, camel: '#b9854a', sun: '#f2b42e', rain: '#f0c022', cream: '#efe6d2', jeans: '#3f5f8f', dark: '#2c3140', forest: '#2f5d46', coral: '#ef6a50', wine: '#7d2235', redcoat: '#c8302c', rose: '#e77fa6', sky: '#8dbfe6', mustard: '#eda52c', plum: '#6b3f7c', cherry: '#c4273c' };
setColors(HEX);

const big = cv => { const c = document.createElement('canvas'); c.width = cv.width * 6; c.height = cv.height * 6; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(cv, 0, 0, c.width, c.height); return c.toDataURL(); };
// მაისურის ნახატი: ღიმილიანი მზე
function sunPrint() {
  const c = document.createElement('canvas'); c.width = c.height = 23; const g = c.getContext('2d'), P = (x, y, k) => { g.fillStyle = k; g.fillRect(x, y, 1, 1); };
  for (let y = 0; y < 23; y++) for (let x = 0; x < 23; x++) {
    const dx = x - 11, dy = y - 11, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx), ray = Math.cos(a * 8) > 0.45;
    if (r < 6.4) P(x, y, r > 5.5 ? '#e89a1c' : dx + dy > 4 ? '#f7bd35' : '#ffd95a'); else if (r > 7.6 && r < 11.2 && ray) P(x, y, '#ffd95a');
  }
  for (const [x, y] of [[9, 9], [9, 10], [13, 9], [13, 10], [8, 13], [9, 14], [10, 14], [11, 14], [12, 14], [13, 14], [14, 13]]) P(x, y, '#6b3510');
  return c;
}
// კაბა მესამე ვიდეოსთვის: საიტის შაბლონი, ყელი გახსნილი (უკანა საყელო მოხსნილია) და წელზე თხელი ქამარი
async function evening3(color, belt) {
  const src = await paintGarment('dresstee', color), c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d'); g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data, at = (x, y) => (y * c.width + x) * 4, dark = o => p[o + 3] > 127 && p[o] + p[o + 1] + p[o + 2] < 130;
  for (let x = 27; x <= 41; x++) for (let y = 0; y < 5; y++) p[at(x, y) + 3] = 0; // უკანა საყელო
  for (let y = 48; y < 52; y++) for (let x = 0; x < c.width; x++) { const o = at(x, y); if (p[o + 3] > 127 && !(dark(o) && (p[at(Math.max(0, x - 1), y) + 3] < 128 || p[at(Math.min(c.width - 1, x + 1), y) + 3] < 128))) [p[o], p[o + 1], p[o + 2]] = y === 48 ? belt[2] : y === 51 ? belt[0] : belt[1]; }
  g.putImageData(d, 0, 0); return c;
}
let id = 900;
const item = (category, subtype, colors, warmth, name, extra = {}) => ({ id: ++id, category, subtype, colors: [].concat(colors), warmth, name, style: 'casual', ...extra });
const art = async (it, key, color, o) => ({ ...it, icon_url: big(await paintGarment(key, HEX[color], o)), icon_ver: 999 });

export async function wardrobe() {
  const boots = item('shoes', 'lace-up boots', 'brown', 4, 'ყავისფერი ჩექმა'), jeans = item('bottom', 'jeans', 'jeans', 3, 'ჯინსი'), sneakers = item('shoes', 'sneakers', ['white', 'blue'], 2, 'კედები');
  const dress = { ...item('dress', 'short-sleeve dress', 'cherry', 2, 'კაბა'), icon_url: big(await evening3(HEX.cherry, [[96, 60, 24], [214, 160, 72], [250, 214, 130]])), icon_ver: 999 }, heels = item('shoes', 'heels', 'cream', 2, 'ფეხსაცმელი'), zip = item('outer', 'zip-up', 'mustard', 3, 'მოსაცმელი');
  return {
    summer: [await art(item('top', 't-shirt', 'coral', 1, 'მაისური'), 'tshirt', 'coral', { logo: sunPrint() }), item('bottom', 'shorts', 'cream', 1, 'შორტი'), item('shoes', 'sneakers', ['white', 'blue'], 2, 'კედები')],
    winter: [await art(item('outer', 'hooded padded jacket', 'redcoat', 5, 'თბილი ქურთუკი'), 'hooded', 'redcoat', { fur: true }), item('top', 'sweater', 'cream', 4, 'სვიტერი'), jeans, boots],
    rain: [await art(item('outer', 'parka', 'rain', 3, 'საწვიმარი'), 'parka', 'rain', { fur: false }), item('top', 'sweater', 'navy', 4, 'სვიტერი'), jeans, item('shoes', 'rubber boots', 'redcoat', 3, 'რეზინის ჩექმა')],
    autumn: [item('outer', 'overcoat', 'camel', 4, 'პალტო'), item('top', 'turtleneck', 'wine', 4, 'ყელიანი'), item('bottom', 'trousers', 'dark', 3, 'შარვალი'), item('shoes', 'ankle boots', 'brown', 4, 'ჩექმა')],
    // მეორე ვიდეო (film2.js): მარტო გრძელმკლავიანი, იგივე მოსაცმლით, და მეგობრები (palWarm: მხოლოდ ლოგოსთან)
    light: [item('top', 'long-sleeve t-shirt', 'sky', 2, 'გრძელმკლავიანი'), jeans, sneakers],
    cosy: [item('outer', 'zip-up', 'mustard', 3, 'მოსაცმელი'), item('top', 'long-sleeve t-shirt', 'sky', 2, 'გრძელმკლავიანი'), jeans, sneakers],
    pal: [item('top', 't-shirt', 'forest', 1, 'მაისური'), item('bottom', 'trousers', 'dark', 3, 'შარვალი'), boots],
    palWarm: [item('outer', 'bomber jacket', 'wine', 4, 'ბომბერი'), item('top', 't-shirt', 'forest', 1, 'მაისური'), item('bottom', 'trousers', 'dark', 3, 'შარვალი'), boots],
    pal2: [item('top', 't-shirt', 'wine', 1, 'მაისური'), item('bottom', 'shorts', 'cream', 1, 'შორტი'), sneakers],
    evening: [item('outer', 'bomber jacket', 'forest', 3, 'ბომბერი'), item('top', 't-shirt', 'white', 1, 'მაისური'), item('bottom', 'trousers', 'dark', 3, 'შარვალი'), item('shoes', 'sneakers', ['white', 'redcoat'], 2, 'კედები')],
    wAutumn: [item('outer', 'overcoat', 'rose', 4, 'პალტო'), item('top', 'turtleneck', 'cream', 4, 'ყელიანი'), item('bottom', 'trousers', 'dark', 3, 'შარვალი'), item('shoes', 'ankle boots', 'brown', 4, 'ჩექმა')],
    wSpring: [item('dress', 'midi short-sleeve dress', 'sun', 2, 'კაბა'), item('shoes', 'flat sneakers', 'white', 2, 'კედები')],
    // მესამე ვიდეო (film3.js): გოგო დეითზე
    wDate: [dress, heels],
    wDateJ: [zip, dress, heels], // კაცუნას მოსაცმლით
    dateTee: [item('top', 't-shirt', 'white', 1, 'მაისური'), jeans, sneakers],
    dateZip: [zip, item('top', 't-shirt', 'white', 1, 'მაისური'), jeans, sneakers],
    dateKnit: [item('top', 'sweater', 'forest', 4, 'სვიტერი'), jeans, sneakers],
    dateFull: [zip, item('top', 'sweater', 'forest', 4, 'სვიტერი'), jeans, sneakers],
    wWinter: [item('outer', 'puffer jacket', 'rose', 5, 'ქურთუკი'), item('top', 'turtleneck', 'white', 4, 'ყელიანი'), jeans, boots],
  };
}

// საიტის ეკრანისთვის (capture.mjs): იგივე ნივთები, ნახატი ჩვენი ფერებით, ფერის სახელი კი ისეთი, როგორსაც საიტი იცნობს
const NAMES = { coral: 'orange', cream: 'beige', redcoat: 'red', jeans: 'blue', dark: 'navy', rain: 'yellow', camel: 'brown', wine: 'burgundy', forest: 'green', sky: 'lightblue', mustard: 'yellow' };
export const forSite = async () => { const w = await wardrobe(); return listed([...w.summer, ...w.winter, ...w.rain.slice(0, 2), w.autumn[0], w.autumn[1], w.evening[0]]); };
export const forSite2 = async () => { const w = await wardrobe(); return listed([...w.cosy, ...w.summer.slice(0, 2), w.winter[0], w.winter[1], w.autumn[0]], true); }; // პირველი ოთხი: მოსაცმლიანი ლუქი
export const forSite3 = async () => { const w = await wardrobe(); return listed([...w.dateFull, w.dateTee[0], w.winter[0], w.autumn[0]], true); }; // პირველი ოთხი: მოსაცმელი, სვიტერი, ჯინსი, კედები
// worn: საიტი ამ ნივთებს კაცუნას აცმევს, ამიტომ ხატულა შაბლონის ზუსტი ზომისაა (sprite-ს კიდეები ემატება და ტანსაცმელი გვერდზე იწევდა)
async function listed(list, worn = false) {
  const { sprite } = await import('./closet.js'), out = [];
  for (const it of list) { const key = worn && !it.icon_url && templateFor(it); out.push({ ...it, icon_url: worn && it.icon_url ? it.icon_url : big(key ? await paintGarment(key, HEX[it.colors[0]], { fur: furFor(it), long: legsLong(it) }) : (await sprite(it, { hook: false })).cv), icon_ver: 999, colors: it.colors.map(c => NAMES[c] || c) }); }
  return out;
}
