// მონაცემთა ბაზა (PostgreSQL) და ავტორიზაცია.
// ინტერნეტში (Cloudflare): DATABASE_URL -> Neon Postgres.
// კომპიუტერზე DATABASE_URL-ის გარეშე: ჩაშენებული Postgres (PGlite) ფაილში ./data/pg.
// ფოტოები: Cloudflare-ზე R2-ში, სხვაგან ბაზაში (store.js).
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';

let queryFn = null;
let ready = null;

async function connect() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) {
    const { neon } = await import('@neondatabase/serverless');
    const sql = neon(url);
    queryFn = (text, params = []) => sql.query(text, params);
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    const path = (await import('node:path')).default, { mkdirSync } = await import('node:fs');
    const base = process.env.DATA_DIR || path.resolve('data');
    mkdirSync(base, { recursive: true });
    const dir = path.join(base, 'pg');
    const pg = new PGlite(dir);
    queryFn = async (text, params = []) => (await pg.query(text, params)).rows;
  }
  await migrate();
}

// სქემა (ცხრილები) მხოლოდ მაშინ ეშვება, როცა შეიცვალა. ადრე ყოველ „ცივ“ გაშვებაზე ~25 ბრძანება
// სათითაოდ მიდიოდა ბაზაში და პირველი მოთხოვნა 2+ წამი იტვირთებოდა; ახლა ერთი მოკლე შემოწმებაა.
const SCHEMA_VER = () => createHash('sha1').update(SCHEMA.join('\n')).digest('hex').slice(0, 16);
async function migrate() {
  const ver = SCHEMA_VER();
  try {
    const r = await queryFn(`SELECT value FROM app_meta WHERE key = 'schema'`);
    if (r[0]?.value === ver) return;
  } catch { /* ცხრილი ჯერ არ არსებობს */ }
  for (const stmt of SCHEMA) await queryFn(stmt);
  await queryFn(`CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
  await queryFn(`INSERT INTO app_meta (key, value) VALUES ('schema', $1) ON CONFLICT (key) DO UPDATE SET value = $1`, [ver]);
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    lang TEXT NOT NULL DEFAULT 'ka',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS items (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source TEXT NOT NULL,              -- 'label' (იარლიყი), 'photo' (ფოტო) ან 'tutorial' (ტუტორიალის სატესტო მაისური)
    name TEXT NOT NULL,
    brand TEXT,
    category TEXT NOT NULL,            -- top, bottom, outer, dress, shoes, accessory
    subtype TEXT,
    colors TEXT NOT NULL DEFAULT '[]',
    material TEXT,
    warmth INTEGER NOT NULL DEFAULT 3, -- 1 (ძალიან თხელი) .. 5 (ძალიან თბილი)
    waterproof BOOLEAN NOT NULL DEFAULT false,
    style TEXT,                        -- casual, smart, sport, formal
    product_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS item_images (
    item_id INTEGER PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
    media_type TEXT NOT NULL,
    data TEXT NOT NULL)`,               // base64
  // ნივთის 2D ნახატი (SVG), AI-ით დახატული ფოტოდან
  `CREATE TABLE IF NOT EXISTS item_drawings (
    item_id INTEGER PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
    svg TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `ALTER TABLE item_drawings ADD COLUMN IF NOT EXISTS body INTEGER NOT NULL DEFAULT 1`,
  // ნივთის პიქსელური ხატულა (PNG), ნამდვილი ფოტოდან (pixel.js)
  `CREATE TABLE IF NOT EXISTS item_icons (
    item_id INTEGER PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
    data TEXT NOT NULL,
    ver INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  // წარწერები ნივთზე (JSON [{text, x, y, w, h, color}], ადგილი ხატულის 0..1 ნაწილებში): ბრაუზერი წერს ხატულაზე
  `ALTER TABLE item_icons ADD COLUMN IF NOT EXISTS texts TEXT`,
  // დროებითი ფოტო Google Lens-ით ძიებისთვის (საჯარო მისამართი შემთხვევითი ტოკენით, 1 საათში იშლება)
  `CREATE TABLE IF NOT EXISTS tmp_images (
    token TEXT PRIMARY KEY,
    media_type TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  // სატესტო გარდერობი მოიხსნა (2026-12-10): ძველი სატესტო ნივთები იშლება, მომხმარებლის ნივთები რჩება
  `DELETE FROM items WHERE source = 'sample'`,
  // „სარეცხშია“: ნივთი დროებით ხელმისაწვდომი არ არის (ჩაცმულობის შერჩევაში არ მონაწილეობს, სანამ არ დააბრუნებენ)
  `ALTER TABLE items ADD COLUMN IF NOT EXISTS laundry_at TIMESTAMPTZ`,
  // ნივთის აღწერა მოიხსნა (2026-12-17)
  `ALTER TABLE items DROP COLUMN IF EXISTS description`,
  // მოთხოვნების მრიცხველი (ratelimit.js): ვინ, რა ტიპის და როდის. 2 დღეზე ძველი იშლება.
  `CREATE TABLE IF NOT EXISTS rate_events (
    id BIGSERIAL PRIMARY KEY,
    bucket TEXT NOT NULL,
    key TEXT NOT NULL,
    at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS rate_events_key ON rate_events (bucket, key, at)`,
  `CREATE INDEX IF NOT EXISTS rate_events_at ON rate_events (bucket, at)`,
  // ტუტორიალი: true = მომხმარებელმა ჯერ არ გაიარა (ახალი ანგარიში). ძველ მომხმარებლებს არ ვაწუხებთ
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS tutorial BOOLEAN NOT NULL DEFAULT false`,
  // გარდერობის სია მომხმარებლით იძებნება
  `CREATE INDEX IF NOT EXISTS items_user ON items (user_id)`,
  // ამინდის ქეში (weather.js): MET Norway-ს პასუხი თითო ადგილზე, Expires-მდე
  `CREATE TABLE IF NOT EXISTS weather_cache (
    key TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    last_modified TEXT,
    expires TIMESTAMPTZ NOT NULL)`,
];

// ყველა მოთხოვნა: აბრუნებს სტრიქონების მასივს
export async function q(text, params) {
  ready ??= connect().catch(err => { ready = null; throw err; });
  await ready;
  return queryFn(text, params);
}
export const one = async (text, params) => (await q(text, params))[0] || null;

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

export function checkPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hash, 'hex'));
}

export async function createSession(userId) {
  const token = randomBytes(32).toString('hex');
  await q('INSERT INTO sessions (token, user_id) VALUES ($1, $2)', [token, userId]);
  return token;
}

export async function userFromToken(token) {
  if (!token) return null;
  return one(`SELECT u.id, u.email, u.name, u.lang, u.tutorial FROM sessions s
    JOIN users u ON u.id = s.user_id WHERE s.token = $1`, [token]);
}

export const deleteSession = token => q('DELETE FROM sessions WHERE token = $1', [token]);

export const LAUNDRY_DAYS = 3;

// ლოგოს სურათი სიაში არ იგზავნება (დიდია), მხოლოდ მისამართი: ბრაუზერი ერთხელ იწერს და ინახავს
const iconTexts = (r, v) => (r.icon_texts ? JSON.parse(r.icon_texts) : [])
  .map((t, i) => (t.logo ? { ...t, logo: `/api/items/${r.id}/logo/${i}?v=${v}` } : t));

export function rowToItem(r) {
  return {
    ...r,
    colors: JSON.parse(r.colors || '[]'),
    waterproof: !!r.waterproof,
    // სარეცხში ნივთი LAUNDRY_DAYS დღის შემდეგ თავისით ბრუნდება
    laundry: !!r.laundry_at && Date.now() - new Date(r.laundry_at).getTime() < LAUNDRY_DAYS * 864e5,
    image_url: r.has_image ? `/api/items/${r.id}/image` : null,
    // ვერსია მისამართში, რომ ხელახლა დახატვისას ბრაუზერმა ძველი ქეშიდან არ აჩვენოს
    icon_url: r.icon_at ? `/api/items/${r.id}/icon?v=${new Date(r.icon_at).getTime()}` : null,
    icon_texts: iconTexts(r, r.icon_at ? new Date(r.icon_at).getTime() : 0),
    drawing_url: r.drawing_at ? `/api/items/${r.id}/drawing?v=${new Date(r.drawing_at).getTime()}` : null,
  };
}
