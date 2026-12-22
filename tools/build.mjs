// საიტის მომზადება ატვირთვისთვის: public/ -> dist/ (wrangler deploy თავისით უშვებს, wrangler.toml [build]).
//  - 14 JS ფაილის მაგივრად ერთი შეკუმშული + ცალკე ის ნაწილი, რომელიც მხოლოდ ხატვისას გვჭირდება (pix/)
//  - ფაილების სახელებში/მისამართებში შიგთავსის კოდია (app-XXXX.js, body.png?v=XXXX): ბრაუზერი მათ მეორედ
//    აღარ ითხოვს, ხოლო შეცვლილ ფაილს ახალი მისამართი აქვს და ძველი ვერ დარჩება
// კომპიუტერზე (npm start) ეს არ გვჭირდება: იქ public/ პირდაპირ იხსნება.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const SRC = path.resolve('public'), OUT = path.resolve('dist');
const hash = buf => createHash('sha256').update(buf).digest('hex').slice(0, 10);

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

// სურათები და ენები: მისამართს ემატება ?v=<შიგთავსის კოდი>
const versions = new Map();
for (const f of await readdir(SRC, { recursive: true }))
  if (/^(clothes|man)\/.+\.png$|^i18n\/.+\.json$|^tour-tshirt\.jpg$|^icon\.svg$/.test(f)) versions.set('/' + f, hash(await readFile(path.join(SRC, f))));
const used = new Set();
const stamp = text => text.replace(/\/(?:(?:clothes|man)\/[\w-]+\.png|i18n\/\w+\.json|tour-tshirt\.jpg|icon\.svg)(?=['"`)])/g, m => {
  if (!versions.has(m)) throw new Error(`ფაილი ვერ მოიძებნა: ${m}`);
  const url = `${m}?v=${versions.get(m)}`; used.add(url); return url;
});

const result = await build({
  entryPoints: [path.join(SRC, 'app.js'), path.join(SRC, 'style.css')],
  outdir: path.join(OUT, 'assets'), entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]',
  bundle: true, splitting: true, format: 'esm', minify: true, charset: 'utf8', target: ['es2022', 'safari16'],
  external: ['/man/*', '/clothes/*'], metafile: true, logLevel: 'warning',
  plugins: [{ name: 'stamp', setup(b) {
    b.onLoad({ filter: /public[\\/].*\.(js|css)$/ }, async a => ({ contents: stamp(await readFile(a.path, 'utf8')), loader: a.path.endsWith('.css') ? 'css' : 'js' }));
  } }],
});
const outputs = Object.entries(result.metafile.outputs).map(([f, o]) => ({ url: '/' + path.relative(OUT, path.resolve(f)).replaceAll('\\', '/'), ...o }));
const byEntry = name => outputs.find(o => o.entryPoint?.endsWith(name)) || (() => { throw new Error(`build: ${name}`); })();
const app = byEntry('public/app.js'), css = byEntry('public/style.css');
const shared = app.imports.filter(i => i.kind === 'import-statement').map(i => '/' + path.relative(OUT, path.resolve(i.path)));

// დანარჩენი ფაილები უცვლელად (აპის კოდი უკვე assets/-შია)
const SKIP = /\.(js|css|md)$|^index\.html$/;
await cp(SRC, OUT, { recursive: true, filter: f => !SKIP.test(path.relative(SRC, f)) });

const replaceOnce = (s, a, b) => { if (s.split(a).length !== 2) throw new Error(`build: ${a}`); return s.replace(a, () => b); };
let html = stamp(await readFile(path.join(SRC, 'index.html'), 'utf8'));
html = replaceOnce(html, 'href="/style.css"', `href="${css.url}"`);
html = replaceOnce(html, 'src="/app.js"', `src="${app.url}"`);
html = replaceOnce(html, '</head>', [app.url, ...shared].map(u => `  <link rel="modulepreload" href="${u}">\n`).join('') + '</head>');
await writeFile(path.join(OUT, 'index.html'), html);

// service worker: სიას და ვერსიას აქ ვწერთ, ხელით აღარ იცვლება
const shell = ['/', ...outputs.map(o => o.url), ...used, '/icon-192.png'];
let sw = await readFile(path.join(SRC, 'sw.js'), 'utf8');
sw = replaceOnce(sw, "const SHELL = ['/'];", `const SHELL = ${JSON.stringify(shell)};`);
sw = replaceOnce(sw, "const CACHE = 'karada-dev';", `const CACHE = 'karada-${hash(html + shell.join() + sw)}';`);
await writeFile(path.join(OUT, 'sw.js'), sw);
console.log(`dist/: ${outputs.map(o => `${o.url} ${(o.bytes / 1024).toFixed(0)}KB`).join(', ')}`);
