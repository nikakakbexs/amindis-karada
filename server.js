// ამინდის კარადა: სერვერი. API (/api/...) ცალკეა ინტერფეისისგან, რომ მომავალში
// მობილურმა აპმაც იგივე API გამოიყენოს (ავტორიზაცია: cookie ან "Authorization: Bearer <token>").
import http from 'node:http';
import { readFile, writeFile, unlink } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import {
  db, UPLOAD_DIR, hashPassword, checkPassword, createSession, userFromToken,
  deleteSession, rowToItem,
} from './db.js';
import { getForecast } from './weather.js';
import { aiEnabled, aiProvider, analyzeItem, normalizeItem, suggestOutfits, ruleOutfits } from './ai.js';

const PORT = +process.env.PORT || 3000;
const PUBLIC = path.resolve('public');
const MAX_BODY = 8 * 1024 * 1024;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

class HttpError extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }

function send(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(JSON.stringify(data));
}

async function readJson(req) {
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

function requireUser(req) {
  const user = userFromToken(tokenOf(req));
  if (!user) throw new HttpError(401, 'unauthorized');
  return user;
}

const sessionCookie = (token, maxAge = 60 * 60 * 24 * 90) =>
  `sid=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${process.env.SECURE_COOKIE === '1' ? '; Secure' : ''}`;

function parseImage(dataUrl) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || '');
  if (!m) throw new HttpError(400, 'bad_image');
  return { mediaType: m[1], base64: m[2] };
}

function getItem(userId, id) {
  const row = db.prepare('SELECT * FROM items WHERE id = ? AND user_id = ?').get(id, userId);
  if (!row) throw new HttpError(404, 'not_found');
  return row;
}

// ---------- მარშრუტები ----------
const routes = [];
const route = (method, pattern, handler) =>
  routes.push({ method, re: new RegExp(`^${pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`), handler });

route('GET', '/api/config', () => ({ ai: aiEnabled(), provider: aiProvider(), languages: ['ka'] }));

route('POST', '/api/register', async (req, res) => {
  const { email, password, name } = await readJson(req);
  const e = String(email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new HttpError(400, 'bad_email');
  if (String(password || '').length < 8) throw new HttpError(400, 'short_password');
  if (!String(name || '').trim()) throw new HttpError(400, 'no_name');
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(e)) throw new HttpError(409, 'email_taken');
  const { lastInsertRowid } = db.prepare('INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)')
    .run(e, String(name).trim().slice(0, 60), hashPassword(password));
  const token = createSession(Number(lastInsertRowid));
  res.setHeader('Set-Cookie', sessionCookie(token));
  return { user: userFromToken(token), token };
});

route('POST', '/api/login', async (req, res) => {
  const { email, password } = await readJson(req);
  const u = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email || '').trim().toLowerCase());
  if (!u || !checkPassword(String(password || ''), u.password_hash)) throw new HttpError(401, 'bad_login');
  const token = createSession(u.id);
  res.setHeader('Set-Cookie', sessionCookie(token));
  return { user: userFromToken(token), token };
});

route('POST', '/api/logout', (req, res) => {
  const t = tokenOf(req);
  if (t) deleteSession(t);
  res.setHeader('Set-Cookie', sessionCookie('', 0));
  return { ok: true };
});

route('GET', '/api/me', req => ({ user: requireUser(req) }));

route('GET', '/api/items', req => {
  const u = requireUser(req);
  return { items: db.prepare('SELECT * FROM items WHERE user_id = ? ORDER BY created_at DESC, id DESC').all(u.id).map(rowToItem) };
});

// ფოტოს ანალიზი AI-ით (არ ინახება; მომხმარებელი ჯერ ნახავს და შეასწორებს)
route('POST', '/api/items/analyze', async req => {
  const u = requireUser(req);
  const { image, mode, note } = await readJson(req);
  const img = parseImage(image);
  if (!aiEnabled()) return { ai: false, item: null };
  try {
    const item = await analyzeItem({ imageBase64: img.base64, mediaType: img.mediaType,
      mode: mode === 'label' ? 'label' : 'photo', note: note ? String(note).slice(0, 500) : '', lang: u.lang });
    return { ai: true, item };
  } catch (err) {
    console.error('analyze failed:', err.message);
    return { ai: true, item: null, error: 'ai_failed' };
  }
});

route('POST', '/api/items', async req => {
  const u = requireUser(req);
  const body = await readJson(req);
  const it = normalizeItem(body.item);
  if (!it.name) throw new HttpError(400, 'no_name');
  let file = null;
  if (body.image) {
    const img = parseImage(body.image);
    file = `${randomBytes(12).toString('hex')}.${img.mediaType.split('/')[1]}`;
    await writeFile(path.join(UPLOAD_DIR, file), Buffer.from(img.base64, 'base64'));
  }
  const { lastInsertRowid } = db.prepare(`INSERT INTO items
    (user_id, image_file, source, name, brand, category, subtype, colors, material, warmth, waterproof, style, description, product_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    u.id, file, body.source === 'label' ? 'label' : 'photo', it.name, it.brand, it.category, it.subtype,
    JSON.stringify(it.colors), it.material, it.warmth, it.waterproof ? 1 : 0, it.style, it.description, it.product_url);
  return { item: rowToItem(getItem(u.id, Number(lastInsertRowid))) };
});

route('PATCH', '/api/items/:id', async (req, res, p) => {
  const u = requireUser(req);
  const old = rowToItem(getItem(u.id, +p.id));
  const it = normalizeItem({ ...old, ...(await readJson(req)).item });
  db.prepare(`UPDATE items SET name=?, brand=?, category=?, subtype=?, colors=?, material=?, warmth=?,
    waterproof=?, style=?, description=?, product_url=? WHERE id=? AND user_id=?`).run(
    it.name || old.name, it.brand, it.category, it.subtype, JSON.stringify(it.colors), it.material, it.warmth,
    it.waterproof ? 1 : 0, it.style, it.description, it.product_url, +p.id, u.id);
  return { item: rowToItem(getItem(u.id, +p.id)) };
});

route('DELETE', '/api/items/:id', async (req, res, p) => {
  const u = requireUser(req);
  const row = getItem(u.id, +p.id);
  db.prepare('DELETE FROM items WHERE id = ? AND user_id = ?').run(row.id, u.id);
  if (row.image_file) await unlink(path.join(UPLOAD_DIR, row.image_file)).catch(() => {});
  return { ok: true };
});

route('GET', '/api/items/:id/image', async (req, res, p) => {
  const u = requireUser(req);
  const row = getItem(u.id, +p.id);
  if (!row.image_file) throw new HttpError(404, 'not_found');
  const buf = await readFile(path.join(UPLOAD_DIR, path.basename(row.image_file)));
  res.writeHead(200, { 'Content-Type': MIME[path.extname(row.image_file)] || 'image/jpeg',
    'Cache-Control': 'private, max-age=86400' });
  res.end(buf);
});

function coords(q) {
  const lat = parseFloat(q.get('lat')), lon = parseFloat(q.get('lon'));
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) throw new HttpError(400, 'bad_location');
  return { lat, lon };
}

route('GET', '/api/weather', async (req, res, p, q) => {
  requireUser(req);
  const { lat, lon } = coords(q);
  try { return await getForecast(lat, lon); }
  catch (err) { console.error('weather failed:', err.message); throw new HttpError(502, 'weather_failed'); }
});

route('POST', '/api/outfit', async req => {
  const u = requireUser(req);
  const { lat, lon, day: dayIndex = 0, occasion = 'everyday' } = await readJson(req);
  const { lat: la, lon: lo } = coords(new URLSearchParams({ lat, lon }));
  let forecast;
  try { forecast = await getForecast(la, lo); }
  catch { throw new HttpError(502, 'weather_failed'); }
  const day = forecast.days[Math.min(2, Math.max(0, +dayIndex || 0))];
  const items = db.prepare('SELECT * FROM items WHERE user_id = ?').all(u.id).map(rowToItem);
  if (!items.length) return { day, outfits: [], by: 'rules', hints: { empty: true } };
  let result;
  if (aiEnabled()) {
    try { result = await suggestOutfits({ items, day, occasion, lang: u.lang }); }
    catch (err) { console.error('outfit AI failed, using rules:', err.message); }
  }
  result ??= ruleOutfits({ items, day, occasion });
  return { day, ...result };
});

// ---------- სერვერი ----------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) {
      for (const r of routes) {
        if (r.method !== req.method) continue;
        const m = r.re.exec(url.pathname);
        if (m) return send(res, 200, await r.handler(req, res, m.groups || {}, url.searchParams));
      }
      throw new HttpError(404, 'not_found');
    }
    // სტატიკური ფაილები
    let file = path.join(PUBLIC, path.normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, ''));
    if (!file.startsWith(PUBLIC)) throw new HttpError(403, 'forbidden');
    if (url.pathname === '/' || !path.extname(file)) file = path.join(PUBLIC, 'index.html');
    const buf = await readFile(file).catch(() => null);
    if (!buf) throw new HttpError(404, 'not_found');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(buf);
  } catch (err) {
    if (err instanceof HttpError) return send(res, err.status, { error: err.code });
    console.error(err);
    send(res, 500, { error: 'server_error' });
  }
});

server.listen(PORT, () => {
  console.log(`ამინდის კარადა: http://localhost:${PORT}  (AI: ${aiProvider() || 'გამორთულია, .env-ში გასაღები არ არის'})`);
});
