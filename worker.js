// Cloudflare Workers: /api/... მოთხოვნები მოდის აქ, საიტის ფაილებს (public/) Cloudflare თვითონ აწვდის (wrangler.toml).
// handler.js დაწერილია Node-ის სტილში (req, res), ამიტომ აქ ვაქცევთ Cloudflare-ის Request/Response-ს მის ფორმაზე.
import handler from './handler.js';
import { setBucket } from './store.js';
import { setDb } from './db.js';
import { migrateRoute } from './migrate-d1.js';

function nodeReq(request, body) {
  const url = new URL(request.url);
  const headers = {};
  request.headers.forEach((v, k) => { headers[k] = v; });
  headers['x-forwarded-proto'] = url.protocol.replace(':', '');
  headers['x-forwarded-host'] ??= url.host;
  return {
    method: request.method, url: url.pathname + url.search, headers,
    async *[Symbol.asyncIterator]() { if (body.byteLength) yield Buffer.from(body); },
  };
}

function nodeRes() {
  const out = { status: 200, headers: new Headers(), chunks: [], done: null };
  out.finished = new Promise(r => { out.done = r; });
  return Object.assign(out, {
    get statusCode() { return out.status; }, set statusCode(v) { out.status = v; },
    setHeader(k, v) { Array.isArray(v) ? v.forEach(x => out.headers.append(k, x)) : out.headers.set(k, String(v)); },
    getHeader(k) { return out.headers.get(k); },
    writeHead(status, h = {}) { out.status = status; for (const [k, v] of Object.entries(h)) out.setHeader(k, v); return out; },
    write(c) { if (c != null) out.chunks.push(typeof c === 'string' ? Buffer.from(c) : c); return true; },
    end(c) { out.write(c); out.done(); },
  });
}

export default {
  async fetch(request, env) {
    setBucket(env.PHOTOS);
    setDb(env.DB);
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (url.pathname === '/api/admin/d1-import' && request.method === 'POST') return migrateRoute(request, env); // დროებითი: Neon -> D1
    const body = ['GET', 'HEAD'].includes(request.method) ? new ArrayBuffer(0) : await request.arrayBuffer();
    if (body.byteLength > 4 * 1024 * 1024) return Response.json({ error: 'too_large' }, { status: 413 });
    const req = nodeReq(request, body), res = nodeRes();
    const handled = await handler(req, res);
    if (!handled) return new Response('not found', { status: 404 });
    const data = res.chunks.length === 1 ? res.chunks[0] : Buffer.concat(res.chunks.map(c => Buffer.from(c)));
    return new Response(res.status === 204 ? null : data, { status: res.status, headers: res.headers });
  },
};
