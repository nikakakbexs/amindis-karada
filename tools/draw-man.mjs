// კაცუნას წინა ხედის სურათები (public/man/*.png) იმავე 3D ფორმიდან, რომელიც საიტზე ტრიალებს (public/body3d.js).
//   body.png: მთელი კაცუნა; head.png: თავი (ტანსაცმლის ზემოთ იხატება); blink.png: დახუჭული თვალები
// ფორმის შეცვლის შემდეგ გაუშვი: node tools/draw-man.mjs
import zlib from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { RW, RH, S, OY, MEN, bodyCloud, closedEyes, newBuffers, render } from '../public/body3d.js';

const chunk = (type, data) => {
  const b = Buffer.concat([Buffer.alloc(4), Buffer.from(type), data, Buffer.alloc(4)]);
  b.writeUInt32BE(data.length, 0); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
  return b;
};
function png(file, px) {
  const src = Buffer.from(px.buffer, px.byteOffset, px.byteLength), raw = Buffer.alloc((RW * 4 + 1) * RH), head = Buffer.alloc(13);
  for (let y = 0; y < RH; y++) src.copy(raw, y * (RW * 4 + 1) + 1, y * RW * 4, (y + 1) * RW * 4);
  head.writeUInt32BE(RW, 0); head.writeUInt32BE(RH, 4); head[8] = 8; head[9] = 6;
  writeFileSync(new URL(`../public/man/${file}`, import.meta.url), Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
}
mkdirSync(new URL('../public/man/', import.meta.url), { recursive: true });
for (const id of MEN) { // პირველი კაცი: body.png, მეორე: body-2.png...
  const tail = id === '1' ? '' : `-${id}`;
  const m = bodyCloud(id), b = newBuffers();
  render(m, 0, b);
  const body = b.out.slice(), idx = b.idx.slice();
  png(`body${tail}.png`, body);
  const neck = (OY - 3) * S; // კისრის ზედა ნაწილიც თავს მიჰყვება
  png(`head${tail}.png`, body.map((c, o) => (idx[o] >= 0 && (m.lid[idx[o]] === 255 || (m.part[idx[o]] === 2 && o < neck * RW)) ? c : 0)));
  render(closedEyes(id), 0, b);
  png(`blink${tail}.png`, body.map((c, o) => { const y = Math.floor(o / RW) / S - OY; return y > -26 && y < -21 && c && b.out[o] && b.out[o] !== c && m.lid[idx[o]] === 255 && m.part[idx[o]] === 1 ? b.out[o] : 0; }));
}
console.log('ok', RW, RH);
