// მონაცემთა ბაზა (SQLite) და ავტორიზაცია.
// ინტერნეტში: Cloudflare D1 (worker.js გვაძლევს env.DB-ს). კომპიუტერზე: ჩვეულებრივი ფაილი ./data/gardari.db.
// ფოტოები: Cloudflare-ზე R2-ში, კომპიუტერზე ბაზაში (store.js). ცხრილები: schema.js.
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { ADDED, ADDED_INDEXES, SCHEMA } from './schema.js';
import { fixSubtype } from './public/garments.js';

let d1 = null, runAll = null, ready = null;
export const setDb = db => { d1 = db || null; };

// SQLite-ს true/false და Date არ აქვს: 1/0 და მილიწამები. $1, $2 -> ?1, ?2
const val = v => (v === undefined ? null : typeof v === 'boolean' ? +v : v instanceof Date ? v.getTime() : v);
const prep = ([text, params = []]) => [text.replace(/\$(\d+)/g, '?$1'), params.map(val)];

async function connect() {
  if (d1) {
    const db = d1;
    runAll = async list => {
      const st = list.map(x => { const [sql, params] = prep(x); return params.length ? db.prepare(sql).bind(...params) : db.prepare(sql); });
      return st.length === 1 ? [(await st[0].all()).results] : (await db.batch(st)).map(r => r.results);
    };
  } else if (process.versions?.node && !globalThis.WebSocketPair) {
    const { DatabaseSync } = await import('node:sqlite');
    const path = (await import('node:path')).default, { mkdirSync } = await import('node:fs');
    const base = process.env.DATA_DIR || path.resolve('data');
    mkdirSync(base, { recursive: true });
    const db = new DatabaseSync(path.join(base, 'gardari.db'));
    runAll = async list => {
      const run = x => { const [sql, params] = prep(x); return db.prepare(sql).all(...params); };
      if (list.length === 1) return [run(list[0])];
      db.exec('BEGIN');
      try { const out = list.map(run); db.exec('COMMIT'); return out; }
      catch (err) { db.exec('ROLLBACK'); throw err; }
    };
  } else throw new Error('no_database');
  await migrate();
}

// ცხრილები მხოლოდ მაშინ იქმნება, როცა schema.js შეიცვალა: ჩვეულებრივ ერთი მოკლე შემოწმებაა
export const schemaVersion = () => createHash('sha1').update(SCHEMA.join('\n') + ADDED.join() + ADDED_INDEXES.join()).digest('hex').slice(0, 16);
async function migrate() {
  const ver = schemaVersion();
  try {
    const [r] = await runAll([[`SELECT value FROM app_meta WHERE key = 'schema'`]]);
    if (r[0]?.value === ver) return;
  } catch (err) { if (!/no such table/i.test(err.message)) throw err; }
  await runAll(SCHEMA.map(x => [x]));
  for (const [table, col, type] of ADDED) {
    try { await runAll([[`ALTER TABLE ${table} ADD COLUMN ${col} ${type}`]]); }
    catch (err) { if (!/duplicate column/i.test(err.message)) throw err; }
  }
  await runAll([
    ...ADDED_INDEXES.map(x => [x]),
    [`CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`],
    [`INSERT INTO app_meta (key, value) VALUES ('schema', $1) ON CONFLICT (key) DO UPDATE SET value = $1`, [ver]]]);
}

// რამდენიმე ბრძანება ერთად (ან ყველა სრულდება, ან არცერთი): [[ტექსტი, პარამეტრები], ...] -> სტრიქონების მასივები
export async function batch(list) {
  ready ??= connect().catch(err => { ready = null; throw err; });
  await ready;
  return runAll(list);
}
// ერთი მოთხოვნა: აბრუნებს სტრიქონების მასივს
export const q = async (text, params) => (await batch([[text, params]]))[0];
export const one = async (text, params) => (await q(text, params))[0] || null;

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

export function checkPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false; // მხოლოდ Google-ით შემსვლელი: პაროლი არ აქვს
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hash, 'hex'));
}

export async function createSession(userId) {
  const token = randomBytes(32).toString('hex');
  await q('INSERT INTO sessions (token, user_id) VALUES ($1, $2)', [token, userId]);
  return token;
}

export async function userFromToken(token) {
  if (!token) return null;
  const u = await one(`SELECT u.id, u.email, u.name, u.lang, u.tutorial, u.figure,
    (u.password_hash <> '') AS has_password, (u.google_sub IS NOT NULL) AS google FROM sessions s
    JOIN users u ON u.id = s.user_id WHERE s.token = $1`, [token]);
  return u && { ...u, tutorial: !!u.tutorial, has_password: !!u.has_password, google: !!u.google };
}

export const deleteSession = token => q('DELETE FROM sessions WHERE token = $1', [token]);

export const LAUNDRY_DAYS = 3;

// ლოგოს სურათი სიაში არ იგზავნება (დიდია), მხოლოდ მისამართი: ბრაუზერი ერთხელ იწერს და ინახავს
const iconTexts = (r, v) => (r.icon_texts ? JSON.parse(r.icon_texts) : [])
  .map((t, i) => (t.logo ? { ...t, logo: `/api/items/${r.id}/logo/${i}?v=${v}` } : t));

export function rowToItem(r) {
  return {
    ...r,
    subtype: fixSubtype(r), // ძველი შეცდომა: შარვალი ბაზაში „shorts“-ად ჩაწერილი
    colors: JSON.parse(r.colors || '[]'),
    waterproof: !!r.waterproof, has_image: !!r.has_image, icon_stale: !!r.icon_stale,
    // სარეცხში ნივთი LAUNDRY_DAYS დღის შემდეგ თავისით ბრუნდება
    laundry: !!r.laundry_at && Date.now() - r.laundry_at < LAUNDRY_DAYS * 864e5,
    image_url: r.has_image ? `/api/items/${r.id}/image` : null,
    // ვერსია მისამართში, რომ ხელახლა დახატვისას ბრაუზერმა ძველი ქეშიდან არ აჩვენოს
    icon_url: r.icon_at ? `/api/items/${r.id}/icon?v=${r.icon_at}` : null,
    icon_texts: iconTexts(r, r.icon_at ? r.icon_at : 0),
    drawing_url: r.drawing_at ? `/api/items/${r.id}/drawing?v=${r.drawing_at}` : null,
  };
}
