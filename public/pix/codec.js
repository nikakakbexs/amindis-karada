// ფოტოების გახსნა, შემცირება და შენახვა ბრაუზერში (ადრე ამას სერვერი აკეთებდა, sharp-ით).
// სერვერი ახლა მხოლოდ AI-ს ეკითხება და მზა ფაილებს ინახავს; პიქსელების მთელი სამუშაო აქ ხდება.

// წყარო: File/Blob, data: URL ან ჩვენი საიტის მისამართი (/api/..., /clothes/...)
async function toBlob(src) {
  if (src instanceof Blob) return src;
  const res = await fetch(src, { credentials: 'same-origin' });
  if (!res.ok) throw new Error(`load ${res.status}`);
  return res.blob();
}

// ფოტო -> დასახატი ობიექტი (ტელეფონის ბრუნვის გათვალისწინებით)
export async function loadImage(src) {
  const blob = await toBlob(src);
  try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
  catch { // ზოგი ფორმატი (მაგ. iPhone HEIC, SVG) მხოლოდ <img>-ით იკითხება
    const url = URL.createObjectURL(blob);
    try { const img = new Image(); img.src = url; await img.decode(); return img; }
    finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
}

const sizeOf = img => ({ w: img.naturalWidth || img.width, h: img.naturalHeight || img.height });

function canvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return c;
}

// ფოტო თეთრ ფონზე, უდიდესი მხარე max-მდე (დიდს არ ვადიდებთ). crop: [x, y, w, h] პიქსელებში
function drawFlat(img, max, crop) {
  const { w: iw, h: ih } = sizeOf(img);
  const [sx, sy, sw, sh] = crop || [0, 0, iw, ih];
  const s = Math.min(1, max / Math.max(sw, sh));
  const c = canvas(Math.max(1, Math.round(sw * s)), Math.max(1, Math.round(sh * s)));
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}

// JPEG (data: URL), უდიდესი მხარე max
export async function toJpeg(src, max = 1000, crop = null) {
  const img = src instanceof ImageBitmap || src instanceof HTMLImageElement ? src : await loadImage(src);
  return drawFlat(img, max, crop).toDataURL('image/jpeg', 0.85);
}

// ფოტო -> RGB პიქსელები (3 არხი), თეთრ ფონზე
export async function decodeRgb(src, max = 400) {
  const img = src instanceof ImageBitmap || src instanceof HTMLImageElement ? src : await loadImage(src);
  const c = drawFlat(img, max);
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const rgb = new Uint8Array(c.width * c.height * 3);
  for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { rgb[j] = d[i]; rgb[j + 1] = d[i + 1]; rgb[j + 2] = d[i + 2]; }
  return { rgb, w: c.width, h: c.height };
}

// PNG -> RGBA პიქსელები (გამჭვირვალობით, ზომა უცვლელი)
export async function decodeRgba(src) {
  const img = await loadImage(src);
  const { w, h } = sizeOf(img);
  const c = canvas(w, h), ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  return { data: new Uint8Array(ctx.getImageData(0, 0, w, h).data.buffer), w, h };
}

// RGBA პიქსელები -> PNG (data: URL), ყოველი პიქსელი scale-ჯერ გადიდებული (მკვეთრად, „nearest“)
export function encodePng(rgba, w, h, scale = 1) {
  const c = canvas(w, h);
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, w * h * 4), w, h), 0, 0);
  if (scale === 1) return c.toDataURL('image/png');
  const big = canvas(w * scale, h * scale), ctx = big.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(c, 0, 0, big.width, big.height);
  return big.toDataURL('image/png');
}

// AI-ს დახატული SVG -> 512x512 PNG თეთრ ფონზე. SVG <img>-ით იხატება, ასე მასში სკრიპტი ვერ გაეშვება.
export async function svgToPng(svg, size = 512) {
  svg = String(svg);
  if (!/<svg[^>]*\sxmlns=/.test(svg)) svg = svg.replace(/<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
  if (!/<svg[^>]*\swidth=/.test(svg)) svg = svg.replace(/<svg/, `<svg width="${size}" height="${size}"`);
  const blob = new Blob([svg], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const iw = img.naturalWidth || 400, ih = img.naturalHeight || 400, s = Math.min(size / iw, size / ih);
    const c = canvas(size, size), ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, (size - iw * s) / 2, (size - ih * s) / 2, iw * s, ih * s);
    return c.toDataURL('image/png');
  } finally { URL.revokeObjectURL(url); }
}

export const imageSize = async src => sizeOf(src instanceof ImageBitmap || src instanceof HTMLImageElement ? src : await loadImage(src));
