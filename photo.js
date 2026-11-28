// ინტერნეტიდან აღებული ფოტოს გასუფთავება: თუ ნივთი ადამიანს აცვია, ვცდილობთ მხოლოდ ნივთი დარჩეს.
// 1) Gemini-ს ფოტოს რედაქტირება (ნივთი თეთრ ფონზე; მუშაობს მხოლოდ ფასიან Gemini გასაღებზე)
// 2) თუ ეს მიუწვდომელია: ფოტოს ვჭრით ნივთის საზღვრებზე (AI პოულობს სად არის ნივთი; უფასოა)
import { aiEnabled, garmentBox, packshotImage } from './ai.js';

const MAX_SIDE = 1000;
// sharp-ს ვტვირთავთ მხოლოდ საჭიროებისას: თუ სერვერზე ვერ ჩაიტვირთა, საიტი მაინც მუშაობს (ფოტო ისე ინახება, როგორც არის)
let sharpMod;
const getSharp = async () => (sharpMod ??= (await import('sharp')).default);

// ნებისმიერი ფორმატი -> JPEG, მაქს. 1000px, თეთრ ფონზე (ბაზა რომ არ გაიზარდოს)
export async function toJpeg(img, side = MAX_SIDE) {
  const sharp = await getSharp();
  const buf = await sharp(Buffer.from(img.base64, 'base64'), { failOn: 'none' }).rotate()
    .resize(side, side, { fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' }).jpeg({ quality: 85 }).toBuffer();
  return { mediaType: 'image/jpeg', base64: buf.toString('base64') };
}

async function cropTo(img, box) {
  const sharp = await getSharp();
  const input = Buffer.from(img.base64, 'base64');
  const { width, height } = await sharp(input).rotate().metadata().then(m =>
    (m.orientation >= 5 ? { width: m.height, height: m.width } : m));
  const [y0, x0, y1, x1] = box.map(v => Math.min(1000, Math.max(0, v)) / 1000);
  const padX = (x1 - x0) * 0.06, padY = (y1 - y0) * 0.06;
  const left = Math.max(0, Math.floor((x0 - padX) * width)), top = Math.max(0, Math.floor((y0 - padY) * height));
  const w = Math.min(width - left, Math.ceil((x1 - x0 + 2 * padX) * width));
  const h = Math.min(height - top, Math.ceil((y1 - y0 + 2 * padY) * height));
  if (w < 40 || h < 40) return null;
  const buf = await sharp(input).rotate().extract({ left, top, width: w, height: h }).toBuffer();
  return toJpeg({ base64: buf.toString('base64') });
}

// info: { category (ინგლისურად), subtype, color (ინგლისურად) }. აბრუნებს { img, how: 'as_is' | 'packshot' | 'cropped' }
export async function cleanGarmentPhoto(img, info) {
  let out = await toJpeg(img).catch(() => img);
  if (!aiEnabled() || info.skipAi) return { img: out, how: 'as_is' };
  try {
    const small = await toJpeg(out, 768).catch(() => null);
    if (!small) return { img: out, how: 'as_is' }; // ფოტოს დამუშავება მიუწვდომელია
    const g = await garmentBox({ image: small, ...info });
    if (!g.found || !g.worn) return { img: out, how: 'as_is' };
    const ps = await packshotImage({ image: small, ...info });
    if (ps) return { img: await toJpeg(ps), how: 'packshot' };
    if (g.box) {
      const c = await cropTo(out, g.box);
      if (c) return { img: c, how: 'cropped' };
    }
  } catch (err) { console.error('photo cleanup failed:', err.message); }
  return { img: out, how: 'as_is' };
}
