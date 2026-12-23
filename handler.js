// ამინდის გარდერობი: API (/api/...). ცალკეა ინტერფეისისგან, რომ მომავალში მობილურმა აპმაც
// იგივე API გამოიყენოს (ავტორიზაცია: cookie ან "Authorization: Bearer <token>").
// ერთი და იგივე ფუნქცია მუშაობს ჩვეულებრივ სერვერზეც (server.js), და Cloudflare-ზეც (worker.js).
// ფოტოების დამუშავება (შემცირება, ამოჭრა, პიქსელური ხატულა) ბრაუზერში ხდება (public/pix/); სერვერი AI-ს ეკითხება და ინახავს.
import { randomBytes, createHmac, timingSafeEqual } from 'node:crypto';
import { ICON_VERSION, tplIconVer, templateFor, subtypeForKind, bottomFix, shoeOnTemplate } from './public/garments.js';
import { saveImage, loadImage, loadOwned, deleteImage, saveIcon, loadIcon, loadOriginalIcon, deleteItemFiles, deleteFilesOf, saveTmp, loadTmp, deleteTmp, asBase64 } from './store.js';
import {
  q, one, batch, hashPassword, checkPassword, createSession, userFromToken, deleteSession, rowToItem,
} from './db.js';
import { getForecast } from './weather.js';
import { aiEnabled, aiProvider, analyzeItem, combineLabelPhoto, matchSameProduct, normalizeItem, suggestOutfits, ruleOutfits, replaceInOutfit, ruleReplace, filterGarmentImages, drawGarment, garmentBox, drawProduct, packshotImage, BODY_VERSION } from './ai.js';
import { limit, RateLimitError } from './ratelimit.js';
import { googleEnabled, newAttempt, authUrl, exchangeCode, sealLink, openLink } from './google.js';
import { viaBrightData, viaSerper } from './search.js';
import { imageSearchEnabled, findProductImages, downloadImage, fetchThumb, colorEn } from './images.js';

const MAX_BODY = 4 * 1024 * 1024; // worker.js-იც 4MB-ს იღებს; ფოტოებს ბრაუზერი ამცირებს

// ინტერნეტში ნაპოვნი ფოტოები ბრაუზერს ჩვენი სერვერის გავლით მიდის (/api/img): მაღაზიის საიტი მომხმარებლის
// ტელეფონს პირდაპირ ვერ ხედავს. მისამართს ხელს ვაწერთ, რომ ეს „გადამცემი“ სხვა რამისთვის ვერ გამოიყენონ.
const proxySecret = () => process.env.PROXY_SECRET || 'local-dev';
const sign = u => createHmac('sha256', proxySecret()).update(u).digest('hex').slice(0, 32);
const proxied = u => (u ? `/api/img?u=${encodeURIComponent(u)}&s=${sign(u)}` : null);
const withProxy = c => ({ ...c, pimage: proxied(c.image), pthumb: proxied(c.thumb) });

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

// წარწერები და ლოგოები; ლოგოს სურათის მაგივრად ბაზიდან მხოლოდ true მოდის (rowToItem მისამართს წერს)
const ICON_TEXTS = `CASE WHEN ico.texts LIKE '%"logo"%' THEN (SELECT json_group_array(json(CASE WHEN json_type(value, '$.logo') IS NOT NULL
  THEN json_set(value, '$.logo', json('true')) ELSE value END)) FROM json_each(ico.texts)) ELSE ico.texts END`;
// icon_stale: ხატულა ძველი ვერსიითაა შექმნილი და ფოტო ჯერ კიდევ გვაქვს, ამიტომ თავიდან შეიქმნება
const ITEM_SELECT = `SELECT i.*, (img.item_id IS NOT NULL) AS has_image, drw.created_at AS drawing_at, ico.created_at AS icon_at, ico.ver AS icon_ver, ${ICON_TEXTS} AS icon_texts,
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

// მომხმარებელი და მისი ნივთ(ებ)ი ერთდროულად (ადრე ჯერ ერთი მოთხოვნა მიდიოდა ბაზაში, მერე მეორე)
const OWNER = 'i.user_id = (SELECT user_id FROM sessions WHERE token = $1)';
async function userAndItem(req, id) {
  const token = tokenOf(req);
  const [user, row] = await Promise.all([requireUser(req),
    token && Number.isInteger(id) ? one(`${ITEM_SELECT} WHERE ${OWNER} AND i.id = $2`, [token, id]) : null]);
  if (!row) throw new HttpError(404, 'not_found');
  return [user, row];
}
async function userAndItems(req, order = '') {
  const token = tokenOf(req);
  const [user, rows] = await Promise.all([requireUser(req), token ? q(`${ITEM_SELECT} WHERE ${OWNER} ${order}`, [token]) : []]);
  return [user, rows.map(rowToItem)];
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

route('GET', '/api/config', () => ({ ai: aiEnabled(), provider: aiProvider(), image_search: imageSearchEnabled(), google: googleEnabled(), languages: ['ka'] }));

const FIGURES = ['man', 'woman']; // ვის ეცმევა ტანსაცმელი საიტზე
route('POST', '/api/register', async (req, res) => {
  await limit('register', { req });
  const { email, password, name, figure } = await readJson(req);
  const e = String(email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new HttpError(400, 'bad_email');
  if (String(password || '').length < 8) throw new HttpError(400, 'short_password');
  if (!String(name || '').trim()) throw new HttpError(400, 'no_name');
  if (!FIGURES.includes(figure)) throw new HttpError(400, 'no_figure');
  if (await one('SELECT 1 FROM users WHERE email = $1', [e])) throw new HttpError(409, 'email_taken');
  const u = await one('INSERT INTO users (email, name, password_hash, tutorial, figure) VALUES ($1, $2, $3, true, $4) RETURNING id',
    [e, String(name).trim().slice(0, 60), hashPassword(password), figure]);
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

// ---------- Google-ით შესვლა (google.js) ----------
const readCookie = (req, name) => (req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${name}=([\\w.-]+)`))?.[1] || null;
const googleCookie = (req, name, value, maxAge = 600) =>
  `${name}=${value}; HttpOnly; Path=/api/auth/google; SameSite=Lax; Max-Age=${maxAge}${isHttps(req) ? '; Secure' : ''}`;
const googleRedirect = req => `${isHttps(req) ? 'https' : 'http'}://${req.headers.host}/api/auth/google/callback`;
const go = (res, to, cookies = []) => { res.writeHead(302, { Location: to, 'Cache-Control': 'no-store', 'Set-Cookie': cookies }); res.end(); };

route('GET', '/api/auth/google', (req, res) => {
  if (!googleEnabled()) return go(res, '/#/login/google_failed');
  const a = newAttempt();
  go(res, authUrl(a, googleRedirect(req)), [googleCookie(req, 'goauth', `${a.state}.${a.verifier}`)]);
});

// Google აქ აბრუნებს მომხმარებელს. შეცდომაც გვერდზე უნდა გამოჩნდეს, ამიტომ ყოველთვის საიტზე გადავდივართ
route('GET', '/api/auth/google/callback', async (req, res, _, query) => {
  const done = googleCookie(req, 'goauth', '', 0);
  try {
    if (query.get('error') === 'access_denied') return go(res, '/#/login', [done]); // თვითონ გადაიფიქრა
    const [state, verifier] = (readCookie(req, 'goauth') || '').split('.');
    if (!googleEnabled() || !state || !verifier || query.get('state') !== state || !query.get('code')) throw new Error('google: bad state');
    await limit('login', { req });
    const p = await exchangeCode({ code: query.get('code'), verifier, redirectUri: googleRedirect(req) });
    let u = await one('SELECT id FROM users WHERE google_sub = $1', [p.sub]);
    if (!u) {
      const same = await one('SELECT google_sub FROM users WHERE email = $1', [p.email]);
      if (same?.google_sub) throw new Error('google: email belongs to another google account');
      // ამ ელფოსტით პაროლიანი ანგარიში უკვე არსებობს. ელფოსტას რეგისტრაციისას არ ვამოწმებთ, ამიტომ ავტომატურად არ ვაერთებთ:
      // შეიძლება ის სხვამ შექმნა. მომხმარებელი ერთხელ პაროლით ადასტურებს (#/link).
      if (same) return go(res, '/#/link', [done, googleCookie(req, 'glink', sealLink(p))]);
      await limit('register', { req });
      u = await one(`INSERT INTO users (email, name, password_hash, tutorial, google_sub) VALUES ($1, $2, '', true, $3) RETURNING id`, [p.email, p.name, p.sub]);
    }
    go(res, '/#/today', [done, sessionCookie(req, await createSession(u.id))]);
  } catch (err) {
    if (!(err instanceof RateLimitError)) console.error('google login failed:', err.message);
    go(res, `/#/login/${err instanceof RateLimitError ? 'rate_limited' : 'google_failed'}`, [done]);
  }
});

const pendingLink = req => { const p = openLink(readCookie(req, 'glink')); if (!p) throw new HttpError(400, 'link_expired'); return p; };
route('GET', '/api/auth/google/link', req => { const p = pendingLink(req); return { email: p.email, can_reset: p.owns }; });
// password: ვაერთებთ. forgot: Google-მა ელფოსტის პატრონობა დაადასტურა, ამიტომ ძველი პაროლი და ყველა შესვლა უქმდება
route('POST', '/api/auth/google/link', async (req, res) => {
  const p = pendingLink(req), { password, forgot } = await readJson(req);
  await limit('login', { req });
  await limit('login_email', { req, key: p.email.slice(0, 120) });
  const u = await one('SELECT id, password_hash FROM users WHERE email = $1 AND google_sub IS NULL', [p.email]);
  if (!u) throw new HttpError(400, 'link_expired');
  if (forgot === true && p.owns) {
    await batch([['DELETE FROM sessions WHERE user_id = $1', [u.id]],
      [`UPDATE users SET google_sub = $2, password_hash = '' WHERE id = $1`, [u.id, p.sub]]]);
  } else {
    if (!checkPassword(String(password || ''), u.password_hash)) throw new HttpError(403, 'bad_password');
    await q('UPDATE users SET google_sub = $2 WHERE id = $1', [u.id, p.sub]);
  }
  const token = await createSession(u.id);
  res.setHeader('Set-Cookie', [sessionCookie(req, token), googleCookie(req, 'glink', '', 0)]);
  return { user: await userFromToken(token) };
});

// ანგარიშის სამუდამო წაშლა. პაროლს ვეკითხებით, რომ ღიად დარჩენილი ტელეფონიდან სხვამ ვერ წაშალოს.
// ჯერ ფოტოები იშლება, მერე ბაზა: თუ შუაში რამე შეფერხდა, ანგარიში რჩება და წაშლა თავიდან შეიძლება.
route('POST', '/api/account/delete', async (req, res) => {
  const u = await requireUser(req);
  const { password, email } = await readJson(req);
  await limit('login', { req });
  await limit('login_email', { req, key: u.email.slice(0, 120) });
  const row = await one('SELECT password_hash FROM users WHERE id = $1', [u.id]);
  if (!row) throw new HttpError(401, 'unauthorized');
  // მხოლოდ Google-ით შემსვლელს პაროლი არ აქვს: დასადასტურებლად თავის ელფოსტას წერს
  if (row.password_hash) { if (!checkPassword(String(password || ''), row.password_hash)) throw new HttpError(403, 'bad_password'); }
  else if (String(email || '').trim().toLowerCase() !== u.email) throw new HttpError(403, 'bad_confirm_email');
  await deleteFilesOf((await q('SELECT id FROM items WHERE user_id = $1', [u.id])).map(r => r.id));
  await batch([ // ნივთები და სესიები მომხმარებელთან ერთად იშლება (ON DELETE CASCADE)
    ['DELETE FROM users WHERE id = $1', [u.id]],
    ['DELETE FROM rate_events WHERE key IN ($1, $2)', [`u:${u.id}`, `k:${u.email.slice(0, 120)}`]]]);
  res.setHeader('Set-Cookie', sessionCookie(req, '', 0));
  return { ok: true };
});

route('GET', '/api/me', async req => ({ user: await requireUser(req) }));

route('POST', '/api/figure', async req => {
  const u = await requireUser(req), { figure } = await readJson(req);
  if (!FIGURES.includes(figure)) throw new HttpError(400, 'no_figure');
  await q('UPDATE users SET figure = $2 WHERE id = $1', [u.id, figure]);
  return { user: { ...u, figure } };
});

// ტუტორიალის სატესტო მაისური დროებითია: იშლება ტუტორიალის ბოლოს, გამოტოვებისას ან თავიდან დაწყებისას
async function dropTutorialItems(userId) {
  const rows = await q(`DELETE FROM items WHERE user_id = $1 AND source = 'tutorial' RETURNING id`, [userId]);
  for (const r of rows) await deleteItemFiles(r.id).catch(err => console.error('delete files failed:', err.message));
}
// active: true = თავიდან ნახვა, false = დასრულდა ან გამოტოვა
route('POST', '/api/tutorial', async req => {
  const u = await requireUser(req);
  const active = (await readJson(req)).active === true;
  await dropTutorialItems(u.id);
  await q('UPDATE users SET tutorial = $2 WHERE id = $1', [u.id, active]);
  return { user: { ...u, tutorial: active } };
});

route('GET', '/api/items', async req => {
  const [, items] = await userAndItems(req, 'ORDER BY i.created_at DESC, i.id DESC');
  return { items };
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
    return { ai: true, item, candidates: found.candidates.map(withProxy), queries: found.queries, image_search: imageSearchEnabled() };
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
    return { ...found, candidates: found.candidates.map(withProxy), image_search: true };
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
  let lens_url = null, tmpToken = null;
  const base = publicBase(req);
  if (base && process.env.LENS !== '0') {
    try {
      tmpToken = randomBytes(24).toString('hex');
      await saveTmp(tmpToken, img);
      lens_url = `${base}/api/tmp/${tmpToken}`;
    } catch (err) { console.error('tmp image failed:', err.message); }
  }
  let found;
  try {
    found = await findProductImages({ queries, lens_url, brand: label.brand, brand_domain: label.brand_domain,
      article_code: label.article_code, subtype, color, limit: 20 });
  } catch (err) { console.error('photo search failed:', err.message); throw new HttpError(502, 'search_failed'); }
  finally { if (tmpToken) await deleteTmp(tmpToken).catch(() => {}); } // Lens-მა ფოტო უკვე ნახა
  // მსგავსი არ გვინდა: AI თითოეულს ადარებს მომხმარებლის ფოტოს და ტოვებს მხოლოდ ზუსტად იგივე მოდელს
  let exact = [], similar = found.candidates.slice(0, 6);
  if (found.candidates.length && aiEnabled()) {
    try {
      // დეტალების შესადარებლად დიდი ფოტო ჯობია (პატარა ესკიზი თუ ვერ ჩამოვიდა)
      // იარლიყზე ბრენდი წერია: სხვა ბრენდის ნივთი ზუსტი ვერ იქნება, ამიტომ AI-ს (ფასიანია) აღარ ვაჩვენებთ
      const bl = (label.brand || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const ofBrand = c => !bl || bl.length < 2 || `${c.title} ${c.source} ${c.link || ''}`.toLowerCase().replace(/[^a-z0-9]/g, '').includes(bl);
      const top = found.candidates.filter(ofBrand).slice(0, 12);
      const thumbs = await Promise.all(top.map(async c => (await fetchThumb(c.image)) || fetchThumb(c.thumb)));
      const withImg = top.map((c, i) => ({ c, img: thumbs[i] })).filter(x => x.img);
      if (withImg.length) {
        const trace = [], t0 = Date.now(); // debug: „ფიქრის“ დონის შესადარებლად
        const m = await matchSameProduct({ photo: img, images: withImg.map(x => x.img), brand: label.brand, subtype, think: b.debug === true && b.think === 'LOW' ? 'LOW' : null, trace });
        const order = [...m.packshot, ...m.same.filter(i => !m.packshot.includes(i))];
        exact = order.map(i => ({ ...withImg[i].c, exact: true, packshot: m.packshot.includes(i) }));
        const same = new Set(m.same.map(i => withImg[i].c)), noPhoto = new Set(top.filter((_, i) => !thumbs[i]));
        similar = found.candidates.filter(c => !same.has(c) && !noPhoto.has(c)).slice(0, 6);
        if (b.debug === true) found.match = { ...m, trace, ms: Date.now() - t0, n: withImg.length };
      }
    } catch (err) { console.error('exact match failed:', err.message); }
  }
  return { candidates: exact.slice(0, 9).map(withProxy), similar: similar.map(withProxy), queries: found.queries, item: combo, image_search: true,
    debug: b.debug === true ? { all: found.candidates, errors: found.errors, match: found.match } : undefined };
});

// დროებითი: Bright Data-სა და Serper-ის შედარება (მხოლოდ სატესტო ანგარიშისთვის). შედარების შემდეგ იშლება.
route('POST', '/api/search-compare', async req => {
  const u = await requireUser(req);
  if (u.id !== 3) throw new HttpError(404, 'not_found');
  await limit('search', { req, userId: u.id });
  const b = await readJson(req);
  const kind = b.kind === 'pages' ? 'pages' : 'images', text = String(b.q || '').slice(0, 150);
  const run = async fn => { const t = Date.now(); try { return { data: await fn(), ms: Date.now() - t }; } catch (err) { return { error: err.message, ms: Date.now() - t }; } };
  const [bd, sp] = await Promise.all([b.bd === false ? null : run(() => viaBrightData(kind, text)), b.serper === false ? null : run(() => viaSerper(kind, text))]);
  return { key: !!process.env.BRIGHTDATA_API_KEY, bd, serper: sp, usage: await q('SELECT * FROM search_usage') };
});

route('GET', '/api/tmp/:token', async (req, res, p) => {
  if (!/^[a-f0-9]{48}$/.test(p.token)) throw new HttpError(404, 'not_found');
  const img = await loadTmp(p.token);
  if (!img) throw new HttpError(404, 'not_found');
  res.writeHead(200, { 'Content-Type': img.mediaType, 'Cache-Control': 'no-store' });
  res.end(img.bytes);
});

// „გადამცემი“: ინტერნეტში ნაპოვნ ფოტოს სერვერი იწერს და ბრაუზერს უგზავნის (მხოლოდ ჩვენი ხელმოწერილი მისამართები)
route('GET', '/api/img', async (req, res, p, query) => {
  await requireUser(req);
  const u = String(query.get('u') || ''), s = String(query.get('s') || '');
  const want = Buffer.from(sign(u)), got = Buffer.from(s);
  if (!u || want.length !== got.length || !timingSafeEqual(want, got)) throw new HttpError(403, 'bad_signature');
  let img;
  try { img = await downloadImage(u); }
  catch (err) { console.error('proxy image failed:', err.message); throw new HttpError(502, 'image_download_failed'); }
  res.writeHead(200, { 'Content-Type': img.mediaType, 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
  res.end(Buffer.from(img.base64, 'base64'));
});

// ნივთის ფოტოს შემოწმება შენახვამდე: აცვია ადამიანს? სად არის ნივთი? (ჭრის ბრაუზერი, public/pix/photo.js)
route('POST', '/api/photo/check', async req => {
  const u = await requireUser(req);
  const b = await readJson(req);
  const img = parseImage(b.image);
  if (!aiEnabled()) return { ai: false };
  await limit('icon', { req, userId: u.id });
  const info = photoInfo({ category: String(b.category || ''), subtype: b.subtype ? String(b.subtype).slice(0, 80) : null,
    colors: Array.isArray(b.colors) ? b.colors.map(String) : [] });
  try {
    const g = await garmentBox({ image: img, ...info });
    // ნივთი მარტოა: სრულ პასუხს ვაბრუნებთ, რომ ხატულის დახატვისას AI-ს იგივე ფოტოზე მეორედ აღარ ვკითხოთ
    if (!g.found || !g.worn) return { ai: true, ...g };
    const ps = await packshotImage({ image: img, ...info });
    return { ai: true, found: true, worn: true, box: g.box,
      packshot: ps ? `data:${ps.mediaType};base64,${ps.base64}` : null };
  } catch (err) { console.error('photo check failed:', err.message); return { ai: true, failed: true }; }
});

const photoInfo = it => ({ category: CATEGORY_EN[it.category] || 'clothing', subtype: it.subtype, color: colorEn(it.colors?.[0]) });

route('POST', '/api/items', async req => {
  const u = await requireUser(req);
  const body = await readJson(req);
  const it = normalizeItem(body.item);
  if (!it.name) throw new HttpError(400, 'no_name');
  // ფოტო ბრაუზერმა უკვე მოამზადა (შემცირება, ამოჭრა: public/pix/photo.js)
  const img = body.image ? parseImage(body.image) : null;
  const source = ['label', 'tutorial'].includes(body.source) ? body.source : 'photo';
  if (source === 'tutorial') await dropTutorialItems(u.id);
  const row = await one(`INSERT INTO items
    (user_id, source, name, brand, category, subtype, colors, material, warmth, waterproof, style, product_url)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`, [
    u.id, source, it.name, it.brand, it.category, it.subtype,
    JSON.stringify(it.colors), it.material, it.warmth, it.waterproof, it.style, it.product_url]);
  if (img) await saveImage(row.id, img);
  return { item: rowToItem(await getItem(u.id, row.id)) };
});

route('PATCH', '/api/items/:id', async (req, res, p) => {
  const [u, row] = await userAndItem(req, +p.id);
  const old = rowToItem(row);
  const it = normalizeItem({ ...old, ...(await readJson(req)).item });
  await q(`UPDATE items SET name=$1, brand=$2, category=$3, subtype=$4, colors=$5, material=$6, warmth=$7,
    waterproof=$8, style=$9, product_url=$10 WHERE id=$11 AND user_id=$12`, [
    it.name || old.name, it.brand, it.category, it.subtype, JSON.stringify(it.colors), it.material, it.warmth,
    it.waterproof, it.style, it.product_url, +p.id, u.id]);
  // ფერი შეიცვალა: ნახატიც ახალ ფერზე გადადის. ბრაუზერი თავიდან დახატავს ფოტოდან, ან (ფოტოს გარეშე)
  // არსებულ ხატულას გადაღებავს (public/pix/icon.js)
  if (old.icon_at && JSON.stringify(old.colors || []) !== JSON.stringify(it.colors || []))
    await q('UPDATE item_icons SET ver = 0 WHERE item_id = $1', [+p.id]);
  return { item: rowToItem(await getItem(u.id, +p.id)) };
});

// „სარეცხშია“ ჩართვა/გამორთვა
route('POST', '/api/items/:id/laundry', async (req, res, p) => {
  const [u, row] = await userAndItem(req, +p.id);
  const on = (await readJson(req)).on !== false;
  await q('UPDATE items SET laundry_at = $3 WHERE id = $1 AND user_id = $2', [row.id, u.id, on ? Date.now() : null]);
  return { item: rowToItem(await getItem(u.id, row.id)) };
});

route('DELETE', '/api/items/:id', async (req, res, p) => {
  const [u, row] = await userAndItem(req, +p.id);
  await q('DELETE FROM items WHERE id = $1 AND user_id = $2', [row.id, u.id]);
  await deleteItemFiles(row.id).catch(err => console.error('delete files failed:', err.message));
  return { ok: true };
});

// ნივთის ფოტო არასოდეს იცვლება, ხატულას და ლოგოს მისამართში ვერსია აქვს (?v=): ბრაუზერი ერთხელ იწერს და ინახავს
const FOREVER = 'private, max-age=31536000, immutable';
async function ownedFile(req, kind, id) {
  const token = tokenOf(req);
  if (!Number.isInteger(id)) throw new HttpError(404, 'not_found');
  const r = token && await loadOwned(kind, token, id);
  if (!r) throw new HttpError(401, 'unauthorized');
  if (!r.file) throw new HttpError(404, 'not_found');
  return r.file;
}

route('GET', '/api/items/:id/image', async (req, res, p) => {
  const img = await ownedFile(req, 'image', +p.id);
  res.writeHead(200, { 'Content-Type': img.mediaType, 'Cache-Control': FOREVER });
  res.end(img.bytes);
  return undefined;
});

// 2D ნახატი: AI ნივთის ფოტოდან ხატავს SVG-ს (იხ. ai.js drawGarment). საჭიროა ნივთს ფოტო ჰქონდეს.
route('POST', '/api/items/:id/drawing', async (req, res, p) => {
  const [u, row] = await userAndItem(req, +p.id);
  const item = rowToItem(row);
  if (!item.has_image && !item.icon_at) throw new HttpError(422, 'no_photo');
  if (!aiEnabled()) throw new HttpError(503, 'no_ai');
  await limit('ai', { req, userId: u.id });
  // ნიმუში: ფოტო, ან (თუ ინტერნეტის ფოტო აღარ ინახება) პიქსელური ხატულა
  const img = asBase64(await loadImage(item.id) || await loadIcon(item.id));
  if (!img) throw new HttpError(422, 'no_photo');
  let svg;
  try { svg = await drawGarment({ image: img, item }); }
  catch (err) { console.error('drawing failed:', item.name, err.status || '', err.message); throw new HttpError(502, 'drawing_failed'); }
  await q(`INSERT INTO item_drawings (item_id, svg, body) VALUES ($1, $2, $3)
    ON CONFLICT (item_id) DO UPDATE SET svg = EXCLUDED.svg, body = EXCLUDED.body, created_at = EXCLUDED.created_at`, [item.id, svg, BODY_VERSION]);
  return { item: rowToItem(await getItem(u.id, item.id)) };
});

// პიქსელური ხატულა: ბრაუზერი ხატავს (public/pix/icon.js), სერვერი AI-ს ეკითხება და მზა PNG-ს ინახავს.
// 1) ფოტოს შემოწმება: ნივთი მარტოა? წარწერები, ნახატები, ბეწვი, ქურთუკის/ზედას სახეობა
route('POST', '/api/items/:id/icon/check', async (req, res, p) => {
  const [u, row] = await userAndItem(req, +p.id);
  const item = rowToItem(row);
  const b = await readJson(req);
  if (!aiEnabled()) return { ai: false };
  let g;
  if (b.known) g = { ...b.known, kind: String(b.known.kind || '') }; // AI-მ ეს ფოტო უკვე ნახა (/api/photo/check)
  else {
    const img = parseImage(b.image);
    await limit('icon', { req, userId: u.id });
    try { g = await garmentBox({ image: img, ...photoInfo(item) }); }
    catch (err) { console.error('garment check failed:', err.message); return { ai: false }; }
  }
  // AI-მ ფოტოზე სხვა სახეობის ქურთუკი დაინახა (მაგ. სახელით „ზამთრის ქურთუკი“, ფოტოზე პარკაა): ვინახავთ
  let subtype = subtypeForKind(item, g.kind, g.hood, g.hem), name;
  if (subtype) await q('UPDATE items SET subtype = $2 WHERE id = $1', [item.id, subtype]);
  // ქვედა: AI-მ ფოტოზე გრძელი შარვალი დაინახა, ნივთი კი შორტად იყო ჩაწერილი (ან პირიქით)
  const fix = bottomFix(item, g.kind, g.hem);
  if (fix) { ({ subtype, name } = fix); await q('UPDATE items SET subtype = $2, name = $3 WHERE id = $1', [item.id, subtype, name || item.name]); }
  return { ai: true, found: g.found, worn: g.worn, complete: g.complete, fur: g.fur, look: g.look, texts: g.texts, graphics: g.graphics, box: g.box, kind: g.kind, side: g.side, subtype, name };
});

// 2) ნივთი ადამიანს აცვია ან ბოლომდე არ ჩანს: AI ხატავს სრულ ნივთს (SVG), ბრაუზერი აქცევს პიქსელებად
route('POST', '/api/items/:id/icon/redraw', async (req, res, p) => {
  const [u, row] = await userAndItem(req, +p.id);
  const item = rowToItem(row);
  const b = await readJson(req), img = parseImage(b.image);
  if (!aiEnabled()) throw new HttpError(503, 'no_ai');
  await limit('icon', { req, userId: u.id });
  const tries = [];
  try { return { svg: await drawProduct({ image: img, item, strongOnly: b.strong === true, trace: tries }), tries }; }
  catch (err) { console.error('product redraw failed:', item.name, err.message, tries.join(' ')); throw Object.assign(new HttpError(502, 'icon_failed'), { tries }); }
});

// 3) მზა ხატულის შენახვა. how: photo | redrawn (სუფთაა) | full | flood | template | recolor
route('PUT', '/api/items/:id/icon', async (req, res, p) => {
  const [u, row] = await userAndItem(req, +p.id);
  const item = rowToItem(row);
  const b = await readJson(req);
  const ver = Number.isInteger(b.ver) && b.ver >= 0 && b.ver <= 100 ? b.ver : 0;
  if (b.keep) {
    if (!item.icon_at) throw new HttpError(404, 'not_found');
    await q('UPDATE item_icons SET ver = $2 WHERE item_id = $1', [item.id, ver]);
    return { item: rowToItem(await getItem(u.id, item.id)) };
  }
  const img = parseImage(b.image);
  if (img.mediaType !== 'image/png' || img.base64.length > 1.5e6) throw new HttpError(400, 'bad_image');
  const num = v => Math.min(1, Math.max(0, +v || 0));
  // წარწერები (მკაფიო შრიფტით) და ლოგოები (ფოტოდან ამოჭრილი პატარა PNG, pix/logos.js)
  const isLogo = t => typeof t.logo === 'string' && t.logo.length < 120000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(t.logo);
  const all = (Array.isArray(b.texts) ? b.texts : []).filter(t => t && typeof t === 'object');
  const texts = [
    ...all.filter(isLogo).slice(0, 4).map(t => ({ logo: t.logo, x: num(t.x), y: num(t.y), w: num(t.w), h: num(t.h) })),
    ...all.filter(t => typeof t.text === 'string' && t.text).slice(0, 12)
      .map(t => ({ text: t.text.slice(0, 60), x: num(t.x), y: num(t.y), w: num(t.w), h: num(t.h),
        color: /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : '#ffffff' })),
  ];
  const how = String(b.how || '');
  const good = ['photo', 'redrawn', 'template', 'recolor'].includes(how);
  // ფოტოდან დახატული, მაგრამ არასუფთა (ადამიანზე ჩაცმული, AI-მ ვერ გადახატა): შემდეგ ჯერზე თავიდან ვცდით
  await saveIcon(item.id, img, { ver: good || !item.has_image ? ver : 0, texts });
  // ინტერნეტიდან აღებულ ფოტოს აღარ ვინახავთ: რჩება პიქსელური ხატულა და პროდუქტის ბმული.
  // მომხმარებლის საკუთარი ფოტო (source = 'photo') რჩება.
  if (item.has_image && (how === 'photo' || how === 'redrawn') && item.source === 'label') await deleteImage(item.id);
  return { item: rowToItem(await getItem(u.id, item.id)), how };
});

// ფეხსაცმელი ერთი დღე საერთო ფორმებზე იხატებოდა (2026-12-22/23): ძველი, ნამდვილი ფორმის ნახატი ბაზის გაყინულ ასლშია (Neon,
// 2026-12-22 დილა, მხოლოდ იკითხება). ვაბრუნებთ მხოლოდ მფლობელის ნივთს. dry: მხოლოდ ვამოწმებთ, არის თუ არა
route('POST', '/api/items/:id/icon/original', async (req, res, p) => {
  const [u, row] = await userAndItem(req, +p.id);
  const item = rowToItem(row), { dry } = await readJson(req);
  if (!dry && !shoeOnTemplate(item)) throw new HttpError(400, 'bad_item');
  await limit('icon', { req, userId: u.id });
  const old = await loadOriginalIcon(item.id, item.category).catch(err => { console.error('original icon failed:', err.message); throw new HttpError(502, 'icon_failed'); });
  if (dry) return { found: !!old };
  if (!old) throw new HttpError(404, 'not_found');
  await saveIcon(item.id, { mediaType: 'image/png', base64: old.data }, { ver: ICON_VERSION, texts: old.texts });
  return { item: rowToItem(await getItem(u.id, item.id)) };
});

route('GET', '/api/items/:id/icon', async (req, res, p) => {
  const d = await ownedFile(req, 'icon', +p.id);
  res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': FOREVER });
  res.end(d.bytes);
  return undefined;
});

// ლოგო ხატულაზე (ფოტოდან ამოჭრილი PNG, pix/logos.js): n = რიგითი ნომერი icon_texts-ში
route('GET', '/api/items/:id/logo/:n', async (req, res, p) => {
  const token = tokenOf(req), id = +p.id, n = +p.n;
  if (!token) throw new HttpError(401, 'unauthorized');
  if (!Number.isInteger(id) || !Number.isInteger(n)) throw new HttpError(404, 'not_found');
  const r = await one(`SELECT json_extract(ico.texts, '$[' || CAST($3 AS INTEGER) || '].logo') AS logo FROM item_icons ico JOIN items i ON i.id = ico.item_id
    WHERE ${OWNER} AND i.id = $2`, [token, id, n]);
  const m = /^data:image\/png;base64,(.+)$/.exec(r?.logo || '');
  if (!m) throw new HttpError(404, 'not_found');
  res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': FOREVER });
  res.end(Buffer.from(m[1], 'base64'));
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

// ამინდი და ლიმიტის შემოწმება ერთდროულად მიდის
const forecastFor = (lat, lon, tz, allowed) => getForecast(lat, lon, tz, allowed).catch(err => {
  if (err instanceof RateLimitError) throw err;
  console.error('weather failed:', err.message);
  throw new HttpError(502, 'weather_failed');
});

route('GET', '/api/weather', async (req, res, p, query) => {
  const u = await requireUser(req);
  const { lat, lon } = coords(query.get('lat'), query.get('lon'));
  const allowed = limit('weather', { req, userId: u.id });
  const [forecast] = await Promise.all([forecastFor(lat, lon, query.get('tz'), allowed), allowed]);
  return forecast;
});

route('POST', '/api/outfit', async req => {
  const [u, all] = await userAndItems(req);
  const body = await readJson(req);
  const { lat, lon } = coords(body.lat, body.lon);
  const allowed = limit('ai', { req, userId: u.id });
  const [forecast] = await Promise.all([forecastFor(lat, lon, body.tz, allowed), allowed]);
  const day = forecast.next24;
  const occasion = String(body.occasion || 'everyday');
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
    if (err instanceof HttpError) send(res, err.status, { error: err.code, tries: err.tries });
    else if (err instanceof RateLimitError) send(res, 429, { error: err.code, retry_after: err.retryAfter }, { 'Retry-After': String(err.retryAfter) });
    else if (err.message === 'no_database') send(res, 503, { error: 'no_database' });
    else { console.error(err); send(res, 500, { error: 'server_error' }); }
  }
  return true;
}
