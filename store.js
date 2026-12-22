// ფოტოების საცავი. Cloudflare-ზე: R2 (env.PHOTOS); სხვაგან (კომპიუტერი, ან R2-ის გარეშე): Postgres-ის ცხრილები, როგორც ადრე.
// ბაზაში რჩება მხოლოდ ჩანაწერი (media_type, ვერსია...), data = '' ნიშნავს „ფაილი R2-შია“.
// ძველი ფოტოები, რომლებიც ჯერ კიდევ ბაზაშია (data არ არის ცარიელი), ისევ იკითხება.
import { q, one } from './db.js';

let bucket = null;
export const setBucket = b => { bucket = b || null; };
export const inR2 = () => !!bucket;

const b64 = bytes => Buffer.from(bytes).toString('base64');

// kind: 'image' (ნივთის ფოტო) ან 'icon' (პიქსელური ხატულა)
const key = (kind, itemId) => `items/${itemId}/${kind}`;

async function r2Get(k) {
  const obj = await bucket.get(k);
  if (!obj) return null;
  return { mediaType: obj.httpMetadata?.contentType || 'application/octet-stream', bytes: new Uint8Array(await obj.arrayBuffer()) };
}

// ფაილის შენახვა R2-ში (ბაზაში data = ''), ან ბაზაში base64-ად. აბრუნებს ბაზის data ველის მნიშვნელობას.
async function putData(k, img) {
  if (!bucket) return img.base64;
  await bucket.put(k, Buffer.from(img.base64, 'base64'), { httpMetadata: { contentType: img.mediaType } });
  return '';
}

// ---------- ნივთის ფოტო ----------
export async function saveImage(itemId, img) {
  const data = await putData(key('image', itemId), img);
  await q(`INSERT INTO item_images (item_id, media_type, data) VALUES ($1, $2, $3)
    ON CONFLICT (item_id) DO UPDATE SET media_type = EXCLUDED.media_type, data = EXCLUDED.data`, [itemId, img.mediaType, data]);
}
// ფაილი ერთი მოთხოვნით: სესიის, მფლობელის და თვითონ ფაილის შემოწმება ერთად (ადრე 3 ცალკე მოთხოვნა იყო).
// აბრუნებს null-ს, თუ სესია არასწორია; { file: null }, თუ ნივთი ან ფაილი არ არის
export async function loadOwned(kind, token, itemId) {
  const [table, type] = kind === 'icon' ? ['item_icons', `'image/png'`] : ['item_images', 'f.media_type'];
  const row = await one(`SELECT ${type} AS media_type, f.data FROM sessions s
    LEFT JOIN items i ON i.id = $2 AND i.user_id = s.user_id LEFT JOIN ${table} f ON f.item_id = i.id WHERE s.token = $1`, [token, itemId]);
  if (!row) return null;
  if (row.data) return { file: { mediaType: row.media_type, bytes: Buffer.from(row.data, 'base64') } };
  return { file: row.data === '' && bucket ? await r2Get(key(kind, itemId)) : null };
}
// აბრუნებს { mediaType, bytes } ან null
export async function loadImage(itemId) {
  const row = await one('SELECT media_type, data FROM item_images WHERE item_id = $1', [itemId]);
  if (!row) return null;
  if (row.data) return { mediaType: row.media_type, bytes: Buffer.from(row.data, 'base64') };
  return bucket ? r2Get(key('image', itemId)) : null;
}
export async function deleteImage(itemId) {
  await q('DELETE FROM item_images WHERE item_id = $1', [itemId]);
  if (bucket) await bucket.delete(key('image', itemId));
}

// ---------- პიქსელური ხატულა (PNG) ----------
export async function saveIcon(itemId, img, { ver, texts }) {
  const data = await putData(key('icon', itemId), img);
  await q(`INSERT INTO item_icons (item_id, data, ver, texts) VALUES ($1, $2, $3, $4)
    ON CONFLICT (item_id) DO UPDATE SET data = EXCLUDED.data, ver = EXCLUDED.ver, texts = EXCLUDED.texts, created_at = now()`,
  [itemId, data, ver, texts?.length ? JSON.stringify(texts) : null]);
}
export async function loadIcon(itemId) {
  const row = await one('SELECT data FROM item_icons WHERE item_id = $1', [itemId]);
  if (!row) return null;
  if (row.data) return { mediaType: 'image/png', bytes: Buffer.from(row.data, 'base64') };
  return bucket ? r2Get(key('icon', itemId)) : null;
}

// ნივთის წაშლა: ბაზის ჩანაწერები იშლება თავისით (ON DELETE CASCADE), R2-ის ფაილები ხელით
export async function deleteItemFiles(itemId) {
  if (bucket) await bucket.delete([key('image', itemId), key('icon', itemId)]);
}

// ---------- დროებითი ფოტო (Google Lens-ისთვის, 1 საათი) ----------
export async function saveTmp(token, img) {
  if (bucket) {
    await bucket.put(`tmp/${token}`, Buffer.from(img.base64, 'base64'),
      { httpMetadata: { contentType: img.mediaType }, customMetadata: { at: String(Date.now()) } });
    return;
  }
  await q(`DELETE FROM tmp_images WHERE created_at < now() - interval '1 hour'`);
  await q('INSERT INTO tmp_images (token, media_type, data) VALUES ($1, $2, $3)', [token, img.mediaType, img.base64]);
}
export async function loadTmp(token) {
  if (bucket) {
    const obj = await bucket.get(`tmp/${token}`);
    if (!obj || Date.now() - +(obj.customMetadata?.at || 0) > 3600e3) return null;
    return { mediaType: obj.httpMetadata?.contentType || 'image/jpeg', bytes: new Uint8Array(await obj.arrayBuffer()) };
  }
  const r = await one(`SELECT media_type, data FROM tmp_images WHERE token = $1 AND created_at > now() - interval '1 hour'`, [token]);
  return r ? { mediaType: r.media_type, bytes: Buffer.from(r.data, 'base64') } : null;
}
export async function deleteTmp(token) {
  if (bucket) await bucket.delete(`tmp/${token}`);
  else await q('DELETE FROM tmp_images WHERE token = $1', [token]);
}

// AI-სთვის: { mediaType, base64 }
export const asBase64 = f => f && { mediaType: f.mediaType, base64: b64(f.bytes) };

// ძველი ფოტოების გადატანა ბაზიდან R2-ში (საბოლოო გადართვისას ერთხელ). აბრუნებს გადატანილების რაოდენობას.
export async function moveDbFilesToR2(max = 50) {
  if (!bucket) return 0;
  let n = 0;
  for (const row of await q(`SELECT item_id, media_type FROM item_images WHERE data <> '' LIMIT ${+max}`)) {
    const r = await one('SELECT data FROM item_images WHERE item_id = $1', [row.item_id]);
    await bucket.put(key('image', row.item_id), Buffer.from(r.data, 'base64'), { httpMetadata: { contentType: row.media_type } });
    await q(`UPDATE item_images SET data = '' WHERE item_id = $1`, [row.item_id]); n++;
  }
  for (const row of await q(`SELECT item_id FROM item_icons WHERE data <> '' LIMIT ${+max}`)) {
    const r = await one('SELECT data FROM item_icons WHERE item_id = $1', [row.item_id]);
    await bucket.put(key('icon', row.item_id), Buffer.from(r.data, 'base64'), { httpMetadata: { contentType: 'image/png' } });
    await q(`UPDATE item_icons SET data = '' WHERE item_id = $1`, [row.item_id]); n++;
  }
  return n;
}
