// ვიდეოს კადრების გადაღება. node render.mjs                -> out/frames.mkv (ხმის გარეშე, 60 კადრი წამში)
//                                node render.mjs --only=dress,walk -> მხოლოდ ეს კადრები თავიდან, დანარჩენი ძველი რჩება (სახელები: timeline.js)
//                                node render.mjs 0,24,60 a.png -> კადრების ფურცელი შესამოწმებლად (სიგანე 270 პიქსელი თითო)
// დრო film.js-ში 30-იანი კადრებით ითვლება, აქ კი ნახევარ-ნახევარი კადრით მივდივართ: მოძრაობა ორჯერ გლუვია
import { serve } from './serve.mjs';
import { chromium } from './capture.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const FILM = process.argv.find(a => /^--film=[23]$/.test(a))?.slice(7) || '', { START, BEAT } = await import(`./timeline${FILM}.js`); // --film=2, --film=3: მეორე და მესამე ვიდეო (film2.js, timeline2.js, out2/)
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out' + FILM); mkdirSync(OUT, { recursive: true });
const only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(','), [arg, file, wide = '270', cols = '8'] = process.argv.slice(2).filter(a => !a.startsWith('--'));
if (!arg && !existsSync(path.join(OUT, 'cap/done'))) throw new Error(`ჯერ node ${FILM ? 'capture2.mjs --film=' + FILM : 'capture.mjs'} (ტელეფონის ეკრანი)`);
const srv = await serve(0, { cap: path.join(OUT, 'cap') }), b = await chromium.launch();
const open = async () => { const p = await b.newPage(); p.on('pageerror', e => console.log('[error]', e.stack || e.message)); p.on('console', m => { if (!/willReadFrequently/.test(m.text())) console.log('[page]', m.text()); });
  await p.goto(srv.url + '/promo/blank.html'); await p.evaluate(async film => { const F = window.F = await import(film); await F.ready(); const c = window.C = document.createElement('canvas'); c.width = F.W; c.height = F.H; window.G = c.getContext('2d'); }, `/promo/film${FILM}.js`); return p; };

if (arg) { // ფურცელი
  const list = arg.includes('..') ? (([a, z, s]) => Array.from({ length: Math.floor((z - a) / s) + 1 }, (_, i) => a + i * s))(arg.split(/\.\.|:/).map(Number)) : arg.split(',').map(Number), w = +wide, h = Math.round(w * 16 / 9), n = Math.min(+cols, list.length);
  const T = Math.min(4, list.length), parts = Array.from({ length: T }, (_, i) => list.slice(Math.floor(i * list.length / T), Math.floor((i + 1) * list.length / T))).filter(q => q.length);
  const imgs = (await Promise.all(parts.map(async part => { const p = await open(); return p.evaluate(async ([part, w, h]) => { const r = []; for (const f of part) { await F.frame(G, f); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(C, 0, 0, w, h); r.push(c.toDataURL('image/jpeg', 0.95)); } return r; }, [part, w, h]); }))).flat();
  const p = await b.newPage(); const url = await p.evaluate(async ([imgs, list, w, h, n]) => { const c = document.createElement('canvas'); c.width = n * (w + 6); c.height = Math.ceil(imgs.length / n) * (h + 26); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000'; g.font = '16px sans-serif'; for (const [i, s] of imgs.entries()) { const m = new Image(); m.src = s; await m.decode(); const x = (i % n) * (w + 6), y = Math.floor(i / n) * (h + 26); g.drawImage(m, x, y + 20); g.fillText(`${list[i]}  ${(list[i] / 30).toFixed(2)}s`, x + 4, y + 15); } return c.toDataURL(); }, [imgs, list, w, h, n]);
  writeFileSync(file || path.join(OUT, 'sheet.png'), Buffer.from(url.split(',')[1], 'base64'));
} else { // მთელი ფილმი: ოთხი გვერდი პარალელურად, თითო თავის კადრებს იღებს
  const probe = await open(), { shots, len } = await probe.evaluate(() => ({ shots: F.SHOTS.map(s => s[0]), len: F.LEN })), t0 = Date.now(); await probe.close();
  const redo = only && only.map(n => START[n] * BEAT), file = a => path.join(OUT, `part-${String(a).padStart(4, '0')}.mkv`), parts = shots.map(file), jobs = shots.map((a, i) => [a, shots[i + 1] ?? len]).filter(j => !redo || redo.includes(j[0])).sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]));
  await Promise.all(Array.from({ length: 4 }, async () => { const p = await open(); for (let j; (j = jobs.shift());) {
    const [a, z] = j, f = file(a), ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-', '-c', 'copy', f], { stdio: ['pipe', 'inherit', 'inherit'] }), done = new Promise((ok, no) => ff.on('close', c => (c ? no(new Error('ffmpeg ' + c)) : ok())));
    for (let i = a; i < z; i += 4) { const list = await p.evaluate(async ([i, z]) => { const r = []; for (let f = i; f < Math.min(i + 4, z); f += 0.5) { await F.frame(G, f); r.push(C.toDataURL('image/jpeg', 0.97).slice(23)); } return r; }, [i, z]); for (const s of list) if (!ff.stdin.write(Buffer.from(s, 'base64'))) await new Promise(ok => ff.stdin.once('drain', ok)); }
    ff.stdin.end(); await done; console.log(`${a}-${z}`, ((Date.now() - t0) / 1000).toFixed(0) + 's');
  } }));
  writeFileSync(path.join(OUT, 'parts.txt'), parts.map(f => `file '${f}'`).join('\n'));
  await new Promise(ok => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(OUT, 'parts.txt'), '-c', 'copy', path.join(OUT, 'frames.mkv')], { stdio: 'inherit' }).on('close', ok));
}
await b.close(); srv.close();
