// პიქსელური ნახატის გაწმენდა ყველა ტანსაცმლისთვის (შაბლონზეც და ჩვეულებრივ ხატულაზეც).
// ფოტოდან ხშირად გადმოდის „ნაგავი“: ეტიკეტი, ფონის ნარჩენი, ანარეკლი, კიდეზე მუქი წერტილები.
// წესი: ქსოვილის ფერისგან განსხვავებული ფერი რჩება მხოლოდ მაშინ, როცა
//   - ის დიდი ნაწილია (ფერადი ბლოკი, ზოლები, გრადიენტი), ან
//   - AI-მ იქ დაინახა ნახატი/ლოგო/წარწერა (boxes).
// დანარჩენი (პატარა ლაქა, ცალკეული წერტილი, თეთრი ანარეკლი) ქსოვილის ფერი ხდება.
// boxes: მხოლოდ მთელ ნივთზე გაშლილი ნახატის ადგილი (ლოგოები ფოტოდან ზემოდან იწერება, იხ. logos.js)
//
// lab: Int32Array (w*h), -1 = არ არის ნივთი; isFabric(l): ეს ფერი ქსოვილია?; fabric: ქსოვილის ფერის ნომერი
// boxes: [{ x0, y0, x1, y1 }] ბადის კოორდინატებში (შიგნით ყველაფერი ნამდვილია)
// similar(a, b): ერთი ოჯახის ფერებია (მაგ. ლურჯი და მისი ჩრდილი)? ფერის „სიდიდე“ = მთელი ოჯახის ზომა
export function cleanLabels(lab, w, h, { isFabric, fabric, boxes = [], bigFrac = 0.05, speck = 6, compFrac = 0.03, maxSpan = 0.4, similar = (a, b) => a === b }) {
  const inBox = new Uint8Array(w * h);
  for (const b of boxes) for (let y = Math.max(0, b.y0); y <= Math.min(h - 1, b.y1); y++)
    for (let x = Math.max(0, b.x0); x <= Math.min(w - 1, b.x1); x++) inBox[y * w + x] = 1;
  let total = 0; const count = new Map(), span = { w: 0, h: 0 };
  { let x0 = w, x1 = -1, y0 = h, y1 = -1;
    for (let i = 0; i < w * h; i++) { const l = lab[i]; if (l < 0) continue;
      total++; count.set(l, (count.get(l) || 0) + 1);
      const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    span.w = x1 - x0 + 1; span.h = y1 - y0 + 1; }

  const family = new Map();
  for (const a of count.keys()) { let n = 0; for (const [b, c] of count) if (a === b || similar(a, b)) n += c; family.set(a, n); }
  // ზოლები, უჯრები: ფერი, რომელიც ნივთის დიდ ნაწილს იკავებს და მთელ ნივთზეა განაწილებული. მისი პატარა ნაჭრებიც
  // (მაგ. ზოლი სახელოზე ან საყელოზე) ნამდვილია და არ იშლება
  const B = 6, used = new Set(), blocks = new Map(), bl = i => ((i / w | 0) * B / h | 0) * B + ((i % w) * B / w | 0);
  for (let i = 0; i < w * h; i++) if (lab[i] >= 0) {
    used.add(bl(i));
    for (const l of count.keys()) if (!isFabric(l) && (l === lab[i] || similar(l, lab[i]))) { if (!blocks.has(l)) blocks.set(l, new Set()); blocks.get(l).add(bl(i)); }
  }
  const pattern = new Set([...count.keys()].filter(l => !isFabric(l) && family.get(l) >= total * 0.12 && (blocks.get(l)?.size || 0) >= used.size * 0.65));
  // 1) პატარა ფერები ნახატის/წარწერის ადგილს გარეთ -> ქსოვილი
  for (let i = 0; i < w * h; i++) {
    const l = lab[i];
    if (l < 0 || isFabric(l) || inBox[i]) continue;
    if (family.get(l) < total * bigFrac) lab[i] = fabric;
  }
  // 2) პატარა ცალკეული ლაქები და წერტილები (მაგ. კიდეზე) -> ქსოვილი. ლაქა = ერთი ოჯახის ფერების მიჯრილი პიქსელები
  const seen = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || lab[i] < 0 || isFabric(lab[i])) continue;
    const l = lab[i], comp = [i], stack = [i]; seen[i] = 1; let boxed = false;
    while (stack.length) {
      const j = stack.pop(), x = j % w, y = (j / w) | 0;
      if (inBox[j]) boxed = true;
      for (const k of [x > 0 && j - 1, x < w - 1 && j + 1, y > 0 && j - w, y < h - 1 && j + w]) {
        if (k === false || seen[k] || lab[k] < 0 || isFabric(lab[k]) || (lab[k] !== l && !similar(l, lab[k]))) continue;
        seen[k] = 1; comp.push(k); stack.push(k);
      }
    }
    if (comp.length <= (boxed || pattern.has(l) ? 1 : speck)) { for (const j of comp) lab[j] = fabric; continue; }
    // 3) ნებისმიერი პატარა ლაქა (თეთრი ანარეკლი, ფონის ნარჩენი, ჩრდილი), რომელიც არც დიდი ფერადი ნაწილია
    //    (ზოლი, ბლოკი: ნივთის სიგანის/სიმაღლის დიდ ნაწილზე გადის), არც ნახატის ადგილზეა -> ქსოვილი.
    //    ლოგოები და წარწერები ახლა ფოტოდან / შრიფტით იწერება ზემოდან (logos.js), პიქსელებში აღარ გვჭირდება.
    if (boxed || pattern.has(l)) continue;
    let x0 = w, x1 = -1, y0 = h, y1 = -1;
    for (const j of comp) { const x = j % w, y = (j / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const wide = (x1 - x0 + 1) > span.w * maxSpan || (y1 - y0 + 1) > span.h * maxSpan;
    if (!wide && comp.length < total * compFrac) for (const j of comp) lab[j] = fabric;
  }
  // 4) ქსოვილის ღია/მუქი ტონის პატარა წერტილები (ფოტოს ანარეკლი, ჭუჭყი) -> ქსოვილის მთავარი ფერი
  seen.fill(0);
  for (let i = 0; i < w * h; i++) {
    const l = lab[i];
    if (seen[i] || l < 0 || l === fabric || !isFabric(l)) continue;
    const comp = [i], stack = [i]; seen[i] = 1;
    while (stack.length) {
      const j = stack.pop(), x = j % w, y = (j / w) | 0;
      for (const k of [x > 0 && j - 1, x < w - 1 && j + 1, y > 0 && j - w, y < h - 1 && j + w]) {
        if (k === false || seen[k] || lab[k] !== l) continue;
        seen[k] = 1; comp.push(k); stack.push(k);
      }
    }
    if (comp.length <= speck) for (const j of comp) lab[j] = fabric;
  }
  return lab;
}

// AI-ს ჩარჩოები (ნივთის 0..1 ნაწილებში) -> ბადის კოორდინატები, 1 უჯრის მარჯით
export function gridBoxes(list, gw, gh, ox = 0, oy = 0) {
  return (list || []).map(b => ({
    x0: ox + Math.floor(b.x * gw) - 1, y0: oy + Math.floor(b.y * gh) - 1,
    x1: ox + Math.ceil((b.x + b.w) * gw), y1: oy + Math.ceil((b.y + b.h) * gh),
  }));
}
