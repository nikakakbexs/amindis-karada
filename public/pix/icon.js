// ნივთის პიქსელური ხატულა, მთლიანად ბრაუზერში. სერვერს მხოლოდ AI-ს კითხვები მიდის:
//  1) check: ნივთი მარტოა და მთლიანად ჩანს? სად არის წარწერა/ნახატი? ბეწვი? (ai.js garmentBox)
//  2) redraw: თუ ნივთი ადამიანს აცვია ან ბოლომდე არ ჩანს, AI ხატავს სრულ ნივთს (SVG, ai.js drawProduct)
// მზა PNG სერვერზე ინახება (PUT /api/items/:id/icon).
import { templateFor, tplIconVer, furFor, iconReady, legsLong, shoeForm, shoeOnTemplate, SHOE_NO_ORIGINAL, ICON_VERSION } from '../garments.js';
import { photoOnTemplate, photoLook, iconOnTemplate, relength } from './template.js';
import { pixelate } from './pixel.js';
import { recolorSprite } from './colors.js';
import { cutLogos, isPattern } from './logos.js';
import { toJpeg, svgToPng, imageSize } from './codec.js';

// ლოგოები სერვერიდან მისამართად მოდის; ხელახლა შესანახად data: URL გვჭირდება
const inlineLogos = texts => Promise.all(texts.map(async t => {
  if (!t.logo || t.logo.startsWith('data:')) return t;
  const b = await (await fetch(t.logo)).blob();
  return { ...t, logo: await new Promise((ok, fail) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = fail; f.readAsDataURL(b); }) };
}));
const HANGER_CATS = ['top', 'outer', 'dress'];

// api(method, url, body) -> JSON (app.js). აბრუნებს განახლებულ ნივთს.
// known: AI-ს პასუხი ამ ფოტოზე, თუ უკვე გვაქვს (photo.js onCheck)
export async function makeItemIcon(item, api, known = null) {
  if (iconReady(item)) return item;
  const save = body => api('PUT', `/api/items/${item.id}/icon`, body).then(r => r.item);
  const colors = item.colors || [];
  // ნივთი უკვე დახატულია და მხოლოდ ახალ ფორმაზე გადადის: თუ AI ახლა დაკავებულია ან ძლიერი მოდელის ლიმიტი ამოიწურა,
  // ძველი ნახატი რჩება და მოგვიანებით ვცდით (სუსტი მოდელით არ ვაფუჭებთ)
  const keepOld = !!item.icon_url && item.icon_ver > 0;
  const later = () => Object.assign(new Error('draw_later'), { code: 'draw_later' });

  // საერთო ფორმაზე გადახატული ფეხსაცმელი: ჯერ მისი ძველი ნახატი ბრუნდება (AI-ს გარეშე). თუ აღარ არის, ფოტოდან თავიდან ვხატავთ;
  // თუ ფოტოც არ გვაქვს, არსებული ნახატი რჩება
  const shoe = item.category === 'shoes';
  if (shoeOnTemplate(item)) {
    try { return (await api('POST', `/api/items/${item.id}/icon/original`, {})).item; }
    catch (err) { if (err.code !== 'not_found') throw later(); }
    if (!item.image_url) return save({ keep: true, ver: SHOE_NO_ORIGINAL });
  }

  // შარვალი, რომელიც ადრე მოკლედ დაიხატა: იგივე ნახატს ფეხები უგრძელდება, AI და ფოტო არ გვჭირდება
  const pants = templateFor(item) === 'pants';
  if (pants && keepOld && item.icon_ver > ICON_VERSION) {
    if (!legsLong(item)) return save({ keep: true, ver: tplIconVer(item) });
    const { w, h } = await imageSize(item.icon_url);
    if (w === 61 * 6 && h > 100 * 6) return save({ keep: true, ver: tplIconVer(item) }); // უკვე გრძელია
    const r = await relength(item.icon_url, 'pants', await inlineLogos(item.icon_texts || []));
    if (r) return save({ image: r.png, ver: tplIconVer(item), how: 'template', texts: r.texts });
  }
  // ფოტო აღარ გვაქვს: ბეწვიან ქურთუკს ორი ფერი უწერია (მაგ. ბეჟი და ზეთისხილისფერი), ღია ფერი ბეწვია და მეორე ქსოვილი
  const oldLook = tpl => {
    const light = colors.filter(c => c === 'beige' || c === 'white'), rest = colors.filter(c => c !== 'beige' && c !== 'white' && c !== 'black');
    if (!['parka', 'hooded'].includes(tpl) || !furFor(item) || !light.length || rest.length !== 1) return null;
    return { plain: true, fur: light.includes('beige') ? [240, 229, 208] : [240, 238, 233], lining: colors.includes('black') ? [42, 42, 46] : undefined };
  };
  const fromOld = async tpl => iconOnTemplate(item.icon_url, tpl, HANGER_CATS.includes(item.category) && item.icon_ver <= ICON_VERSION, // შაბლონის ხატულას საკიდი არ აქვს
    { colors, fur: furFor(item), look: oldLook(tpl), long: legsLong(item), texts: await inlineLogos(item.icon_texts || []).catch(() => []) });

  // ფოტო აღარ გვაქვს (ინტერნეტის ფოტო არ ინახება), მაგრამ ხატულა არის
  if (!item.image_url) {
    if (!item.icon_url) throw new Error('no_photo');
    const tpl = templateFor(item);
    if (tpl) { // ძველი ხატულიდან გადავხატავთ შაბლონზე
      const r = await fromOld(tpl);
      return save({ image: r.png, ver: tplIconVer(item), how: 'template', texts: r.texts });
    }
    // ფერი შეიცვალა: არსებულ ხატულას ვღებავთ ახალ ფერად
    const png = await recolorSprite(item.icon_url, colors);
    return save(png ? { image: png, ver: ICON_VERSION, how: 'recolor' } : { keep: true, ver: ICON_VERSION });
  }

  const small = await toJpeg(item.image_url, 768);
  let g = null;
  try { g = await api('POST', `/api/items/${item.id}/icon/check`, known ? { known } : { image: small }); }
  catch (err) { if (err.code === 'rate_limited') throw err; }
  let it = item;
  if (g?.subtype) it = { ...item, subtype: g.subtype, name: g.name || item.name };
  const ai = !!g?.ai;
  // შარვალს მოკლე ძველ ნახატს არ ვუტოვებთ: ლოდინის მაგივრად ძველი ნახატის ფერებით გრძელ ფორმაზე გადადის
  const wait = async () => { if (!pants) throw later(); const r = await fromOld('pants'); return save({ image: r.png, ver: tplIconVer(item), how: 'template', texts: r.texts }); };
  if (!ai && keepOld) return wait();
  const graphics = g?.graphics || [];
  // ლოგოები ფოტოდან ამოჭრილი, პიქსელების გარეშე (logos.js); მათ ქვეშ პიქსელური ვერსია იშლება, როგორც წარწერისას
  const logos = ai ? await cutLogos(item.image_url, g.box, graphics, g.texts || []).catch(() => []) : [];
  const texts = [...logos, ...(g?.texts || [])];
  // პიქსელებში ფოტოს ფერები ნარჩუნდება მხოლოდ დიდი ნახატის ადგილზე; სხვაგან ყველა პატარა ლაქა ქსოვილი ხდება
  const patterns = graphics.filter(isPattern);
  const tpl = templateFor(it);
  const long = legsLong(it, g?.kind);
  const look = tpl && it.category === 'outer' && ai ? await photoLook(small, g.box, g.look).catch(() => null) : null;
  const paint = (src, photo = true) => tpl
    ? photoOnTemplate(src, tpl, texts, { colors, graphics: patterns, fur: furFor(it, g?.fur), look, long, photo }).then(r => ({ ...r, tpl: true }))
    : pixelate(src, { kind: it.category, texts, graphics: patterns, colors, photo, holes: !shoe || ['sandal', 'slide', 'heel'].includes(shoeForm(it)) });

  let r = null, how = null;
  // ერთფეროვანი ქურთუკი: ფორმას შაბლონი ხატავს, ფერები უკვე ვიცით (photoLook), ამიტომ AI-ს ნახატს აღარ ველოდებით
  if (look?.plain) { r = await paint(small).catch(() => null); if (r) how = 'photo'; }
  if (!r && (!ai || (g.found && !g.worn && g.complete))) {
    r = await paint(small).catch(() => null);
    if (r?.how === 'flood') how = 'photo'; else r = null;
  }
  if (!r && ai) {
    try { // სრული ნივთი ადამიანის გარეშე: AI ხატავს, ჩვენ ვაქცევთ პიქსელებად
      const { svg } = await api('POST', `/api/items/${item.id}/icon/redraw`, { image: small, strong: keepOld || shoe });
      r = await paint(await svgToPng(svg), false); how = 'redrawn';
    } catch (err) { if (err.code === 'rate_limited') throw err; r = null; }
  }
  if (!r && keepOld) return wait();
  if (!r && ai && shoe) throw later(); // სუსტი მოდელი ფეხსაცმელს ცუდად ხატავს: ფოტო ჩანს, ძლიერს მოგვიანებით ვცდით
  // ნივთი ადამიანს აცვია და AI-მ ვერ დახატა: ფოტოდან კანი და ფონი ნახატზე გადმოდიოდა. დროებით ერთფეროვანს ვხატავთ მის
  // ნამდვილ ფერში (how: 'full' = დაუმთავრებელი, გარდერობის გახსნისას ხელახლა ვცდით)
  if (!r && tpl && g?.look?.fabric && g.worn) {
    const plain = await photoLook(small, g.box, { ...g.look, plain: true }).catch(() => null);
    if (plain) { r = await photoOnTemplate(small, tpl, [], { colors, fur: furFor(it, g.fur), look: plain, long, photo: true }).then(x => ({ ...x, tpl: true })).catch(() => null); how = 'full'; }
  }
  if (!r) { r = await paint(small); how = r.how; }
  return save({ image: r.png, ver: r.tpl ? tplIconVer(it) : ICON_VERSION, how, texts: r.texts || [], subtype: g?.subtype || undefined });
}
