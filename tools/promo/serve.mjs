// ვიდეოს გადასაღები პატარა სერვერი: / = public/ (საიტის ნამდვილი ნახატები და კოდი), /promo/ = ეს საქაღალდე,
// /cap/ = გადაღებული ეკრანები, /fonts/ = შრიფტი. საიტის მოდულებს ადგილზე ვამატებთ იმ ფუნქციების ექსპორტს, რომლებიც საიტს
// გარეთ არ გააქვს: ასე ვიდეო ყოველთვის საიტის დღევანდელი კაცუნით, ტანსაცმლით და ამინდით იხატება და კოდი ორჯერ არ გვიწერია.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), PUB = path.resolve(HERE, '../../public');
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };

const must = (src, from, to) => { if (!src.includes(from)) throw new Error(`საიტის კოდი შეიცვალა, ვერ ვიპოვე: ${from}`); return src.replace(from, to); };
export const PATCH = {
  '/body3d.js': s => `${s}\nexport { joined, LINE, RAMPS_MAN, RAMPS_WOMAN, project };\n`,
  '/man3d.js': s => `${s}\nexport { buildModel, grid, sideTex };\n`,
  '/landscape-art.js': s => `${must(s, 'sc.sun = night ?', 'sc.sun = o.sunAt ? { r: Math.max(6, Math.round(H * (m.heat ? .036 : .028))), ...o.sunAt } : night ?')}\nexport { noise, fbm, tone, bay, hash };\n`,
  // პეიზაჟი თავისით არ ბრუნავს: კადრებს ვიდეო ითხოვს (draw), ზომაც წინასწარ ვიცით
  '/landscape.js': s => must(must(must(s, 'const r = stage.getBoundingClientRect();', 'const r = { width: o.W * P, height: o.H * P };'),
    'const ro = new ResizeObserver', "if (o.film) { setup(); return { back: cv, front: fv, draw, get sc() { return sc; }, get ps() { return ps; } }; }\n  const ro = new ResizeObserver"),
    'if (o.temp > 3 || still) return;', 'if (o.temp > 3 || still || o.noBreath) return;'),
};

// patch: false = საიტი ზუსტად ისე, როგორც ინტერნეტშია (ეკრანის გადასაღებად)
export function serve(port = 0, { cap = path.join(HERE, 'out/cap'), fonts = path.join(HERE, 'fonts'), patch = true } = {}) {
  const roots = [['/promo/', HERE], ['/cap/', cap], ['/fonts/', fonts], ['/', PUB]];
  const srv = createServer(async (req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html');
    const [pre, dir] = roots.find(([p]) => url.startsWith(p)), file = path.join(dir, path.normalize('/' + url.slice(pre.length)));
    try {
      let body = await readFile(file);
      if (patch && dir === PUB && PATCH[url]) body = PATCH[url](body.toString());
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(body);
    } catch (e) { res.writeHead(e.code === 'ENOENT' ? 404 : 500); res.end(String(e.message)); }
  });
  return new Promise(ok => srv.listen(port, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() })));
}
