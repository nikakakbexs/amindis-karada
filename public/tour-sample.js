// ტუტორიალის სატესტო მაისური (public/tour-tshirt.jpg): AI-ს მაგივრად პასუხები წინასწარ წერია.
// დასახელება და მასალა i18n-დან მოდის (tour_sample_name, tour_sample_material).
export const SAMPLE_ITEM = { category: 'top', subtype: 't-shirt', colors: ['blue'], warmth: 1, style: 'casual', waterproof: false };
// იგივე ფორმა, რაც /api/items/:id/icon/check-ს აქვს: ნივთის ჩარჩო ფოტოზე (0..1000) და მზის ნახატის ადგილი ნივთზე (0..1)
export const SAMPLE_CHECK = { ai: true, found: true, worn: false, complete: true, fur: false, kind: 'tee',
  box: [107, 77, 897, 923], texts: [], graphics: [{ x: 0.325, y: 0.195, w: 0.385, h: 0.315 }] };

// ---------- სატესტო ლუქი ამინდის მიხედვით ----------
// ყველაფერი აქ წერია და სურათებიც წინასწარაა დახატული (public/tour/, tools/draw-tour-look.cjs): არც AI, არც ბაზა, არც API.
// სურათები მხოლოდ ტუტორიალის დროს ჩამოდის; ნივთები მომხმარებლის გარდერობში არ ინახება.
const piece = (id, key, category, subtype, colors, warmth, img) => ({ id: -id, key, category, subtype, colors, warmth, source: 'tutorial', icon_ver: 999, [category === 'shoes' ? 'image_url' : 'icon_url']: `/tour/${img}.png` });
const P = {
  parka: piece(1, 'parka', 'outer', 'parka', ['olive'], 5, 'parka'),
  turtleneck: piece(2, 'turtleneck', 'top', 'turtleneck', ['beige'], 4, 'turtleneck'),
  puffer: piece(3, 'puffer', 'outer', 'puffer jacket', ['burgundy'], 5, 'puffer'),
  sweater: piece(4, 'sweater', 'top', 'sweater', ['beige'], 4, 'sweater'),
  zipup: piece(5, 'zipup', 'outer', 'zip-up jacket', ['gray'], 3, 'zipup'),
  navy: piece(6, 'trousers_navy', 'bottom', 'trousers', ['navy'], 3, 'trousers-navy'),
  beige: piece(7, 'trousers_beige', 'bottom', 'trousers', ['beige'], 3, 'trousers-beige'),
  shorts: piece(8, 'shorts', 'bottom', 'shorts', ['beige'], 1, 'shorts'),
  boots: piece(9, 'boots', 'shoes', 'boots', ['brown'], 4, 'boots'),
  sneakers: piece(10, 'sneakers', 'shoes', 'sneakers', ['white', 'blue'], 2, 'sneakers'),
};
// 'tee' = მაისური, რომელიც მომხმარებელმა ტუტორიალში თვითონ ატვირთა
const LOOKS = {
  frost: ['parka', 'turtleneck', 'navy', 'boots'], // 0-ზე დაბლა: ყინვა
  warm: ['puffer', 'sweater', 'navy', 'boots'],    // 0-დან 10-მდე
  mid: ['zipup', 'tee', 'beige', 'sneakers'],      // 10-დან 25-მდე
  cool: ['tee', 'shorts', 'sneakers'],             // 25 და მეტი
};
export function sampleLook(temp, tee) {
  const kind = temp < 0 ? 'frost' : temp < 10 ? 'warm' : temp < 25 ? 'mid' : 'cool';
  return { kind, items: LOOKS[kind].map(k => (k === 'tee' ? tee || P.sweater : P[k])) };
}
