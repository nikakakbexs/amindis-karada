// რასაც საიტის სხეულს ვამატებთ: მტევნები თითებით, ნაქსოვი ქუდი და შარფი, ტელეფონი.
// put(p, n, o): ერთი წერტილი. p, n = ადგილი და ნორმალი მოსვენებულ მდგომარეობაში; o = { b, b2, w (ძვლები), part, mat, lid, ao, c }
import { MAT } from '/body3d.js';
import { B, HANDS, MID, unit } from './bones.js';

export const PHONE = 14, HAND = 18, WORN = 250; // HAND.. = ხელის ნაწილები: 18, 19 ხელისგული; 20-24 და 25-29 თითები. WORN = ქუდისა და შარფის ფენა
export const isHand = p => p >= HAND && p < 40;
export const HATP = 40, SCARF = 42;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), pack = ([r, g, b]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
export const KNIT = [['#6e3a10', '#8f5216', '#b06d1e', '#cc8a2a', '#e2a53a', '#f0bd55', '#f9d57e'], ['#8f8272', '#ab9d8a', '#c6b9a4', '#ddd2bf', '#ece4d5', '#f7f2e8', '#ffffff']].map(r => Uint32Array.from(r.map(c => pack(rgb(c))))); // მდოგვისფერი და კრემისფერი ნართი
export const YARN = 6; // მასალის ნომერი: 6 + KNIT-ის ინდექსი
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const curve = pts => y => { let i = 1; while (i < pts.length - 1 && pts[i][0] < y) i++; const [a, b] = [pts[i - 1], pts[i]], k = clamp((y - a[0]) / (b[0] - a[0]), 0, 1); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * k); };

// ---------- მტევნები ----------
// ხელისგული: y -> [სისქის ნახევარი, უკან, წინ]
const PALM = { man: curve([[78, 4, -2.2, 5.9], [81, 3.8, -2.2, 6.4], [85, 3.3, -2.6, 7.6], [89, 2.8, -2.8, 8.2], [92, 2.2, -2.4, 7.8], [93.4, 1.3, -1.6, 7]]), woman: curve([[76.5, 2.7, -1.1, 4], [79, 2.6, -1.3, 4.4], [83, 2.4, -1.8, 5.8], [86.5, 2.1, -2, 6.4], [89, 1.7, -1.8, 6], [90.4, 1, -1.2, 5.4]]) };
export function hands(put, name) {
  const H = HANDS[name];
  for (const s of [1, -1]) {
    const cx = s * H.x + MID, L = s > 0, ha = L ? B.HAL : B.HAR, fo = L ? B.FOL : B.FOR, base = L ? B.FL : B.FR, pp = L ? HAND : HAND + 1, fp = L ? 20 : 25, y1 = name === 'man' ? 93.4 : 90.4;
    for (let y = H.y - 1; y <= y1; y += 0.42) {
      const [a, zb, zf] = PALM[name](y), [a2, , zf2] = PALM[name](y + 0.5), zm = (zb + zf) / 2, d = (zf - zb) / 2, w = 1 - smooth(H.y - 1, H.y + 3, y);
      for (let j = 0; j < 44; j++) {
        const t = j / 44 * 6.2832, c = Math.cos(t), q = Math.sin(t), ex = Math.sign(c) * Math.abs(c) ** 0.8, ez = Math.sign(q) * Math.abs(q) ** 0.8, n = unit([c * d, (a - a2) * 1.4 + (zf - zf2) * 0.8 * Math.abs(q) + (y > y1 - 1 ? 0.8 : 0), q * a]);
        const hollow = 1 - 0.16 * smooth(0.5, 1, c * s) * smooth(H.y + 2, H.y + 7, y); // ხელისგულის ჩაღრმავება
        put([cx + a * ex * hollow, y, zm + d * ez], n, { b: ha, b2: fo, w, part: pp, ao: 0.97 - (1 - hollow) * 0.8 });
      }
    }
    for (let q = 0.85; q > 0; q -= 0.12) { const [a, zb, zf] = PALM[name](y1), zm = (zb + zf) / 2, d = (zf - zb) / 2; for (let j = 0; j < 36; j++) { const t = j / 36 * 6.2832; put([cx + a * q * Math.cos(t), y1, zm + d * q * Math.sin(t)], [0, 1, 0], { b: ha, part: pp, ao: 0.9 }); } }
    const tube = (x, y, z, l, r0, r1, bone, part, tip, side) => { // ერთი ფალანგი: y-ის მიმართულებით
      const pt = (yy, r, ny, k) => { for (let j = 0; j < 18; j++) { const t = j / 18 * 6.2832, c = Math.cos(t), q = Math.sin(t); put([x + r * c, yy, z + r * q], unit([c * k, ny, q * k]), { b: bone, part, ao: side && Math.abs(q) > 0.78 ? 0.84 : 1 }); } };
      for (let yy = -0.2; yy <= l; yy += 0.36) pt(y + yy, r0 + (r1 - r0) * clamp(yy / l, 0, 1), 0, 1);
      if (tip) for (let a = 0.15; a < 1.5; a += 0.28) pt(y + l + Math.sin(a) * r1, r1 * Math.cos(a), Math.sin(a), Math.cos(a)); else for (let a = 0.3; a < 1.5; a += 0.4) pt(y + l + Math.sin(a) * r1 * 0.8, r1 * Math.cos(a), Math.sin(a), Math.cos(a));
    };
    H.knuckle.forEach(([y, z], j) => { const [l0, l1] = H.len[j], r = H.r[j]; tube(cx, y - 1, z, l0 + 1, r, r * 0.97, base + j * 2, fp + j, false, true); tube(cx, y + l0, z, l1 - r, r * 0.97, r * 0.86, base + j * 2 + 1, fp + j, true, true); });
    const T = H.thumb; tube(cx, T.at[0] - 1.6, T.at[1], T.len[0] + 1.6, T.r * 1.12, T.r, base + 8, fp + 4, false); tube(cx, T.at[0] + T.len[0], T.at[1], T.len[1] - T.r, T.r, T.r * 0.84, base + 9, fp + 4, true);
  }
}

// ---------- ნაქსოვი ქუდი ----------
const DOME = curve([[-50.2, 0.6], [-49.8, 4.2], [-48.6, 7.6], [-46.6, 10.8], [-43.6, 13.6], [-39.6, 15.6], [-35, 16.6], [-28, 17], [-20, 16.6]]);
export const brim = a => -33 + 5.5 * smooth(0.5, 1.7, Math.abs(a)) + 6 * smooth(1.6, 3, Math.abs(a)); // ქვედა კიდე; a: 0 = შუბლი, pi = კეფა
export function hat(put) {
  const N = 150, z0 = -1.6, dz = r => r * 1.03;
  for (let j = 0; j < N; j++) {
    const a = j / N * 6.2832 - Math.PI, sx = Math.sin(a), cz = Math.cos(a), yb = brim(a), cuff = 8.6, rib = Math.cos(a * 22);
    for (let y = -50.2; y < yb - cuff + 1; y += 0.42) { const [r] = DOME(y), [q] = DOME(y + 0.6), k = 1 + rib * 0.012; put([MID + r * sx * k, y, z0 + dz(r) * cz * k], unit([sx, -(q - r) * 1.5 - 0.02, cz]), { b: B.HEAD, part: HATP, mat: YARN, lid: WORN, ao: (rib < -0.35 ? 0.76 : 0.98) - 0.1 * smooth(yb - cuff - 5, yb - cuff, y) }); }
    for (let v = 0; v <= 1; v += 0.045) { // გადაკეცილი კიდე: ზოლიანი ნაქსოვი
      const y = yb - cuff * (1 - v), [r0] = DOME(y), r = r0 + 1.5 * Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 6)) + 0.2, stripe = v > 0.36 && v < 0.64;
      put([MID + r * sx, y, z0 + dz(r) * cz], unit([sx, (2 * v - 1) ** 5 * 0.9, cz]), { b: B.HEAD, part: HATP + 1, mat: YARN + (stripe ? 1 : 0), lid: WORN, ao: (rib < -0.3 ? 0.8 : 1) * (v > 0.94 ? 0.8 : 1) });
    }
  }
  for (let i = 0; i < 1500; i++) { // ბურთულა
    const h = 1 - 2 * (i + 0.5) / 1500, t = i * 2.39996, s = Math.sqrt(1 - h * h), n = [s * Math.cos(t), h, s * Math.sin(t)], r = 5.1 + 0.55 * Math.sin(n[0] * 11 + n[1] * 7) * Math.cos(n[2] * 9 - n[1] * 8);
    put([MID + n[0] * r, -53 + n[1] * r, -2 + n[2] * r], n, { b: B.POM, part: HATP, mat: YARN + 1, lid: WORN, ao: 0.93 + 0.12 * Math.sin(i * 12.9898) });
  }
}

// ---------- შარფი ----------
// front(x, y): რამდენად წინ დგას უკვე ჩაცმული ტანი ამ ადგილას; შარფი ზემოდან ედება
export function scarf(put, front) {
  const wrap = (y0, rx_, zf, zb, tilt, h, th, mat) => { for (let j = 0; j < 170; j++) {
    const a = j / 170 * 6.2832, sx = Math.sin(a), cz = Math.cos(a), cy = y0 + 2.2 * cz + tilt * sx, R = cz > 0 ? zf : zb;
    for (let i = 0; i < 26; i++) { const t = i / 26 * 6.2832, o = Math.cos(t), v = Math.sin(t), n = unit([sx * o * 1.1, v * 0.9, cz * o * 1.1]); if (o < -0.35) continue; const fold = Math.sin(a * 13 + v * 2.2) * 0.3; put([MID + sx * (rx_ + o * th), cy + v * h, -1.5 + cz * (R + o * th) + (o > 0 ? fold * 0.4 : 0)], n, { b: B.SPINE, b2: B.HEAD, w: 0.12, part: SCARF, mat, lid: WORN + 1, ao: 0.96 + fold * 0.16 - (Math.sin(v * 9 + a * 2) < -0.6 ? 0.1 : 0) }); }
  } };
  wrap(4.4, 13.4, 12.4, 11, 1.2, 4.6, 2.5, YARN); wrap(-1.6, 12, 11.4, 10, -1.5, 3.7, 2.4, YARN);
  const W = 4.6, y1 = 46, x0 = MID + 7.4; // ჩამოშვებული ბოლო ზოლებით და ფოჩებით
  for (let y = 4; y < y1 + 5; y += 0.42) for (let x = -W; x <= W; x += 0.42) {
    const k = (y - 4) / (y1 - 4), end = y > y1; if (end && ((x + W) % 1.9 > 1.15 || y > y1 + 3.4 + Math.sin(x * 5))) continue;
    const u = x / W, z = Math.max(front(x0 + x * (0.8 + 0.24 * k), y), front(x0, y)) + 1.4 + 1.1 * Math.sqrt(1 - u * u * 0.96), s = Math.floor((y - 6) / 4.4), cream = !end && y > 28 && s % 2 === 1;
    put([x0 + x * (0.8 + 0.24 * k) + k * 1.6, y, z], unit([u * 0.75, 0.06, 1]), { ...(y < 14 ? { b: B.SPINE, b2: B.TAIL, w: smooth(4, 13, y) } : { b: B.TAIL, b2: B.TIP, w: smooth(16, 34, y) }), part: SCARF + 1, mat: YARN + (cream ? 1 : 0), lid: WORN + 1, ao: (Math.sin(x * 3.3) < -0.5 ? 0.88 : 1) * (end ? 0.86 : 1) });
  }
}

// ---------- ტელეფონი ----------
// ცენტრი (0,0,0), ეკრანი მისკენ (-z), ზურგი მაყურებლისკენ. ადგილს და დახრას პოზა აძლევს (phone)
export function phone(put) {
  const T = 1, W = 6, H = 12, C = (r, g, b) => pack([r, g, b]), rim = C(150, 172, 184), back = C(236, 240, 242), dot = (x, y, z, n, c) => put([x, y, z], n, { b: B.PH, part: PHONE, mat: MAT.CLOTH, lid: 254, c });
  for (let y = -H; y <= H; y += 0.45) for (let x = -W; x <= W; x += 0.45) {
    if (Math.abs(x) > W - 0.8 && Math.abs(y) > H - 0.8) continue;
    const edge = Math.abs(x) > W - 0.9 || Math.abs(y) > H - 0.9, lens = Math.hypot(x - 3, y + 8.6) < 1.7 || Math.hypot(x - 3, y + 4.8) < 1.4;
    dot(x, y, T, [0, 0, 1], edge ? rim : lens ? C(52, 66, 82) : back);
    dot(x, y, -T, [0, 0, -1], edge ? C(26, 24, 34) : y < -5 ? C(150, 206, 240) : y < 5 ? C(236, 246, 252) : C(47, 72, 88));
  }
  for (let z = -T; z <= T; z += 0.4) { for (let y = -H + 0.7; y <= H - 0.7; y += 0.45) for (const g of [-1, 1]) dot(g * W, y, z, [g, 0, 0], rim); for (let x = -W + 0.7; x <= W - 0.7; x += 0.45) for (const g of [-1, 1]) dot(x, g * H, z, [0, g, 0], rim); }
}

