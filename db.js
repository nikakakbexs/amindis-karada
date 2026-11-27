// მონაცემთა ბაზა (SQLite, Node-ში ჩაშენებული) და ავტორიზაცია.
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

export const DATA_DIR = process.env.DATA_DIR || path.resolve('data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
mkdirSync(UPLOAD_DIR, { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'app.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    lang TEXT NOT NULL DEFAULT 'ka',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    image_file TEXT,
    source TEXT NOT NULL,            -- 'label' (იარლიყი) ან 'photo' (ფოტო)
    name TEXT NOT NULL,
    brand TEXT,
    category TEXT NOT NULL,          -- top, bottom, outer, dress, shoes, accessory
    subtype TEXT,
    colors TEXT NOT NULL DEFAULT '[]',
    material TEXT,
    warmth INTEGER NOT NULL DEFAULT 3, -- 1 (ძალიან თხელი) .. 5 (ძალიან თბილი)
    waterproof INTEGER NOT NULL DEFAULT 0,
    style TEXT,                      -- casual, smart, sport, formal
    description TEXT,
    product_url TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function checkPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const test = scryptSync(password, salt, 64);
  return timingSafeEqual(test, Buffer.from(hash, 'hex'));
}

export function createSession(userId) {
  const token = randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId);
  return token;
}

export function userFromToken(token) {
  if (!token) return null;
  return db.prepare(`SELECT u.id, u.email, u.name, u.lang FROM sessions s
    JOIN users u ON u.id = s.user_id WHERE s.token = ?`).get(token) || null;
}

export function deleteSession(token) {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export const ITEM_FIELDS = ['name', 'brand', 'category', 'subtype', 'colors', 'material',
  'warmth', 'waterproof', 'style', 'description', 'product_url'];

export function rowToItem(r) {
  return {
    ...r,
    colors: JSON.parse(r.colors || '[]'),
    waterproof: !!r.waterproof,
    image_url: r.image_file ? `/api/items/${r.id}/image` : null,
  };
}
