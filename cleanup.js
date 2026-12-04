// პიქსელური ნახატის გაწმენდა ყველა ტანსაცმლისთვის (შაბლონზეც და ჩვეულებრივ ხატულაზეც).
// ფოტოდან ხშირად გადმოდის „ნაგავი“: ეტიკეტი, ფონის ნარჩენი, ანარეკლი, კიდეზე მუქი წერტილები.
// წესი: ქსოვილის ფერისგან განსხვავებული ფერი რჩება მხოლოდ მაშინ, როცა
//   - ის დიდი ნაწილია (ფერადი ბლოკი, ზოლები, გრადიენტი), ან
//   - AI-მ იქ დაინახა ნახატი/ლოგო/წარწერა (boxes).
// დანარჩენი (პატარა ლაქა, ცალკეული წერტილი) ქსოვილის ფერი ხდება.
//
// lab: Int32Array (w*h), -1 = არ არის ნივთი; isFabric(l): ეს ფერი ქსოვილია?; fabric: ქსოვილის ფერის ნომერი
// boxes: [{ x0, y0, x1, y1 }] ბადის კოორდინატებში (შიგნით ყველაფერი ნამდვილია)
// similar(a, b): ერთი ოჯახის ფერებია (მაგ. ლურჯი და მისი ჩრდილი)? ფერის „სიდიდე“ = მთელი ოჯახის ზომა
export function cleanLabels(lab, w, h, { isFabric, fabric, boxes = [], bigFrac = 0.05, speck = 6, similar = (a, b) => a === b }) {
  const inBox = new Uint8Array(w * h);
  for (const b of boxes) for (let y = Math.max(0, b.y0); y <= Math.min(h - 1, b.y1); y++)
    for (let x = Math.max(0, b.x0); x <= Math.min(w - 1, b.x1); x++) inBox[y * w + x] = 1;
  let total = 0; const count = new Map();
  for (const l of lab) if (l >= 0) { total++; count.set(l, (count.get(l) || 0) + 1); }

  const family = new Map();
  for (const a of count.keys()) { let n = 0; for (const [b, c] of count) if (a === b || similar(a, b)) n += c; family.set(a, n); }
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
    if (comp.length <= (boxed ? 1 : speck)) for (const j of comp) lab[j] = fabric;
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
