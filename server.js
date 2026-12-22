// ჩვეულებრივი სერვერი (კომპიუტერზე ან Render-ზე): API + საიტის ფაილები.
// ინტერნეტში (Cloudflare) ეს ფაილი არ გამოიყენება: იქ API worker.js-ითაა, ფაილებს კი Cloudflare აწვდის.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import handler from './handler.js';
import { aiProvider } from './ai.js';

const PORT = +process.env.PORT || 3000;
const PUBLIC = path.resolve(process.env.PUBLIC_DIR || 'public'); // PUBLIC_DIR=dist: გაერთიანებული ვერსიის შესამოწმებლად
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

const server = http.createServer(async (req, res) => {
  if (await handler(req, res)) return;
  const url = new URL(req.url, 'http://x');
  let file = path.join(PUBLIC, path.normalize(decodeURIComponent(url.pathname)));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  if (url.pathname === '/' || !path.extname(file)) file = path.join(PUBLIC, 'index.html');
  const buf = await readFile(file).catch(() => null);
  if (!buf) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  res.end(buf);
});

server.listen(PORT, () => {
  console.log(`ამინდის გარდერობი: http://localhost:${PORT}  (AI: ${aiProvider() || 'გამორთულია, .env-ში გასაღები არ არის'})`);
});
