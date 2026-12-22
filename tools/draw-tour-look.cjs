// ტუტორიალის სატესტო ლუქების სურათები (public/tour/*.png) საიტის საკუთარი შაბლონებიდან.
// გაშვება: PORT=3111 npm start, მერე node tools/draw-tour-look.cjs http://localhost:3111 (საჭიროა playwright)
const { chromium } = require('playwright');
const { mkdirSync, writeFileSync } = require('node:fs');
const path = require('node:path');

// [ფაილი, შაბლონი, ფერი, { fur, long }]
const CLOTHES = [
  ['parka', 'parka', '#7a7a3a', { fur: true }],
  ['turtleneck', 'turtleneck', '#d9c7a7'],
  ['puffer', 'jacket', '#6e1f2c'],
  ['sweater', 'sweater', '#d9c7a7'],
  ['zipup', 'zipup', '#9a9a9a'],
  ['trousers-navy', 'pants', '#1d2b4f', { long: true }],
  ['trousers-beige', 'pants', '#d9c7a7', { long: true }],
  ['shorts', 'shorts', '#d9c7a7'],
];
const SHOES = [
  ['boots', { name: 'boots' }, { upper: [122, 82, 50], sole: [70, 48, 32], accent: null }],
  ['sneakers', { name: 'sneakers' }, { upper: [245, 245, 243], sole: [214, 210, 202], accent: [47, 111, 209] }],
];

(async () => {
  const out = path.resolve('public/tour'); mkdirSync(out, { recursive: true });
  const browser = await chromium.launch(), page = await browser.newPage();
  await page.goto(process.argv[2] || 'http://localhost:3000');
  const files = await page.evaluate(async ([clothes, shoes]) => {
    const g = await import('/garments.js'), s = await import('/shoes.js'), res = [];
    // ხატულების ზომა: შაბლონის თითო პიქსელი 6x6 (pix/template.js SCALE)
    const png = (cv, rows = [...Array(cv.height).keys()]) => {
      const o = document.createElement('canvas'); o.width = cv.width * 6; o.height = rows.length * 6;
      const c = o.getContext('2d'); c.imageSmoothingEnabled = false;
      rows.forEach((sy, y) => c.drawImage(cv, 0, sy, cv.width, 1, 0, y * 6, o.width, 6));
      return o.toDataURL('image/png').split(',')[1];
    };
    for (const [file, key, color, { fur, long } = {}] of clothes) {
      const cv = await g.paintGarment(key, color, { fur }), st = g.TEMPLATES[key].stretch;
      let rows;
      if (long) { // გრძელი შარვალი: იგივე გაწელვა, რაც pix/template.js loadTemplate-ში
        const add = st.long - cv.height, n = st.to - st.from;
        rows = [...Array(st.from).keys(), ...Array.from({ length: n + add }, (_, k) => st.from + Math.floor(k * n / (n + add))),
          ...Array.from({ length: cv.height - st.to }, (_, k) => st.to + k)];
      }
      res.push([file, png(cv, rows)]);
    }
    for (const [file, it, colors] of shoes) res.push([file, png(s.drawShoes(s.shoeShape(it), colors, 4))]);
    return res;
  }, [CLOTHES, SHOES]);
  for (const [f, b64] of files) writeFileSync(path.join(out, `${f}.png`), Buffer.from(b64, 'base64'));
  await browser.close();
})();
