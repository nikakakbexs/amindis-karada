// დროებითი (2026-12-22): მონაცემების ასლი Neon-იდან D1-ში და ფოტოების R2-ში. Neon-ში არაფერი იცვლება (მხოლოდ SELECT).
// გადართვის შემდეგ ეს ფაილი იშლება. გასაღები: ერთჯერადი ტოკენი, აქ მხოლოდ მისი sha256-ია.
import { createHash, timingSafeEqual } from 'node:crypto';
import { SCHEMA } from './schema.js';
import { schemaVersion } from './db.js';

const TOKEN_SHA = 'b107c93a454bb28b9be26922d138e0ed2e18d15a02c5d5dc6f457e26c45f5093';
const sha = s => createHash('sha256').update(s).digest('hex');
const ms = c => `floor(extract(epoch from ${c}) * 1000)::bigint::text AS ${c}`;
// ცხრილი: გასაღები, სვეტები D1-ში, SELECT Neon-იდან
const T = {
  users: { pk: 'id', cols: ['id', 'email', 'name', 'password_hash', 'lang', 'tutorial', 'created_at'], sel: `id, email, name, password_hash, lang, tutorial, ${ms('created_at')}` },
  sessions: { pk: 'token', cols: ['token', 'user_id', 'created_at'], sel: `token, user_id, ${ms('created_at')}` },
  items: { pk: 'id', cols: ['id', 'user_id', 'source', 'name', 'brand', 'category', 'subtype', 'colors', 'material', 'warmth', 'waterproof', 'style', 'product_url', 'laundry_at', 'created_at'],
    sel: `id, user_id, source, name, brand, category, subtype, colors, material, warmth, waterproof, style, product_url, ${ms('laundry_at')}, ${ms('created_at')}` },
  item_images: { pk: 'item_id', cols: ['item_id', 'media_type', 'data'], sel: `item_id, media_type, '' AS data` },
  item_drawings: { pk: 'item_id', cols: ['item_id', 'svg', 'body', 'created_at'], sel: `item_id, svg, body, ${ms('created_at')}` },
  item_icons: { pk: 'item_id', cols: ['item_id', 'data', 'ver', 'texts', 'created_at'], sel: `item_id, '' AS data, ver, texts, ${ms('created_at')}` },
};
const FILES = { image: ['item_images', 'media_type'], icon: ['item_icons', `'image/png'`] };
const norm = (t, r) => T[t].cols.map(c => {
  const v = r[c];
  if (v == null) return null;
  if (typeof v === 'boolean') return +v;
  return c === 'created_at' || c === 'laundry_at' ? Number(v) : v;
});

export async function migrateStep(step, p, { pg, db, bucket }) {
  const src = t => pg(`SELECT ${T[t].sel} FROM ${t} ORDER BY ${T[t].pk}`);
  const dst = async t => (await db.prepare(`SELECT ${T[t].cols.join(', ')} FROM ${t} ORDER BY ${T[t].pk}`).all()).results;
  if (step === 'schema') {
    await db.batch([...SCHEMA, `CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`].map(s => db.prepare(s)));
    await db.prepare(`INSERT INTO app_meta (key, value) VALUES ('schema', ?1) ON CONFLICT (key) DO UPDATE SET value = ?1`).bind(schemaVersion()).run();
    return { ok: true };
  }
  if (step === 'rows') {
    const t = p.get('table'), { pk, cols } = T[t], rows = await src(t);
    const have = new Map((await dst(t)).map(r => [r[pk], JSON.stringify(norm(t, r))]));
    const todo = rows.filter(r => have.get(r[pk]) !== JSON.stringify(norm(t, r))).slice(0, 40);
    const extra = [...have.keys()].filter(k => !rows.some(r => r[pk] === k)).slice(0, 40);
    const sql = `INSERT INTO ${t} (${cols.join(', ')}) VALUES (${cols.map((_, i) => `?${i + 1}`).join(', ')})
      ON CONFLICT (${pk}) DO UPDATE SET ${cols.filter(c => c !== pk).map(c => `${c} = excluded.${c}`).join(', ')}`;
    const st = [...extra.map(k => db.prepare(`DELETE FROM ${t} WHERE ${pk} = ?1`).bind(k)), ...todo.map(r => db.prepare(sql).bind(...norm(t, r)))];
    if (st.length) await db.batch(st);
    return { table: t, written: todo.length, removed: extra.length };
  }
  if (step === 'seq') { // ნომრები გრძელდება იქიდან, სადაც Neon-ში გაჩერდა
    const out = {};
    for (const t of ['users', 'items']) {
      const [{ v }] = await pg(`SELECT last_value::int AS v FROM ${t}_id_seq`);
      await db.prepare(`UPDATE sqlite_sequence SET seq = max(seq, ?1) WHERE name = ?2`).bind(v, t).run();
      out[t] = [v, (await db.prepare(`SELECT seq FROM sqlite_sequence WHERE name = ?1`).bind(t).first())?.seq];
    }
    return out;
  }
  // ფაილები: Neon-ის md5 (ბაზა თვითონ ითვლის) და R2-ის md5 უნდა ემთხვეოდეს
  const kind = p.get('kind');
  if (step === 'files') {
    const [t, type] = FILES[kind], after = +p.get('after') || 0;
    const rows = await pg(`SELECT item_id, md5(decode(data, 'base64')) AS md5, length(data) AS len FROM ${t} WHERE data <> '' AND item_id > $1 ORDER BY item_id LIMIT 8`, [after]);
    let put = 0;
    for (const r of rows) {
      const key = `items/${r.item_id}/${kind}`, h = await bucket.head(key);
      if (h && h.etag === r.md5) continue;
      if (p.get('write') !== '1') throw new Error(`file differs: ${key}`);
      const [f] = await pg(`SELECT data, ${type} AS media_type FROM ${t} WHERE item_id = $1`, [r.item_id]);
      const o = await bucket.put(key, Buffer.from(f.data, 'base64'), { httpMetadata: { contentType: f.media_type }, md5: r.md5 });
      if (o.etag !== r.md5) throw new Error(`md5 mismatch: ${key}`);
      put++;
    }
    return { kind, checked: rows.length, put, bytes: rows.reduce((a, r) => a + r.len * 0.75, 0), next: rows.length ? rows.at(-1).item_id : null };
  }
  if (step === 'verify') {
    const t = p.get('table'), a = (await src(t)).map(r => norm(t, r)), b = (await dst(t)).map(r => norm(t, r));
    const by = rows => new Map(rows.map(r => [r[0], sha(JSON.stringify(r))]));
    const A = by(a), B = by(b);
    return { table: t, neon: a.length, d1: b.length, same: [...A].filter(([k, h]) => B.get(k) === h).length };
  }
  throw new Error('bad_step');
}

export async function migrateRoute(request, env) {
  const got = Buffer.from(sha(request.headers.get('x-migrate-token') || '')), want = Buffer.from(TOKEN_SHA);
  if (!timingSafeEqual(got, want)) return Response.json({ error: 'forbidden' }, { status: 403 });
  const p = new URL(request.url).searchParams;
  if (p.get('step') !== 'verify') return Response.json({ error: 'read_only' }, { status: 403 }); // საიტი უკვე D1-ზეა: მხოლოდ შედარება
  try {
    const { neon } = await import('@neondatabase/serverless');
    const sql = neon(env.DATABASE_URL);
    return Response.json(await migrateStep(p.get('step'), p, { pg: (t, a = []) => sql.query(t, a), db: env.DB, bucket: env.PHOTOS }));
  } catch (err) { return Response.json({ error: err.message }, { status: 500 }); }
}
