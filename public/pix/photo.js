// ნივთის ფოტოს მომზადება შენახვამდე, ბრაუზერში: JPEG, მაქს. 1000px, თეთრ ფონზე.
// თუ ნივთი ადამიანს აცვია, AI პოულობს სად არის (ან, ფასიან Gemini-ზე, ხატავს ნივთს თეთრ ფონზე) და ვჭრით.
import { loadImage, toJpeg, imageSize } from './codec.js';

// src: File, data: URL ან მისამართი (ინტერნეტის ფოტო ჩვენი სერვერის გავლით, /api/img?...)
// item: { category, subtype, colors }; api: app.js-ის api(); ai: AI ჩართულია?
// onCheck: AI-ს სრული პასუხი, თუ ნივთი ფოტოზე მარტოა (ხატულის დახატვისას იგივეს მეორედ აღარ ვეკითხებით)
export async function prepareGarmentPhoto(src, item, api, ai = true, onCheck = null) {
  const img = await loadImage(src);
  const full = await toJpeg(img, 1000);
  if (!ai) return full;
  try {
    const small = await toJpeg(img, 768);
    const g = await api('POST', '/api/photo/check', { image: small, category: item.category, subtype: item.subtype, colors: item.colors });
    if (g.ai && g.found && !g.worn && !g.failed) onCheck?.(g);
    if (!g.found || !g.worn) return full;
    if (g.packshot) return toJpeg(g.packshot, 1000);
    if (g.box) {
      const { w: width, h: height } = await imageSize(img);
      const [y0, x0, y1, x1] = g.box.map(v => Math.min(1000, Math.max(0, v)) / 1000);
      const padX = (x1 - x0) * 0.06, padY = (y1 - y0) * 0.06;
      const left = Math.max(0, Math.floor((x0 - padX) * width)), top = Math.max(0, Math.floor((y0 - padY) * height));
      const w = Math.min(width - left, Math.ceil((x1 - x0 + 2 * padX) * width));
      const h = Math.min(height - top, Math.ceil((y1 - y0 + 2 * padY) * height));
      if (w >= 40 && h >= 40) return toJpeg(img, 1000, [left, top, w, h]);
    }
  } catch (err) { if (err.code === 'rate_limited') throw err; }
  return full;
}
