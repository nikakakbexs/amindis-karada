// ამინდის გარდერობი: API (/api/...). ცალკეა ინტერფეისისგან, რომ მომავალში მობილურმა აპმაც
// იგივე API გამოიყენოს (ავტორიზაცია: cookie ან "Authorization: Bearer <token>").
// ერთი და იგივე ფუნქცია მუშაობს ჩვეულებრივ სერვერზეც (server.js) და Vercel-ზეც (api/index.js).
import { randomBytes } from 'node:crypto';
import { cleanGarmentPhoto } from './photo.js';
import { makeIcon, ICON_VERSION } from './pixel.js';
import { templateFor, iconOnTemplate, TEMPLATE_ICON_VER } from './template.js';
import { furFor, tplIconVer } from './public/garments.js';
import { recolorSprite } from './colors.js';
import {
  q, one, hashPassword, checkPassword, createSession, userFromToken, deleteSession, rowToItem,
} from './db.js';
import { getForecast } from './weather.js';
import { aiEnabled, aiProvider, analyzeItem, combineLabelPhoto, matchSameProduct, normalizeItem, suggestOutfits, ruleOutfits, replaceInOutfit, ruleReplace, filterGarmentImages, drawGarment, BODY_VERSION } from './ai.js';
import { limit, RateLimitError } from './ratelimit.js';
import { imageSearchEnabled, findProductImages, downloadImage, fetchThumb, colorEn } from './images.js';

const MAX_BODY = 4 * 1024 * 1024; // Vercel-ის ლიმიტი 4.5MB-ია; ფოტოებს ბრაუზერი ამცირებს

class HttpError extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }

function send(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(data));
}

async function readJson(req) {
  if (req.body !== undefined) { // ზოგი პლატფორმა სხეულს უკვე კითხულობს
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body || {};
    try { return JSON.parse(String(req.body) || '{}'); } catch { throw new HttpError(400, 'bad_json'); }
  }
  let size = 0; const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw new HttpError(413, 'too_large');
    chunks.push(c);
  }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new HttpError(400, 'bad_json'); }
}

function tokenOf(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7);
  const m = (req.headers.cookie || '').match(/(?:^|;\s*)sid=([a-f0-9]+)/);
  return m ? m[1] : null;
}

async function requireUser(req) {
  const user = await userFromToken(tokenOf(req));
  if (!user) throw new HttpError(401, 'unauthorized');
  return user;
}

const isHttps = req => req.headers['x-forwarded-proto'] === 'https' || process.env.SECURE_COOKIE === '1';
const sessionCookie = (req, token, maxAge = 60 * 60 * 24 * 90) =>
  `sid=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${isHttps(req) ? '; Secure' : ''}`;

function parseImage(dataUrl) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || '');
  if (!m) throw new HttpError(400, 'bad_image');
  return { mediaType: m[1], base64: m[2] };
}

// icon_stale: ხატულა ძველი ვერსიითაა შექმნილი და ფოტო ჯერ კიდევ გვაქვს, ამიტომ თავიდან შეიქმნება
const ITEM_SELECT = `SELECT i.*, (img.item_id IS NOT NULL) AS has_image, drw.created_at AS drawing_at, ico.created_at AS icon_at, ico.ver AS icon_ver, ico.texts AS icon_texts,
  (ico.ver < ${ICON_VERSION} AND img.item_id IS NOT NULL) AS icon_stale
  FROM items i LEFT JOIN item_images img ON img.item_id = i.id
  LEFT JOIN item_drawings drw ON drw.item_id = i.id AND drw.body = ${BODY_VERSION}
  LEFT JOIN item_icons ico ON ico.item_id = i.id`;

async function getItem(userId, id) {
  if (!Number.isInteger(id)) throw new HttpError(404, 'not_found');
  const row = await one(`${ITEM_SELECT} WHERE i.id = $1 AND i.user_id = $2`, [id, userId]);
  if (!row) throw new HttpError(404, 'not_found');
  return row;
}

// ძებნა + AI-ით გაფილტვრა: ტანსაცმლის გარდა სხვა არაფერი უნდა გამოჩნდეს
const CATEGORY_EN = { top: 'top (t-shirt, shirt, sweater)', bottom: 'trousers, jeans or skirt', outer: 'jacket or coat',
  dress: 'dress', shoes: 'shoes', accessory: 'clothing accessory' };
async function findGarmentImages(info, category) {
  const found = await findProductImages({ ...info, limit: 14 });
  if (!found.candidates.length || !aiEnabled()) return { ...found, candidates: found.candidates.slice(0, 9) };
  try {
    const thumbs = await Promise.all(found.candidates.map(c => fetchThumb(c.thumb)));
    const withImg = found.candidates.map((c, i) => ({ c, img: thumbs[i] })).filter(x => x.img);
    if (!withImg.length) return { ...found, candidates: [] };
    const keep = await filterGarmentImages({ images: withImg.map(x => x.img), category: CATEGORY_EN[category] || 'clothing',
      subtype: info.subtype, color: colorEn(info.color) });
    // ჯერ ის ფოტოები, სადაც ნივთი მარტოა (მოდელის გარეშე), მერე დანარჩენი
    if (keep) {
      const order = [...keep.packshot, ...keep.keep.filter(i => !keep.packshot.includes(i))];
      return { ...found, candidates: order.map(i => ({ ...withImg[i].c, packshot: keep.packshot.includes(i) })).slice(0, 9) };
    }
  } catch (err) { console.error('image filter failed:', err.message); }
  return { ...found, candidates: found.candidates.slice(0, 9) };
}

// ---------- მარშრუტები ----------
const routes = [];
const route = (method, pattern, fn) =>
  routes.push({ method, re: new RegExp(`^${pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`), fn });

route('GET', '/api/config', () => ({ ai: aiEnabled(), provider: aiProvider(), image_search: imageSearchEnabled(), languages: ['ka'] }));

route('POST', '/api/register', async (req, res) => {
  await limit('register', { req });
  const { email, password, name } = await readJson(req);
  const e = String(email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new HttpError(400, 'bad_email');
  if (String(password || '').length < 8) throw new HttpError(400, 'short_password');
  if (!String(name || '').trim()) throw new HttpError(400, 'no_name');
  if (await one('SELECT 1 FROM users WHERE email = $1', [e])) throw new HttpError(409, 'email_taken');
  const u = await one('INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3) RETURNING id',
    [e, String(name).trim().slice(0, 60), hashPassword(password)]);
  const token = await createSession(u.id);
  res.setHeader('Set-Cookie', sessionCookie(req, token));
  return { user: await userFromToken(token), token };
});

route('POST', '/api/login', async (req, res) => {
  const { email, password } = await readJson(req);
  const e = String(email || '').trim().toLowerCase();
  await limit('login', { req });
  await limit('login_email', { req, key: e.slice(0, 120) });
  const u = await one('SELECT * FROM users WHERE email = $1', [e]);
  if (!u || !checkPassword(String(password || ''), u.password_hash)) throw new HttpError(401, 'bad_login');
  const token = await createSession(u.id);
  res.setHeader('Set-Cookie', sessionCookie(req, token));
  return { user: await userFromToken(token), token };
});

route('POST', '/api/logout', async (req, res) => {
  const t = tokenOf(req);
  if (t) await deleteSession(t);
  res.setHeader('Set-Cookie', sessionCookie(req, '', 0));
  return { ok: true };
});

route('GET', '/api/me', async req => ({ user: await requireUser(req) }));

route('GET', '/api/items', async req => {
  const u = await requireUser(req);
  const rows = await q(`${ITEM_SELECT} WHERE i.user_id = $1 ORDER BY i.created_at DESC, i.id DESC`, [u.id]);
  return { items: rows.map(rowToItem) };
});

// ფოტოს ანალიზი AI-ით (არ ინახება; მომხმარებელი ჯერ ნახავს და შეასწორებს)
route('POST', '/api/items/analyze', async req => {
  const u = await requireUser(req);
  const body = await readJson(req);
  const { image, mode } = body;
  const img = parseImage(image);
  if (!aiEnabled()) return { ai: false, item: null };
  await limit('search', { req, userId: u.id });
  try {
    const item = await analyzeItem({ imageBase64: img.base64, mediaType: img.mediaType,
      mode: mode === 'label' ? 'label' : 'photo', lang: u.lang });
    let found = { candidates: [], queries: [] };
    if (mode === 'label') {
      // ბრაუზერმა თუ შტრიხკოდი ამოიცნო, ის უფრო საიმედოა, ვიდრე AI-ს ამოკითხული
      const barcode = /^\d{8,14}$/.test(String(body.barcode || '')) ? String(body.barcode) : item.barcode;
      if (barcode) item.barcode = barcode;
      try {
        found = await findGarmentImages({ brand: item.brand, brand_domain: item.brand_domain, barcode,
          article_code: item.article_code, subtype: item.subtype, color: item.color_visible ? item.colors?.[0] : null }, item.category);
      } catch (err) { console.error('image search failed:', err.message); }
    }
    return { ai: true, item, candidates: found.candidates, queries: found.queries, image_search: imageSearchEnabled() };
  } catch (err) {
    console.error('analyze failed:', err.message);
    return { ai: true, item: null, error: 'ai_failed' };
  }
});

// ფოტოს ხელახალი ძებნა მომხმარებლის ტექსტით
// ხელახალი ძებნა: ან მომხმარებლის ტექსტით (q), ან ნივთის მონაცემებით (მაგ. ფერის შეცვლის შემდეგ)
route('POST', '/api/images/search', async req => {
  const u = await requireUser(req);
  const b = await readJson(req);
  if (!imageSearchEnabled()) return { candidates: [], image_search: false };
  await limit('search', { req, userId: u.id });
  const str = (v, n = 80) => (v ? String(v).slice(0, n) : null);
  try {
    const found = await findGarmentImages({ query: str(b.q, 150), brand: str(b.brand), brand_domain: str(b.brand_domain),
      barcode: /^\d{8,14}$/.test(String(b.barcode || '')) ? String(b.barcode) : null,
      article_code: str(b.article_code), subtype: str(b.subtype), color: str(b.color, 20) }, str(b.category, 20));
    return { ...found, image_search: true };
  } catch (err) { console.error('image search failed:', err.message); throw new HttpError(502, 'search_failed'); }
});

// ორეტაპიანი ძიების მე-2 ნაბიჯი: იარლიყით ვერ მოიძებნა -> ნივთის ფოტო + იარლიყის ინფორმაცია ერთად.
// 1) AI ფოტოსა და იარლიყს აერთიანებს და ადგენს ახალ საძიებო ფრაზებს; 2) Google Lens ეძებს თვითონ ფოტოთი.
const publicBase = req => {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (!host || /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(host) || !/^[\w.-]+(:\d+)?$/.test(host)) return null;
  return `https://${host}`;
};

route('POST', '/api/images/search-photo', async req => {
  const u = await requireUser(req);
  const b = await readJson(req);
  const img = parseImage(b.image);
  await limit('search', { req, userId: u.id });
  const lab = b.label || {};
  const str = (v, n = 80) => (v ? String(v).slice(0, n) : null);
  const label = { brand: str(lab.brand), article_code: str(lab.article_code), subtype: str(lab.subtype), material: str(lab.material),
    name: str(lab.name), brand_domain: str(lab.brand_domain), barcode: /^\d{8,14}$/.test(String(lab.barcode || '')) ? String(lab.barcode) : null };
  let combo = null;
  if (aiEnabled()) {
    try { combo = await combineLabelPhoto({ photo: img, label, lang: u.lang }); }
    catch (err) { console.error('combine failed:', err.message); }
  }
  if (!imageSearchEnabled()) return { candidates: [], queries: [], item: combo, image_search: false };
  const subtype = combo?.subtype || label.subtype;
  const color = combo?.colors?.[0] || str(lab.color, 20);
  const category = combo?.category || str(lab.category, 20);
  const queries = combo?.queries?.length ? combo.queries
    : [[label.brand, colorEn(color), subtype].filter(Boolean).join(' ')].filter(Boolean);
  // Lens-ს საჯარო ფოტოს მისამართი სჭირდება: დროებით ვინახავთ ბაზაში
  let lens_url = null;
  const base = publicBase(req);
  if (base && process.env.LENS !== '0') {
    try {
      await q(`DELETE FROM tmp_images WHERE created_at < now() - interval '1 hour'`);
      const token = randomBytes(24).toString('hex');
      await q('INSERT INTO tmp_images (token, media_type, data) VALUES ($1, $2, $3)', [token, img.mediaType, img.base64]);
      lens_url = `${base}/api/tmp/${token}`;
    } catch (err) { console.error('tmp image failed:', err.message); }
  }
  let found;
  try {
    found = await findProductImages({ queries, lens_url, brand: label.brand, brand_domain: label.brand_domain,
      article_code: label.article_code, subtype, color, limit: 20 });
  } catch (err) { console.error('photo search failed:', err.message); throw new HttpError(502, 'search_failed'); }
  // მსგავსი არ გვინდა: AI თითოეულს ადარებს მომხმარებლის ფოტოს და ტოვებს მხოლოდ ზუსტად იგივე მოდელს
  let exact = [], similar = found.candidates.slice(0, 6);
  if (found.candidates.length && aiEnabled()) {
    try {
      // დეტალების შესადარებლად დიდი ფოტო ჯობია (პატარა ესკიზი თუ ვერ ჩამოვიდა)
      const top = found.candidates.slice(0, 12);
      const thumbs = await Promise.all(top.map(async c => (await fetchThumb(c.image)) || fetchThumb(c.thumb)));
      const withImg = top.map((c, i) => ({ c, img: thumbs[i] })).filter(x => x.img);
      if (withImg.length) {
        const m = await matchSameProduct({ photo: img, images: withImg.map(x => x.img), brand: label.brand, subtype });
        // იარლიყზე ბრენდი წერია: სხვა ბრენდის ნივთი ზუსტი ვერ იქნება
        const bl = (label.brand || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const ofBrand = c => !bl || bl.length < 2 || `${c.title} ${c.source} ${c.link || ''}`.toLowerCase().replace(/[^a-z0-9]/g, '').includes(bl);
        m.same = m.same.filter(i => ofBrand(withImg[i].c));
        m.packshot = m.packshot.filter(i => m.same.includes(i));
        const order = [...m.packshot, ...m.same.filter(i => !m.packshot.includes(i))];
        exact = order.map(i => ({ ...withImg[i].c, exact: true, packshot: m.packshot.includes(i) }));
        similar = [...withImg.filter((_, i) => !m.same.includes(i)).map(x => x.c), ...found.candidates.slice(12)].slice(0, 6);
        if (b.debug === true) found.match = m;
      }
    } catch (err) { console.error('exact match failed:', err.message); }
  }
  return { candidates: exact.slice(0, 9), similar, queries: found.queries, item: combo, image_search: true,
    debug: b.debug === true ? { all: found.candidates, errors: found.errors, match: found.match } : undefined };
});

route('GET', '/api/tmp/:token', async (req, res, p) => {
  if (!/^[a-f0-9]{48}$/.test(p.token)) throw new HttpError(404, 'not_found');
  const img = await one(`SELECT media_type, data FROM tmp_images WHERE token = $1 AND created_at > now() - interval '1 hour'`, [p.token]);
  if (!img) throw new HttpError(404, 'not_found');
  res.writeHead(200, { 'Content-Type': img.media_type, 'Cache-Control': 'no-store' });
  res.end(Buffer.from(img.data, 'base64'));
});

const photoInfo = it => ({ category: CATEGORY_EN[it.category] || 'clothing', subtype: it.subtype, color: colorEn(it.colors?.[0]) });

route('POST', '/api/items', async req => {
  const u = await requireUser(req);
  const body = await readJson(req);
  const it = normalizeItem(body.item);
  if (!it.name) throw new HttpError(400, 'no_name');
  let img = null;
  if (body.image_url) { // ინტერნეტში ნაპოვნი პროდუქტის ფოტო
    try { img = await downloadImage(String(body.image_url)); }
    catch (err) {
      // ზოგი მაღაზია დიდ ფოტოს გარედან არ გასცემს: მაშინ ვიღებთ ძებნის სისტემის პატარა ასლს
      console.error('full image failed, using thumbnail:', err.message);
      if (body.image_thumb) img = await downloadImage(String(body.image_thumb)).catch(() => null);
      if (!img) throw new HttpError(422, 'image_download_failed');
    }
  } else if (body.image) img = parseImage(body.image);
  // თუ ნივთი ადამიანს აცვია, ვტოვებთ მხოლოდ ნივთს (ან ვჭრით მის საზღვრებზე)
  if (img) img = (await cleanGarmentPhoto(img, photoInfo(it))).img;
  const row = await one(`INSERT INTO items
    (user_id, source, name, brand, category, subtype, colors, material, warmth, waterproof, style, product_url)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`, [
    u.id, body.source === 'label' ? 'label' : 'photo', it.name, it.brand, it.category, it.subtype,
    JSON.stringify(it.colors), it.material, it.warmth, it.waterproof, it.style, it.product_url]);
  if (img) await q('INSERT INTO item_images (item_id, media_type, data) VALUES ($1, $2, $3)', [row.id, img.mediaType, img.base64]);
  return { item: rowToItem(await getItem(u.id, row.id)) };
});

route('PATCH', '/api/items/:id', async (req, res, p) => {
  const u = await requireUser(req);
  const old = rowToItem(await getItem(u.id, +p.id));
  const it = normalizeItem({ ...old, ...(await readJson(req)).item });
  await q(`UPDATE items SET name=$1, brand=$2, category=$3, subtype=$4, colors=$5, material=$6, warmth=$7,
    waterproof=$8, style=$9, product_url=$10 WHERE id=$11 AND user_id=$12`, [
    it.name || old.name, it.brand, it.category, it.subtype, JSON.stringify(it.colors), it.material, it.warmth,
    it.waterproof, it.style, it.product_url, +p.id, u.id]);
  // ფერი შეიცვალა: ნახატიც ახალ ფერზე გადადის (colors.js). ფოტო თუ გვაქვს, ბრაუზერი თავიდან დახატავს;
  // თუ არა, არსებულ ხატულას ვღებავთ პირდაპირ
  if (old.icon_at && JSON.stringify(old.colors || []) !== JSON.stringify(it.colors || [])) {
    if (old.has_image) await q('UPDATE item_icons SET ver = 0 WHERE item_id = $1', [+p.id]);
    else {
      try {
        const ico = await one('SELECT data FROM item_icons WHERE item_id = $1', [+p.id]);
        const data = ico && await recolorSprite(ico.data, it.colors || []);
        if (data) await q('UPDATE item_icons SET data = $2, created_at = now() WHERE item_id = $1', [+p.id, data]);
      } catch (err) { console.error('recolor failed:', it.name, err.message); }
    }
  }
  return { item: rowToItem(await getItem(u.id, +p.id)) };
});

// „სარეცხშია“ ჩართვა/გამორთვა
route('POST', '/api/items/:id/laundry', async (req, res, p) => {
  const u = await requireUser(req);
  const row = await getItem(u.id, +p.id);
  const on = (await readJson(req)).on !== false;
  await q(`UPDATE items SET laundry_at = ${on ? 'now()' : 'NULL'} WHERE id = $1 AND user_id = $2`, [row.id, u.id]);
  return { item: rowToItem(await getItem(u.id, row.id)) };
});

route('DELETE', '/api/items/:id', async (req, res, p) => {
  const u = await requireUser(req);
  const row = await getItem(u.id, +p.id);
  await q('DELETE FROM items WHERE id = $1 AND user_id = $2', [row.id, u.id]);
  return { ok: true };
});

route('GET', '/api/items/:id/image', async (req, res, p) => {
  const u = await requireUser(req);
  await getItem(u.id, +p.id);
  const img = await one('SELECT media_type, data FROM item_images WHERE item_id = $1', [+p.id]);
  if (!img) throw new HttpError(404, 'not_found');
  res.writeHead(200, { 'Content-Type': img.media_type, 'Cache-Control': 'private, max-age=86400' });
  res.end(Buffer.from(img.data, 'base64'));
  return undefined;
});

// 2D ნახატი: AI ნივთის ფოტოდან ხატავს SVG-ს (იხ. ai.js drawGarment). საჭიროა ნივთს ფოტო ჰქონდეს.
route('POST', '/api/items/:id/drawing', async (req, res, p) => {
  const u = await requireUser(req);
  const item = rowToItem(await getItem(u.id, +p.id));
  if (!item.has_image && !item.icon_at) throw new HttpError(422, 'no_photo');
  if (!aiEnabled()) throw new HttpError(503, 'no_ai');
  await limit('ai', { req, userId: u.id });
  // ნიმუში: ფოტო, ან (თუ ინტერნეტის ფოტო აღარ ინახება) პიქსელური ხატულა
  const img = await one('SELECT media_type, data FROM item_images WHERE item_id = $1', [item.id])
    || await one(`SELECT 'image/png' AS media_type, data FROM item_icons WHERE item_id = $1`, [item.id]);
  let svg;
  try { svg = await drawGarment({ image: { mediaType: img.media_type, base64: img.data }, item }); }
  catch (err) { console.error('drawing failed:', item.name, err.status || '', err.message); throw new HttpError(502, 'drawing_failed'); }
  await q(`INSERT INTO item_drawings (item_id, svg, body) VALUES ($1, $2, $3)
    ON CONFLICT (item_id) DO UPDATE SET svg = EXCLUDED.svg, body = EXCLUDED.body, created_at = now()`, [item.id, svg, BODY_VERSION]);
  return { item: rowToItem(await getItem(u.id, item.id)) };
});

// პიქსელური ხატულა: ნამდვილი ფოტოდან (pixel.js). ბრაუზერი იძახებს ნივთებზე, რომლებსაც ჯერ არ აქვთ.
route('POST', '/api/items/:id/icon', async (req, res, p) => {
  const u = await requireUser(req);
  const item = rowToItem(await getItem(u.id, +p.id));
  const tpl = templateFor(item);
  // ხატულა უკვე მზადაა: თავიდან აღარ ვხატავთ (AI-ს ტყუილად არ ვხარჯავთ)
  if (item.icon_at && item.icon_ver > 0 && !item.icon_stale && item.icon_ver >= (tpl ? tplIconVer(item) : ICON_VERSION)) return { item, how: 'cached' };
  await limit('icon', { req, userId: u.id });
  // ფოტო აღარ გვაქვს, მაგრამ ძველი ხატულა არის: შაბლონის ტიპის ნივთს ხატულიდან გადავხატავთ შაბლონზე
  if (!item.has_image && tpl && item.icon_at && !(item.icon_ver >= tplIconVer(item))) {
    const old = await one('SELECT data FROM item_icons WHERE item_id = $1', [item.id]);
    let icon;
    try { icon = await iconOnTemplate(old.data, tpl, ['top', 'outer', 'dress'].includes(item.category), { colors: item.colors || [], fur: furFor(item) }); }
    catch (err) { console.error('template icon failed:', item.name, err.message); throw new HttpError(502, 'icon_failed'); }
    await q('UPDATE item_icons SET data = $2, ver = $3, created_at = now() WHERE item_id = $1', [item.id, icon.base64, tplIconVer(item)]);
    return { item: rowToItem(await getItem(u.id, item.id)), how: 'template' };
  }
  if (!item.has_image) throw new HttpError(422, 'no_photo');
  const img = await one('SELECT media_type, data FROM item_images WHERE item_id = $1', [item.id]);
  let icon;
  try { icon = await makeIcon({ mediaType: img.media_type, base64: img.data }, item, photoInfo(item)); }
  catch (err) { console.error('pixel icon failed:', item.name, err.message); throw new HttpError(502, 'icon_failed'); }
  // AI-მ ფოტოზე სხვა სახეობის ქურთუკი დაინახა: ვინახავთ, რომ ბრაუზერმაც იგივე შაბლონი აირჩიოს
  if (icon.subtype) { await q('UPDATE items SET subtype = $2 WHERE id = $1', [item.id, icon.subtype]); item.subtype = icon.subtype; }
  await q(`INSERT INTO item_icons (item_id, data, ver, texts) VALUES ($1, $2, $3, $4)
    ON CONFLICT (item_id) DO UPDATE SET data = EXCLUDED.data, ver = EXCLUDED.ver, texts = EXCLUDED.texts, created_at = now()`,
    [item.id, icon.base64, icon.tpl ? tplIconVer(item) : ICON_VERSION, icon.texts?.length ? JSON.stringify(icon.texts) : null]);
  // ინტერნეტიდან აღებულ ფოტოს აღარ ვინახავთ: რჩება პიქსელური ხატულა და პროდუქტის ბმული.
  // მომხმარებლის საკუთარი ფოტო (source = 'photo') რჩება.
  // ვშლით მხოლოდ მაშინ, როცა ხატულა სუფთაა (ნივთი მარტო, ან AI-მ თავიდან დახატა); თორემ ფოტო რჩება და მერე ისევ ვცდით
  const good = icon.how === 'photo' || icon.how === 'redrawn';
  if (good && item.source === 'label') await q('DELETE FROM item_images WHERE item_id = $1', [item.id]);
  else if (!good) await q('UPDATE item_icons SET ver = 0 WHERE item_id = $1', [item.id]); // შემდეგ ჯერზე თავიდან ვცდით
  return { item: rowToItem(await getItem(u.id, item.id)), how: icon.how };
});

route('GET', '/api/items/:id/icon', async (req, res, p) => {
  const u = await requireUser(req);
  await getItem(u.id, +p.id);
  const d = await one('SELECT data FROM item_icons WHERE item_id = $1', [+p.id]);
  if (!d) throw new HttpError(404, 'not_found');
  res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=86400' });
  res.end(Buffer.from(d.data, 'base64'));
  return undefined;
});

route('GET', '/api/items/:id/drawing', async (req, res, p) => {
  const u = await requireUser(req);
  await getItem(u.id, +p.id);
  const d = await one('SELECT svg FROM item_drawings WHERE item_id = $1 AND body = $2', [+p.id, BODY_VERSION]);
  if (!d) throw new HttpError(404, 'not_found');
  res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'private, max-age=86400',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'", 'X-Content-Type-Options': 'nosniff' });
  res.end(d.svg);
  return undefined;
});

function coords(lat, lon) {
  lat = parseFloat(lat); lon = parseFloat(lon);
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) throw new HttpError(400, 'bad_location');
  return { lat, lon };
}

route('GET', '/api/weather', async (req, res, p, query) => {
  const u = await requireUser(req);
  const { lat, lon } = coords(query.get('lat'), query.get('lon'));
  await limit('weather', { req, userId: u.id });
  try { return await getForecast(lat, lon, query.get('tz')); }
  catch (err) { console.error('weather failed:', err.message); throw new HttpError(502, 'weather_failed'); }
});

route('POST', '/api/outfit', async req => {
  const u = await requireUser(req);
  const body = await readJson(req);
  const { lat, lon } = coords(body.lat, body.lon);
  await limit('ai', { req, userId: u.id });
  let forecast;
  try { forecast = await getForecast(lat, lon, body.tz); }
  catch { throw new HttpError(502, 'weather_failed'); }
  const day = forecast.next24;
  const occasion = String(body.occasion || 'everyday');
  const all = (await q(`${ITEM_SELECT} WHERE i.user_id = $1`, [u.id])).map(rowToItem);
  const items = all.filter(i => !i.laundry); // სარეცხში მყოფი ნივთები არ მონაწილეობს
  // სეტიდან ერთი ნივთი სარეცხშია: მხოლოდ ის იცვლება (ან, თუ შემცვლელი არ ჩანს, ახალი სეტი)
  if (body.replace != null) {
    const removed = all.find(i => i.id === +body.replace);
    if (!removed) throw new HttpError(404, 'not_found');
    const avail = items.filter(i => i.id !== removed.id);
    const keep = (Array.isArray(body.keep) ? body.keep : []).map(id => avail.find(i => i.id === +id)).filter(Boolean);
    let r;
    if (aiEnabled() && avail.length) {
      try { r = await replaceInOutfit({ items: avail, keep, removed, day, occasion, lang: u.lang }); }
      catch (err) { console.error('replace AI failed, using rules:', err.message); }
      if (r && !r.item_ids.length) r = null;
    }
    r ??= ruleReplace({ items: avail, keep, removed, day });
    return { day, outfit: { item_ids: r.item_ids, title: r.title || null, reason: r.reason || null }, replaced_only: r.replaced_only !== false, by: r.by };
  }
  if (!items.length) return { day, outfits: [], by: 'rules', hints: { empty: !all.length, all_laundry: !!all.length } };
  let result;
  if (aiEnabled()) {
    try { result = await suggestOutfits({ items, day, hours: forecast.hours, occasion, lang: u.lang }); }
    catch (err) { console.error('outfit AI failed, using rules:', err.message); }
  }
  result ??= ruleOutfits({ items, day, occasion });
  return { day, ...result };
});

// API-ის მთავარი ფუნქცია. აბრუნებს false-ს, თუ მისამართი API-ს არ ეკუთვნის.
export default async function handler(req, res) {
  const url = new URL(req.url, 'http://x');
  if (!url.pathname.startsWith('/api/')) return false;
  try {
    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = r.re.exec(url.pathname);
      if (!m) continue;
      const data = await r.fn(req, res, m.groups || {}, url.searchParams);
      if (data !== undefined) send(res, 200, data);
      return true;
    }
    throw new HttpError(404, 'not_found');
  } catch (err) {
    if (err instanceof HttpError) send(res, err.status, { error: err.code });
    else if (err instanceof RateLimitError) send(res, 429, { error: err.code, retry_after: err.retryAfter }, { 'Retry-After': String(err.retryAfter) });
    else if (err.message === 'no_database') send(res, 503, { error: 'no_database' });
    else { console.error(err); send(res, 500, { error: 'server_error' }); }
  }
  return true;
}
