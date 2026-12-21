// ნივთის პიქსელური ხატულა, მთლიანად ბრაუზერში. სერვერს მხოლოდ AI-ს კითხვები მიდის:
//  1) check: ნივთი მარტოა და მთლიანად ჩანს? სად არის წარწერა/ნახატი? ბეწვი? (ai.js garmentBox)
//  2) redraw: თუ ნივთი ადამიანს აცვია ან ბოლომდე არ ჩანს, AI ხატავს სრულ ნივთს (SVG, ai.js drawProduct)
// მზა PNG სერვერზე ინახება (PUT /api/items/:id/icon).
import { templateFor, tplIconVer, furFor, ICON_VERSION } from '../garments.js';
import { photoOnTemplate, iconOnTemplate } from './template.js';
import { pixelate } from './pixel.js';
import { recolorSprite } from './colors.js';
import { cutLogos, isPattern } from './logos.js';
import { toJpeg, svgToPng } from './codec.js';

const HANGER_CATS = ['top', 'outer', 'dress'];

// ხატულა უკვე მზადაა და ახალი ვერსია არ სჭირდება?
export function iconReady(it) {
  if (!it.icon_url || !(it.icon_ver > 0) || it.icon_stale) return false;
  if (templateFor(it)) return it.icon_ver >= tplIconVer(it);
  return it.icon_ver >= ICON_VERSION || !it.image_url; // ძველი ხატულა ფოტოს გარეშე: გადასახატი აღარაფერია
}

// api(method, url, body) -> JSON (app.js). აბრუნებს განახლებულ ნივთს.
export async function makeItemIcon(item, api) {
  if (iconReady(item)) return item;
  const save = body => api('PUT', `/api/items/${item.id}/icon`, body).then(r => r.item);
  const colors = item.colors || [];

  // ფოტო აღარ გვაქვს (ინტერნეტის ფოტო არ ინახება), მაგრამ ხატულა არის
  if (!item.image_url) {
    if (!item.icon_url) throw new Error('no_photo');
    const tpl = templateFor(item);
    if (tpl) { // ძველი ხატულიდან გადავხატავთ შაბლონზე
      const r = await iconOnTemplate(item.icon_url, tpl, HANGER_CATS.includes(item.category), { colors, fur: furFor(item) });
      return save({ image: r.png, ver: tplIconVer(item), how: 'template' });
    }
    // ფერი შეიცვალა: არსებულ ხატულას ვღებავთ ახალ ფერად
    const png = await recolorSprite(item.icon_url, colors);
    return save(png ? { image: png, ver: ICON_VERSION, how: 'recolor' } : { keep: true, ver: ICON_VERSION });
  }

  const small = await toJpeg(item.image_url, 768);
  let g = null;
  try { g = await api('POST', `/api/items/${item.id}/icon/check`, { image: small }); }
  catch (err) { if (err.code === 'rate_limited') throw err; }
  let it = item;
  if (g?.subtype) it = { ...item, subtype: g.subtype, name: g.name || item.name };
  const ai = !!g?.ai;
  const graphics = g?.graphics || [];
  // ლოგოები ფოტოდან ამოჭრილი, პიქსელების გარეშე (logos.js); მათ ქვეშ პიქსელური ვერსია იშლება, როგორც წარწერისას
  const logos = ai ? await cutLogos(item.image_url, g.box, graphics, g.texts || []).catch(() => []) : [];
  const texts = [...logos, ...(g?.texts || [])];
  // პიქსელებში ფოტოს ფერები ნარჩუნდება მხოლოდ დიდი ნახატის ადგილზე; სხვაგან ყველა პატარა ლაქა ქსოვილი ხდება
  const patterns = graphics.filter(isPattern);
  const tpl = templateFor(it);
  // შარვალი: გრძელია თუ მუხლამდე, AI ფოტოზე ხედავს (bottom kind); თორემ ფოტოს პროპორციით
  const long = g?.kind === 'trousers' ? true : ['shorts', 'knee'].includes(g?.kind) ? false : undefined;
  const paint = (src, photo = true) => tpl
    ? photoOnTemplate(src, tpl, texts, { colors, graphics: patterns, fur: furFor(it, g?.fur), long, photo }).then(r => ({ ...r, tpl: true }))
    : pixelate(src, { kind: it.category, texts, graphics: patterns, colors, photo });

  let r = null, how = null;
  if (!ai || (g.found && !g.worn && g.complete)) {
    r = await paint(small).catch(() => null);
    if (r?.how === 'flood') how = 'photo'; else r = null;
  }
  if (!r && ai) {
    try { // სრული ნივთი ადამიანის გარეშე: AI ხატავს, ჩვენ ვაქცევთ პიქსელებად
      const { svg } = await api('POST', `/api/items/${item.id}/icon/redraw`, { image: small });
      r = await paint(await svgToPng(svg), false); how = 'redrawn';
    } catch (err) { if (err.code === 'rate_limited') throw err; r = null; }
  }
  if (!r) { r = await paint(small); how = r.how; }
  return save({ image: r.png, ver: r.tpl ? tplIconVer(it) : ICON_VERSION, how, texts: r.texts || [], subtype: g?.subtype || undefined });
}
