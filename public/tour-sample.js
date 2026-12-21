// ტუტორიალის სატესტო მაისური (public/tour-tshirt.jpg): AI-ს მაგივრად პასუხები წინასწარ წერია.
// დასახელება და მასალა i18n-დან მოდის (tour_sample_name, tour_sample_material).
export const SAMPLE_ITEM = { category: 'top', subtype: 't-shirt', colors: ['blue'], warmth: 1, style: 'casual', waterproof: false };
// იგივე ფორმა, რაც /api/items/:id/icon/check-ს აქვს: ნივთის ჩარჩო ფოტოზე (0..1000) და მზის ნახატის ადგილი ნივთზე (0..1)
export const SAMPLE_CHECK = { ai: true, found: true, worn: false, complete: true, fur: false, kind: 'tee',
  box: [107, 77, 897, 923], texts: [], graphics: [{ x: 0.325, y: 0.195, w: 0.385, h: 0.315 }] };
