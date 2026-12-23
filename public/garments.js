// პიქსელური ტანსაცმლის შაბლონები: თითო ტიპს (ჰუდი, მაისური...) ერთი ნახატი აქვს,
// ნივთის ფერი და ლოგო მასზე ეწყობა. ჩრდილები და მუქი კონტური შაბლონიდან რჩება.
// სტილის წესები: public/clothes/STYLE.md

// ჩვეულებრივი პიქსელური ხატულის ვერსია (pix/pixel.js). 3: წარწერები, 4: ნაგვის მოშორება
export const ICON_VERSION = 6; // 5: ლოგოები ფოტოდან, პიქსელების გარეშე (pix/logos.js)
// ამ ვერსიის ხატულა უკვე შაბლონზეა დახატული (pix/template.js)
export const TEMPLATE_ICON_VER = 10; // 9: ლოგოები ფოტოდან; შარვლის სიგრძე AI-დან, 10: ყველა პატარა ლაქა ქსოვილია
// ქურთუკები 9: AI ფოტოდან ირჩევს ქურთუკის სახეობას (პარკა, ბომბერი...), ამიტომ ძველი ქურთუკები თავიდან იხატება
export const OUTER_ICON_VER = 16; // 16: ფოტოს გარეშე დარჩენილ ქურთუკებსაც უბრუნდება ბეწვი, 15: ბეწვის, სარჩულის და ქსოვილის ფერი ფოტოდან; კაპიუშონიანი დაბმული ქურთუკი, 10: გახსნილი ქურთუკები, 11: ღიობში შიგნითა მხარე, 12: ჩაკეტილი ფონი და ჩრდილის ლაქები
// ყელიანი მაისური 9: ადრე სვიტერის შაბლონზე იხატებოდა, ახლა თავისი შაბლონი აქვს
// ელვიანი ყელიანი 9: ადრე ჩვეულებრივ მაისურად იხატებოდა, ახლა თავისი შაბლონი აქვს
export const TURTLE_ICON_VER = 11;
export const tplIconVer = it => templateFor(it) === 'zipup' ? ZIPUP_ICON_VER : it.category === 'outer' ? OUTER_ICON_VER
  : templateFor(it) === 'shirt' ? SHIRT_ICON_VER : templateFor(it) === 'zipneck' ? ZIP_ICON_VER : templateFor(it) === 'turtleneck' ? TURTLE_ICON_VER
  : templateFor(it) === 'pants' ? PANTS_ICON_VER : it.category === 'shoes' ? SHOE_ICON_VER : TEMPLATE_ICON_VER;
// ფეხსაცმელი 13: პანელების, ზოლების და ძირის ნამდვილი ფერები ფოტოდან (pix/template.js paintShoe); 12: ადრე ბოტასიც კედის ფორმაზე იხატებოდა, ახლა თავისი აქვს; ჩექმას, მოკასინს, ქუსლიანს და სანდალსაც
export const SHOE_ICON_VER = 13;
// შარვალი 11: სიგრძეს დასახელება წყვეტს, მოკლედ დახატული შარვლები გრძელდება (pix/icon.js relength)
export const PANTS_ICON_VER = 11;
// პერანგი 11: ადრე ზოგი პერანგი სვიტერის ჩონჩხზე იხატებოდა, ახლა თავისი აქვს
export const SHIRT_ICON_VER = 11;
export const ZIP_ICON_VER = 12; // 10: მომრგვალებული ყელი
// მოსაცმელი 12: ადრე ბუმბულის ქურთუკად იხატებოდა, ახლა თავისი შაბლონი აქვს
export const ZIPUP_ICON_VER = 15; // 13: თეთრი ფონის ლაქები კიდეებზე
// AI-ს მიერ ფოტოზე ამოცნობილი ქურთუკის სახეობა -> ნივთის subtype (რომ templateFor სწორ შაბლონს იპოვოს)
export const OUTER_KINDS = { puffer: 'puffer jacket', hooded: 'hooded padded jacket', parka: 'parka', sherpa: 'sherpa jacket', bomber: 'bomber jacket', leather: 'leather jacket', coat: 'overcoat', zipup: 'zip-up jacket' };
const KIND_TPL = { zipup: 'zipup', puffer: 'jacket', hooded: 'hooded', parka: 'parka', sherpa: 'sherpa', bomber: 'bomber', leather: 'leather', coat: 'coat' };
// ზედა ტანსაცმლის სახეობა ფოტოდან (AI kind) -> subtype და შაბლონი. მაგ. სახელით „მაისური“ იყო, ფოტოზე კი ელვიანი ყელიანია
export const TOP_KINDS = { tee: 't-shirt', shirt: 'button-up shirt', longsleeve: 'long-sleeve top', sweater: 'sweater', hoodie: 'hoodie',
  turtleneck: 'long-sleeve turtleneck', zipneck: 'long-sleeve zip-neck turtleneck', zipup: 'zip-up jacket' };
const TOP_TPL = { zipup: 'zipup', tee: 'tshirt', shirt: 'shirt', longsleeve: 'sweater', sweater: 'sweater', hoodie: 'hoodie', turtleneck: 'turtleneck', zipneck: 'zipneck' };
// ---------- ფეხსაცმელი ----------
// სახეობა -> subtype, რომელსაც AI-ს ნანახის მიხედვით ვწერთ. ბოტასი (სქელძირიანი სპორტული) და კედი (ბრტყელძირიანი) სხვადასხვაა
const SHOE_KINDS = { trainer: 'sports trainers', sneaker: 'flat sneakers', hightop: 'high-top sneakers', laceboot: 'lace-up boots', boot: 'ankle boots',
  loafer: 'loafers', oxford: 'oxford shoes', heel: 'high heels', sandal: 'sandals', slide: 'slides' };
const SHOE_FORMS = [
  ['slide', /\bslides?\b|slider|flip.?flop|slipper|\bclogs?\b|mule|ჩუსტ|შლოპ|ქოშ|შლепан|тапо/i],
  ['sandal', /sandal|სანდალ|босонож|сандал/i],
  ['boot', /chelsea|\bugg|cowboy|(?:rubber|rain|knee.?high|riding|snow|ankle).?boot|wellington|welly|ჩელსი|რეზინ|ბოტფორ|ყელიან[ა-ჰ]* ჩექმ/i],
  ['hightop', /high.?top|mid.?top|მაღალყელიან[ა-ჰ]* (?:კედ|ბოტას|სპორტ)/i],
  ['laceboot', /boot|timberland|dr\.? ?martens|ჩექმ|ბოტ(?!ას)|ботин|сапог/i],
  ['heel', /heel|\bpumps?\b|stiletto|ქუსლ|каблук|туфл/i],
  ['oxford', /oxford|derby|brogue|monk|ballet|ოქსფორდ|დერბი|ბალეტკ|балетк/i],
  ['loafer', /loafer|moccasin|mocassin|ლოფერ|მოკასინ|лофер|мокасин/i],
  ['sneaker', /flat sneaker|plimsoll|canvas|converse|chuck|\bvans\b|old skool|samba|gazelle|spezial|stan smith|კონვერს|ვანს/i],
  ['trainer', /trainer|running|runner|basketball|tennis|gym|training|air ?(?:force|max)|ბოტას|кроссов/i],
];
const SPORT_BRAND = /nike|jordan|adidas|puma|reebok|asics|new balance|hoka|brooks|saucony|salomon|under armour|fila|skechers|mizuno|kappa|ნაიკ|ნაიქ|ადიდას|პუმა|რიბოკ/i;
// ნივთის ფეხსაცმლის სახეობა. ჯერ AI-ს ნანახი/ტიპი, მერე დასახელება („ბოტასი“ ყველაფერზე ძლიერია). „კედს“ AI ხშირად ბოტასსაც არქმევს,
// ამიტომ მხოლოდ მაშინ ვენდობით, თუ სხვა არაფერი ვიცით და სპორტული ბრენდი არ არის
export function shoeForm(it) {
  if (it.category !== 'shoes') return null;
  const name = it.name || '', sub = it.subtype || '';
  if (/ბოტას/i.test(name) && !/მაღალყელ/i.test(name)) return 'trainer';
  const f = firstMatch(SHOE_FORMS, [sub, name]);
  if (f) return f;
  const text = `${sub} ${name}`;
  if (/სპორტულ|sport/i.test(text)) return 'trainer';
  if (!/sneaker|კედ|кед|plimsoll|skate/i.test(text)) return null;
  return SPORT_BRAND.test(`${it.brand || ''} ${text}`) ? 'trainer' : 'sneaker';
}
// ამ სახეობებს ერთი საერთო ფორმა არ აქვთ (ჩელსი, ოქსფორდი, ჩუსტი): ნივთის საკუთარი ფოტოს ფორმა რჩება
const SHOE_TPL = { trainer: 'trainer', sneaker: 'sneaker', hightop: 'hightop', laceboot: 'boot', loafer: 'loafer', heel: 'heel', sandal: 'sandal' };
// ---------- ქვედა ტანსაცმლის სიგრძე ----------
// ერთი წესი ყველგან (სია, კაცუნა, ხატვა, AI-ს შერჩევა): სიგრძეს ნივთის დასახელება წყვეტს, მერე ტიპი. ფოტოს პროპორცია და
// AI-ს თვალი სიგრძეს ვერ ცვლის (დაკეცილი ან მოჭრილად გადაღებული შარვალი ადრე შორტად იხატებოდა).
const SKIRT = /skirt|skort|sarong|ქვედა\s*ბოლო|იუბკ|юбк/i;
const SHORTS = /short|trunks|boxer|შორტ|ბოქსერ|საცურაო|шорт/i;
const KNEE = /capri|bermuda|knee.?length|კაპრი|ბრიჯ|ბერმუდ|бридж/i;
const TROUSERS = /legging|tights|ლეგინ|ლოსინ|jean|denim|trouser|pant|chino|cargo|jogger|slack|sweatpant|შარვალ|შარვლ|ჯინს|ჩინოს|კარგო|ჯოგერ|ჯოგინგ|штан|брюк|джинс/i;
// 'long' | 'knee' | 'short' | 'skirt' | null (სხვა კატეგორია). უცნობი ქვედა ტანსაცმელი გრძელი შარვალია
export function bottomLength(it) {
  if (it.category !== 'bottom') return null;
  for (const text of [it.name || '', it.subtype || '']) {
    if (SKIRT.test(text)) return 'skirt';
    if (SHORTS.test(text)) return 'short';
    if (KNEE.test(text)) return 'knee';
    if (TROUSERS.test(text)) return 'long';
  }
  return 'long';
}
// ---------- კაბა და ქვედაბოლო ----------
// ფორმა (სახელო, ქვედაბოლოს სახეობა) და სიგრძე: ჯერ დასახელება/ტიპი, თუ იქ არაფერი წერია, ფოტო (AI kind, hem). ნანახს
// subtype-ში ვწერთ (მაგ. „midi long-sleeve dress“), ამიტომ ფოტოს გარეშეც იგივე შაბლონი და სიგრძე რჩება
const NOT_DRESS = /jumpsuit|overall|romper|playsuit|dungaree|კომბინეზონ|комбинез/i;
const SLEEVE = '(?:\\s|-)*(?:sleeve|მკლავ|სახელო|рукав)';
const LENGTHS = [ // რიგი: მაქსი, მიდი, მუხლამდე, მინი. „გრძელმკლავიანი“ და „short-sleeve“ სიგრძე არ არის
  ['maxi', new RegExp(`maxi|floor.?length|ankle.?length|full.?length|evening gown|მაქსი|საღამოს კაბა|макси|long(?!${SLEEVE})|გრძელ(?!ი?${SLEEVE})|длинн(?![а-я]*${SLEEVE})`, 'i')],
  ['midi', /midi|mid.?calf|tea.?length|მიდი|миди/i],
  ['knee', /knee|მუხლ|колен/i],
  ['mini', new RegExp(`mini|მინი|мини|(?:short|მოკლე)(?!${SLEEVE})|коротк(?![а-я]*${SLEEVE})`, 'i')],
];
const HEMS = { hip: 'mini', thigh: 'mini', knee: 'knee', calf: 'midi', ankle: 'maxi' };
const FORMS = {
  dress: [['sleeveless', /sleeveless|strap|slip dress|sundress|sarafan|tank|halter|უსახელო|უმკლავო|ბრეტელ|სარაფან|сарафан|без рукав/i], ['long-sleeve', /long.?sleeve|3\/4.?sleeve|sweater dress|გრძელ[ა-ჰ]?\s*(?:მკლავ|სახელო)|длинн[а-я]*\s*рукав/i],
    ['short-sleeve', /short.?sleeve|t.?shirt|tee dress|მოკლე\s*(?:მკლავ|სახელო)|მაისურ|коротк[а-я]*\s*рукав/i]],
  skirt: [['pleated', /pleat|pliss|tennis|kilt|ნაოჭ|პლისე|ჩოგბურთ|плисс|складк|гофре/i], ['pencil', /pencil|bodycon|straight|tight|denim|jean|ფანქარ|ვიწრო|სწორი|ჯინს|карандаш|прям|джинс/i], ['flared', /flare|a.?line|skater|circle|full skirt|გაშლილ|трапец|солнц/i]],
};
const KIND_FORM = { sleeveless: 'sleeveless', shortsleeve: 'short-sleeve', longsleeve: 'long-sleeve', pleated: 'pleated', pencil: 'pencil', flared: 'flared' };
const FORM_TPL = { sleeveless: 'dress', 'short-sleeve': 'dresstee', 'long-sleeve': 'dresslong', flared: 'skirt', pencil: 'pencil', pleated: 'pleated' };
const words = it => [it.name || '', it.subtype || ''];
const firstMatch = (list, texts) => { for (const s of texts) for (const [key, re] of list) if (re.test(s)) return key; return null; };
// 'dress' | 'skirt' | null (სხვა ნივთი, კომბინეზონიც)
const gownOf = it => (it.category === 'dress' ? (NOT_DRESS.test(words(it).join(' ')) ? null : 'dress') : bottomLength(it) === 'skirt' ? 'skirt' : null);
// AI-ს ნანახი, რაც დასახელებაში არ წერია -> ახალი subtype, ან null, თუ დასამატებელი არაფერია
function gownFix(it, kind, hem) {
  const g = gownOf(it); if (!g) return null;
  if (kind === 'jumpsuit' && g === 'dress') return 'jumpsuit';
  const texts = words(it), form = !firstMatch(FORMS[g], texts) && KIND_FORM[kind], len = !firstMatch(LENGTHS, texts) && Object.hasOwn(HEMS, hem || '') && HEMS[hem];
  const add = [len === 'knee' ? 'knee-length' : len, FORMS[g].some(([key]) => key === form) && form].filter(Boolean);
  if (!add.length) return null;
  const base = String(it.subtype || '');
  return `${add.join(' ')} ${g === 'skirt' && !SKIRT.test(base) ? 'skirt' : base || g}`.slice(0, 80);
}
// ფეხები დასაგრძელებელია? (TEMPLATES.stretch): შარვალი გრძელია, შორტი კი მხოლოდ მაშინ, თუ მუხლამდეა.
// კაბას და ქვედაბოლოს სიგრძე რიგების რაოდენობითაა (stretch.mini/midi/maxi; false: ნახატივით მუხლამდე)
export const legsLong = (it, kind) => gownOf(it) ? TEMPLATES[templateFor(it)].stretch[firstMatch(LENGTHS, words(it))] || false : templateFor(it) === 'pants' ? bottomLength(it) !== 'knee' : templateFor(it) === 'shorts' ? kind === 'knee' : false;
// ტიპი დასახელებას არ უნდა ეწინააღმდეგებოდეს (ადრე AI შარვალს ბაზაში „shorts“-ად წერდა)
export function fixSubtype(it) {
  if (bottomLength(it) !== 'long' || !SHORTS.test(it.subtype || '')) return it.subtype;
  return /ჯინს|jean|denim|джинс/i.test(`${it.name || ''} ${it.subtype}`) ? 'jeans' : 'trousers';
}
// AI-ს ნახული სახეობა (kind) მხოლოდ მაშინ გვჭირდება, როცა დასახელება არაფერს ამბობს ან „შორტი“ აშკარად გრძელია
export function bottomFix(it, kind, hem) {
  if (it.category !== 'bottom') return null;
  const name = String(it.name || ''), text = `${it.subtype || ''} ${name}`, len = bottomLength(it);
  if (kind === 'trousers' && (len === 'short' || len === 'knee'))
    return { subtype: /jean|denim|ჯინს/i.test(text) ? 'jeans' : 'trousers',
      name: name.replace(/შორტ[ა-ჰ]*/g, 'შარვალი').replace(/ბრიჯ[ა-ჰ]*/g, 'შარვალი').replace(/\bshorts?\b/gi, 'trousers') };
  const unknown = !TROUSERS.test(text) && len === 'long';
  if (len === 'skirt' || (unknown && ['flared', 'pencil', 'pleated'].includes(kind))) {
    const subtype = gownFix(len === 'skirt' ? it : { ...it, subtype: 'skirt' }, kind, hem) || (len === 'skirt' ? null : 'skirt');
    return subtype && { subtype, name };
  }
  if (unknown && ['shorts', 'skirt', 'trousers'].includes(kind)) return { subtype: kind, name };
  return null;
}
export function subtypeForKind(it, kind, hood, hem) {
  if (it.category === 'dress') return gownFix(it, kind, hem);
  if (it.category === 'outer' && kind === 'puffer' && hood) kind = 'hooded'; // დაბმული და კაპიუშონიანი: თავისი შაბლონი აქვს
  if (it.category === 'top') return TOP_TPL[kind] && templateFor(it) !== TOP_TPL[kind] ? TOP_KINDS[kind] : null;
  if (it.category === 'shoes') return SHOE_KINDS[kind] && shoeForm(it) !== kind && shoeForm({ ...it, subtype: SHOE_KINDS[kind] }) === kind ? SHOE_KINDS[kind] : null;
  if (it.category !== 'outer' || !KIND_TPL[kind] || templateFor(it) === KIND_TPL[kind]) return null;
  return OUTER_KINDS[kind];
}

export const TEMPLATES = {
  zipup: { // მოსაცმელი: მსუბუქი ელვიანი (ზიპკა, სპორტული, ფლისი), კაპიუშონის გარეშე. ზედაც და ქურთუკადაც ჩაიცმება
    src: '/clothes/zipup.png', base: [219, 198, 171], cats: ['outer', 'top'],
    chest: { x: 50, y: 22, w: 11, h: 7 },
    open: [[36, 0, 17, 85]], // გახსნილი ელვა (tools/draw-coats.py zipup)
    back: [[30, 0, 29, 8], [18, 60, 11, 18, 'v'], [60, 60, 11, 18, 'v']],
    match: /მოსაცმელ|zip.?up|full.?zip|zip.?(sweat|jacket|hood)|track.?(jacket|top)|olympic|ოლიმპიკ|fleece|ფლის|კოფთ|кофт|олимпийк|ზიპკ|light.?jacket|მსუბუქი ქურთუკ|cardigan|კარდიგან/i,
    not: /vest|gilet|sleeveless|ჟილეტ|უსახელო|hood|ჰუდ|კაპიუშონ|puffer|padded|quilted|\bdown\b|პუხოვ|ბუმბულ|half.?zip|quarter.?zip/i,
  },
  // ქურთუკები (მხოლოდ outer კატეგორია). რიგი მნიშვნელოვანია: პირველი დამთხვევა იგებს, ბოლოს ზოგადი ბუმბულის ქურთუკი.
  // ნახატები: tools/draw-coats.py (ბეწვის პიქსელებს alpha 254 აქვს), tools/draw-jacket.py
  // fur: შაბლონს ბეწვის დეტალი აქვს; furDefault: ბეწვი ჩანს, თუ AI სხვას არ ამბობს. open: გამჭვირვალე ადგილი
  // (პალტოს V საყელოში), წინიდან ქვედა ტანსაცმელი ჩანს, ზურგიდან ქსოვილით ივსება.
  hooded: { // დაბმული (ბუმბულის) ქურთუკი კაპიუშონით, თეძომდე; კაპიუშონში ბეწვი, თუ ნივთს აქვს
    src: '/clothes/hooded.png', base: [219, 198, 171], cats: ['outer'], fur: true,
    open: [[36, 19, 17, 101]],
    back: [[27, 0, 35, 20], [49, 30, 6, 90], [58, 44, 5, 16], [23, 83, 16, 25], [50, 83, 16, 25]],
    match: /hooded.{0,12}(padded|puffer|quilted|down)|(padded|puffer|quilted|down).{0,12}(hooded|with hood)|(პუხოვ|ბუმბულ|დაბმულ).*კაპიუშონ|კაპიუშონ.*(პუხოვ|ბუმბულ|დაბმულ)/i,
    not: /vest|gilet|sleeveless|ჟილეტ|უსახელო/i,
  },
  parka: { // პარკა ბეწვიანი კაპიუშონით, თეძოს ქვემოთ
    src: '/clothes/parka.png', base: [219, 198, 171], cats: ['outer'], fur: true, furDefault: true,
    chest: { x: 50, y: 57, w: 10, h: 7 },
    open: [[36, 19, 17, 119]], // ელვა გახსნილია: წინიდან ქვეშ ჩაცმული ჩანს (tools/draw-coats.py open_front)
    back: [[27, 0, 35, 20], [49, 30, 5, 100], [28, 43, 11, 12, 'v'], [50, 43, 11, 12, 'v'], [25, 97, 15, 23, 'v'], [49, 97, 15, 23, 'v']],
    match: /parka|პარკა|anorak|ანორაკ|fish.?tail|alaska|ალიასკ|fur.?(trim|hood)|ბეწვიანი კაპიუშონ/i,
    not: /vest|gilet|sleeveless|ჟილეტ|უსახელო|hoodie|ჰუდ/i,
  },
  sherpa: { // ჯინსის / ქსოვილის ქურთუკი ბეწვის სარჩულით: ბეწვის საყელო, ბეწვი სახელოების ბოლოში
    src: '/clothes/sherpa.png', base: [219, 198, 171], cats: ['outer'], fur: true,
    open: [[36, 7, 17, 87]],
    back: [[28, 29, 11, 13], [50, 29, 11, 13], [50, 25, 5, 60]],
    match: /sherpa|შერპა|shearling|sheepskin|დუბლიონ|trucker|denim|jean|ჯინს|დენიმ|corduroy|ველვეტ|ვილვეტ/i,
    not: /vest|gilet|sleeveless|ჟილეტ|უსახელო|hoodie|ჰუდ|puffer|პუხოვ/i,
  },
  bomber: { // ბომბერი: რეზინის საყელო, მანჟეტები და ბოლო, ჯიბე სახელოზე
    src: '/clothes/bomber.png', base: [219, 198, 171], cats: ['outer'],
    chest: { x: 50, y: 24, w: 11, h: 9 },
    open: [[36, 4, 17, 88]],
    back: [[70, 24, 7, 11], [26, 62, 8, 15], [55, 62, 8, 15]],
    match: /bomber|ბომბერ|flight.?jacket|varsity|baseball.?jacket|კოლეჯის|ma-?1\b/i,
    not: /vest|gilet|ჟილეტ|hoodie|ჰუდ/i,
  },
  leather: { // ტყავის „ბაიკერი“: ირიბი ელვა, ფართო საყელო, ქამარი
    src: '/clothes/leather.png', base: [219, 198, 171], cats: ['outer'],
    open: [[36, 7, 17, 84]],
    back: [[25, 5, 39, 32], [26, 58, 8, 15], [55, 58, 8, 15], [55, 30, 8, 7], [24, 82, 6, 7]],
    match: /leather|ტყავ|biker|moto|perfecto|ბაიკერ|suede|ზამში/i,
    not: /vest|gilet|ჟილეტ|puffer|პუხოვ|hoodie|ჰუდ/i,
  },
  coat: { // პალტო: მუხლამდე, ლაცკანები, ღილები
    src: '/clothes/coat.png', base: [219, 198, 171], cats: ['outer'],
    open: [[36, 6, 17, 141]],
    back: [[26, 4, 37, 41], [32, 50, 6, 40], [24, 100, 14, 7], [51, 100, 14, 7], [53, 40, 9, 3]],
    match: /over.?coat|pea.?coat|top.?coat|wool|პალტო|trench|ტრენჩ|ლაბადა|duffle|camel.?coat|cashmere|კაშემირ|მატყლ/i,
    not: /puffer|down|padded|quilted|პუხოვ|ბუმბულ|vest|gilet|ჟილეტ|hoodie|ჰუდ/i,
  },
  // თბილი ქურთუკი / ბუმბულის კურტკა (მდგომი საყელო, ელვა, ჰორიზონტალური „ბალიშები“, ფუმფულა სახელოები,
  // ირიბი ჯიბეები, რეზინის მანჟეტები და ბოლო). მხოლოდ outer კატეგორიაში; ჯინსის, ტყავის, ბლეიზერის,
  // პალტოს, ქარსაცავის და ჟილეტისთვის არა (მათ თავისი ჩონჩხი სჭირდებათ). ნახატი: tools/draw-jacket.py
  jacket: {
    src: '/clothes/jacket.png',
    base: [219, 198, 171],
    cats: ['outer'],
    chest: { x: 51, y: 28, w: 11, h: 5 },               // პატარა ლოგო მარცხენა მკერდზე
    open: [[36, 4, 17, 99]], // ელვა გახსნილია: წინიდან ქვეშ ჩაცმული ჩანს, ზურგიდან დახურულია
    back: [[26, 70, 10, 13], [53, 70, 10, 13]], // ზურგიდან ჯიბეები არ ჩანს
    match: /jacket|coat|puffer|parka|\bdown\b|anorak|padded|quilted|ქურთუკ|კურტკ|პუხოვ|ბუმბულ|პარკა|ანორაკ/i,
    not: /მოსაცმელ|blazer|suit|denim|jean|leather|trench|rain|wind|vest|gilet|sleeveless|cardigan|shirt|over.?coat|wool|hoodie|პიჯაკ|ბლეიზერ|ჯინს|ტყავ|ტრენჩ|ქარსაცავ|წვიმ|ჟილეტ|უსახელო|პალტო|კარდიგან|ჰუდ/i,
  },
  hoodie: {
    src: '/clothes/hoodie.png',
    base: [219, 198, 171],                 // შაბლონის მთავარი (ტანის) ფერი
    chest: { x: 30, y: 44, w: 21, h: 9 },  // ლოგოს ადგილი მკერდზე
    back: [[27, 3, 27, 15], [34, 17, 14, 28], [20, 52, 41, 21, 'v']], // ზურგიდან არ ჩანს: კაპიუშონის ღიობი, ზონრები, ჯიბე
    match: /hood|ჰუდ|კაპიუშონ/i,
  },
  // გრძელმკლავიანი ელვიანი ყელიანი (half-zip / zip mock neck): მდგომი მაღალი ყელი, ელვა ყელიდან მკერდამდე.
  // need: ყელის სიტყვასთან ერთად ელვაც უნდა ეწეროს. ნახატი: tools/draw-zipneck.py (ყელი 8 პიქსელით ზემოთ)
  zipneck: {
    src: '/clothes/zipneck.png',
    base: [219, 198, 171],
    cats: ['top'],
    chest: { x: 45, y: 28, w: 12, h: 8 },
    back: [[37, 1, 7, 35]], // ზურგიდან ელვა არ ჩანს
    match: /(turtle|mock|high|roll|polo|funnel|stand).?(neck|collar)|half.?zip|quarter.?zip|1\/[24].?zip|troyer|ყელ|საყელო|ბადლონ|გოლფ|водолазк/i,
    need: /zip|ზმეიკ|ელვ|მოლნი|молни/i,
    not: /short.?sleeve|sleeveless|მოკლემკლავ|მოკლესახელო|უსახელო|hood|ჰუდ/i,
  },
  // გრძელმკლავიანი ყელიანი მაისური / ბადლონი: მაღალი, ორად გადაკეცილი რეზინის ყელი, სვიტერის ფორმა.
  // ყელი სვიტერის ტილოს ზემოთ 8 პიქსელითაა (tools/draw-turtleneck.py). სვიტერამდე მოწმდება.
  turtleneck: {
    src: '/clothes/turtleneck.png',
    base: [219, 198, 171],
    cats: ['top'],
    chest: { x: 28, y: 26, w: 25, h: 12 },
    match: /turtle.?neck|roll.?neck|polo.?neck|mock.?neck|funnel.?neck|high.?neck|ყელიან|ბადლონ|გოლფ|водолазк/i,
    not: /short.?sleeve|sleeveless|მოკლემკლავ|მოკლესახელო|უსახელო|hood|ჰუდ/i,
  },
  // გრძელმკლავიანი ღილებიანი პერანგი: საყელო, ღილების ზოლი, მკერდის ჯიბე, მანჟეტები. მოკლემკლავიანი ჯერ მაისურის
  // ჩონჩხზე რჩება. ნახატი: tools/draw-basics.py (საყელო სვიტერის ტილოს ზემოთ 6 პიქსელით)
  shirt: {
    src: '/clothes/shirt.png',
    base: [219, 198, 171],
    cats: ['top'],
    chest: { x: 50, y: 33, w: 9, h: 8 },
    back: [[36, 15, 10, 77], [24, 11, 33, 12], [48, 30, 13, 17, 'v']], // ზურგიდან არ ჩანს: ღილები, საყელოს წვერები, ჯიბე
    backCollar: { x: 24, y: 0, w: 33, h: 12 },                       // ზურგიდან: მთლიანი გადმოკეცილი საყელო
    match: /(^|[^a-z-])(shirt|overshirt)|button.?(up|down)|dress.?shirt|oxford|flannel|პერანგ|рубаш/i,
    not: /\bt.?shirt|\btee\b|short.?sleeve|sleeveless|tank|polo|მაისურ|მოკლემკლავ|მოკლესახელო|უსახელო|hood|ჰუდ/i,
  },
  // თბილი სვიტერი / ჯემპრი / გრძელსახელოიანი (მრგვალი საყელო, სწორი სახელოები). ჰუდი ზემოთაა, ამიტომ ჯერ ის მოწმდება.
  sweater: {
    src: '/clothes/sweater.png',
    base: [219, 198, 171],
    chest: { x: 28, y: 18, w: 25, h: 12 },
    match: /sweater|sweatshirt|jumper|pullover|crew.?neck|long.?sleeve|knit|სვიტ[ე]?რ|სვიტშოტ|ჯემპრ|პულოვერ|ნაქსოვ|გრძელსახელო|გრძელმკლავ/i,
  },
  // მოკლემკლავიანი მაისური (ფუტბოლკა). სვიტერის შემდეგ მოწმდება, ამიტომ „გრძელსახელოიანი“ იქ რჩება
  tshirt: {
    src: '/clothes/tshirt.png',
    base: [219, 198, 171],
    cats: ['top'],
    chest: { x: 22, y: 18, w: 25, h: 14 },
    match: /t.?shirt|tee\b|short.?sleeve|polo|მაისურ|ფუტბოლკ|პოლო/i,
    not: /long.?sleeve|გრძელსახელო/i,
  },
  // შარვალი / ჯინსი (ქამრის ადგილი, ღილი, ჯიბეები, ნაკერები). ნახატი მუხლს ქვემოთამდეა; გრძელი შარვლისთვის
  // სერვერი ფეხებს აგრძელებს (stretch: ეს რიგები მეორდება, სანამ სიმაღლე long-მდე მივა). შორტი და ქვედაბოლო არა.
  pants: {
    src: '/clothes/pants.png',
    base: [219, 198, 171],
    cats: ['bottom'],
    stretch: { from: 48, to: 77, long: 130 }, // რომელი ნივთია შარვალი და რომელი შორტი: bottomLength
  },
  // შორტი მუხლს ზემოთ (ქამრის ადგილი, ღილი, ირიბი ჯიბეები, გადაკეცილი ბოლო); მუხლამდე შორტს ფეხები უგრძელდება
  shorts: {
    src: '/clothes/shorts.png',
    base: [219, 198, 171],
    cats: ['bottom'],
    back: [[24, 8, 11, 28], [24, 1, 9, 6]], // ზურგიდან არ ჩანს: ელვა და ღილი
    stretch: { from: 38, to: 48, long: 74 },
  },
  // კაბა და ქვედაბოლო (tools/draw-dress.py): რომელი ნივთი რომელ შაბლონზეა, FORMS წყვეტს. ქალის ტანზეა დახატული (fem: pxman.js),
  // მუხლამდე; სხვა სიგრძისთვის კალთის რიგები მეორდება ან იკლებს. neck: ყელის ღიობი, ზურგიდან ქსოვილით ივსება
  dress: { src: '/clothes/dress.png', base: [219, 198, 171], cats: ['dress'], fem: true, back: [[19, 2, 19, 12]], neck: [[19, 0, 19, 15]], stretch: { from: 84, to: 130, mini: 114, midi: 169, maxi: 191 } },
  dresstee: { src: '/clothes/dresstee.png', base: [219, 198, 171], cats: ['dress'], fem: true, back: [[25, 2, 19, 12]], neck: [[25, 0, 19, 15]], stretch: { from: 84, to: 130, mini: 114, midi: 169, maxi: 191 } },
  dresslong: { src: '/clothes/dresslong.png', base: [219, 198, 171], cats: ['dress'], fem: true, back: [[27, 2, 19, 12]], neck: [[27, 0, 19, 15]], stretch: { from: 84, to: 130, mini: 114, midi: 169, maxi: 191 } },
  skirt: { src: '/clothes/skirt.png', base: [219, 198, 171], cats: ['bottom'], fem: true, stretch: { from: 22, to: 78, mini: 52, midi: 112, maxi: 133 } },
  pencil: { src: '/clothes/pencil.png', base: [219, 198, 171], cats: ['bottom'], fem: true, stretch: { from: 22, to: 78, mini: 52, midi: 112, maxi: 133 } },
  pleated: { src: '/clothes/pleated.png', base: [219, 198, 171], cats: ['bottom'], fem: true, stretch: { from: 22, to: 78, mini: 52, midi: 112, maxi: 133 } },
  // ფეხსაცმელი გვერდიდან; რომელი ნივთი რომელ შაბლონზეა, shoeForm წყვეტს. სიაში ასე ჩანს, კაცუნაზე კი shoes.js წინა ხედს ამ ნახატის ფერებით ხატავს.
  // sole: ძირს (alpha 253) თავისი ფერი აქვს. facing: ნახატის ცხვირი მარცხნივაა; ფოტოზე თუ მარჯვნივაა, შაბლონი ბრუნდება
  // ownShape: ადრე ნივთის საკუთარი ფორმით დახატული რჩება, თუ ფოტო აღარ გვაქვს. darkSole: ძირი ფოტოს გარეშე მუქია
  sneaker: { src: '/clothes/sneaker.png', base: [219, 198, 171], cats: ['shoes'], sole: true, facing: 'left' }, // კედი: tools/draw-basics.py
  trainer: { src: '/clothes/trainer.png', base: [219, 198, 171], cats: ['shoes'], sole: true, facing: 'left' }, // ბოტასი და დანარჩენი: tools/draw-shoes.py
  hightop: { src: '/clothes/hightop.png', base: [219, 198, 171], cats: ['shoes'], sole: true, facing: 'left', ownShape: true },
  boot: { src: '/clothes/boot.png', base: [219, 198, 171], cats: ['shoes'], sole: true, darkSole: true, facing: 'left', ownShape: true },
  loafer: { src: '/clothes/loafer.png', base: [219, 198, 171], cats: ['shoes'], sole: true, darkSole: true, facing: 'left', ownShape: true },
  heel: { src: '/clothes/heel.png', base: [219, 198, 171], cats: ['shoes'], sole: true, darkSole: true, facing: 'left', ownShape: true },
  sandal: { src: '/clothes/sandal.png', base: [219, 198, 171], cats: ['shoes'], sole: true, darkSole: true, facing: 'left', ownShape: true },
};

// სხვა სიგრძის რიგები: ფეხების/კალთის შუა ნაწილი თანაბრად მეორდება ან იკლებს (კონტური და ნაკეცები იგივე რჩება). h: შაბლონის სიმაღლე;
// long: true (stretch.long) ან სასურველი სიმაღლე რიგებში
export function stretchRows(key, h, long = true) {
  const st = TEMPLATES[key].stretch, all = [...Array(h).keys()];
  if (!st) return all;
  const n = st.to - st.from, m = n + (long === true ? Math.max(0, st.long - h) : long - h);
  return [...all.slice(0, st.from), ...Array.from({ length: m }, (_, k) => st.from + Math.floor(k * n / m)), ...all.slice(st.to)];
}

// ბეწვი: AI-მ ფოტოზე ბეწვი დაინახა (aiFur), ან სახელი/ტიპი ამბობს, ან შაბლონისთვის ჩვეულებრივია (furDefault)
export const FUR_TEXT = /fur|ბეწვ|sherpa|შერპა|shearling|sheepskin|დუბლიონ|teddy|plush|lined|თბილი სარჩულ/i;
export function furFor(it, aiFur) {
  const tpl = TEMPLATES[templateFor(it)];
  if (!tpl?.fur) return false;
  if (typeof aiFur === 'boolean') return aiFur || FUR_TEXT.test(`${it.subtype || ''} ${it.name || ''}`);
  return !!tpl.furDefault || FUR_TEXT.test(`${it.subtype || ''} ${it.name || ''}`);
}

// ნივთისთვის შესაფერისი შაბლონი (ან null)
export function templateFor(it) {
  const gown = gownOf(it);
  if (gown) return FORM_TPL[firstMatch(FORMS[gown], words(it)) || (gown === 'dress' ? 'sleeveless' : 'flared')];
  if (it.category === 'shoes') return SHOE_TPL[shoeForm(it)] || null;
  if (it.category === 'bottom') return { long: 'pants', knee: 'pants', short: 'shorts' }[bottomLength(it)] || null;
  const text = `${it.subtype || ''} ${it.name || ''}`;
  for (const [key, tpl] of Object.entries(TEMPLATES)) {
    if (!tpl.match || (tpl.cats && it.category && !tpl.cats.includes(it.category))) continue;
    if (tpl.match.test(text) && !(tpl.need && !tpl.need.test(text)) && !(tpl.not && tpl.not.test(text))) return key;
  }
  return null;
}

// ხატულა უკვე მზადაა და ახალი ვერსია არ სჭირდება? (ხატავს pix/icon.js)
export function iconReady(it) {
  if (!it.icon_url || !(it.icon_ver > 0) || it.icon_stale) return false;
  const tpl = templateFor(it);
  if (tpl) return it.icon_ver >= tplIconVer(it) || (!!TEMPLATES[tpl].ownShape && !it.image_url && it.icon_ver >= ICON_VERSION);
  return it.icon_ver >= ICON_VERSION || !it.image_url; // ძველი ხატულა ფოტოს გარეშე: გადასახატი აღარაფერია
}

const hexToRgb = hex => {
  let h = String(hex).replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  return Number.isFinite(n) ? [n >> 16 & 255, n >> 8 & 255, n & 255] : null;
};
function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hslToRgb([h, s, l]) {
  if (!s) return [l, l, l].map(v => Math.round(v * 255));
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(v => Math.round(v * 255));
}

const SOLE_ALPHA = 253, SOLE_COLOR = [236, 232, 224], DARK_SOLE = [74, 62, 54]; // კედის ძირი ფოტოს გარეშე: ღია, ტყავის ფეხსაცმელს მუქი
const OUTLINE_L = 0.14; // ამაზე მუქი პიქსელები კონტურია და არ იცვლება
const images = {};
function loadImage(src) {
  return images[src] ||= new Promise((ok, fail) => {
    const img = new Image(); img.onload = () => ok(img); img.onerror = fail; img.src = src;
  });
}

// შაბლონის გადაღებვა: სიკაშკაშე (ჩრდილები) შაბლონიდან, ტონი და გაჯერება ნივთის ფერიდან.
// logo: არასავალდებულო სურათი (Image/canvas/URL), მკერდზე პატარა პიქსელურად დაჯდება.
// fur: ბეწვის პიქსელები (alpha 254) ბეწვის ფერად რჩება; თორემ ქსოვილივით იღებება
// long: სხვა სიგრძე (legsLong)
export async function paintGarment(key, color, { logo, fur = false, long = false } = {}) {
  const tpl = TEMPLATES[key]; if (!tpl) return null;
  const img = await loadImage(tpl.src);
  const rows = long ? stretchRows(key, img.height, long) : null;
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = rows ? rows.length : img.height;
  const ctx = cv.getContext('2d');
  if (rows) rows.forEach((sy, y) => ctx.drawImage(img, 0, sy, img.width, 1, 0, y, img.width, 1)); else ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, cv.width, cv.height), px = data.data;
  const target = hexToRgb(color);
  if (target) {
    const [ht, st, ltRaw] = rgbToHsl(target);
    const lt = Math.min(0.9, Math.max(0.2, ltRaw));    // შავსა და თეთრზეც რომ ჩრდილი ჩანდეს
    const lb = rgbToHsl(tpl.base)[2];
    const kDark = Math.min(1, (lt - 0.05) / (lb - 0.16)); // შაბლონის ყველაზე მუქი ჩრდილი ~0.16
    const kLight = Math.min(1, (0.97 - lt) / 0.1);
    const memo = new Map();
    for (let i = 0; i < px.length; i += 4) {
      if (!px[i + 3]) continue;
      if (px[i + 3] === 254) { if (fur) continue; px[i + 3] = 255; } // ბეწვი (alpha 250 = ქურთუკის შიგნითა მხარე, რჩება)
      if (tpl.sole && px[i + 3] === SOLE_ALPHA) { // ძირი: ღია ფერი, შაბლონის ჩრდილებით
        const d = rgbToHsl([px[i], px[i + 1], px[i + 2]])[2] - lb, [h, s, l] = rgbToHsl(tpl.darkSole ? DARK_SOLE : SOLE_COLOR);
        const c = hslToRgb([h, s, Math.min(0.97, l + d * 0.8)]);
        px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255; continue;
      }
      const k = px[i] << 16 | px[i + 1] << 8 | px[i + 2];
      let out = memo.get(k);
      if (!out) {
        const l = rgbToHsl([px[i], px[i + 1], px[i + 2]])[2];
        if (l < OUTLINE_L) out = [px[i], px[i + 1], px[i + 2]];
        else {
          const d = l - lb, nl = Math.min(0.98, Math.max(0.03, lt + d * (d < 0 ? kDark : kLight)));
          const chroma = st * (1 - Math.abs(2 * ltRaw - 1)), ns = Math.min(st, chroma / Math.max(0.02, 1 - Math.abs(2 * nl - 1)));
          out = hslToRgb([ht, ns * (nl < 0.25 ? 0.8 : 1), nl]);
        }
        memo.set(k, out);
      }
      px[i] = out[0]; px[i + 1] = out[1]; px[i + 2] = out[2];
    }
    ctx.putImageData(data, 0, 0);
  }
  if (logo && tpl.chest) {
    const src = typeof logo === 'string' ? await loadImage(logo) : logo;
    const { x, y, w, h } = tpl.chest, sw = src.width || w, sh = src.height || h;
    const s = Math.min(w / sw, h / sh), lw = Math.max(1, Math.round(sw * s)), lh = Math.max(1, Math.round(sh * s));
    const small = document.createElement('canvas'); small.width = lw; small.height = lh;
    const sc = small.getContext('2d'); sc.drawImage(src, 0, 0, lw, lh);
    const ld = sc.getImageData(0, 0, lw, lh);
    for (let i = 3; i < ld.data.length; i += 4) ld.data[i] = ld.data[i] > 110 ? 255 : 0; // მკვეთრი პიქსელები
    sc.putImageData(ld, 0, 0);
    ctx.drawImage(small, x + Math.round((w - lw) / 2), y + Math.round((h - lh) / 2));
  }
  return cv;
}

const cache = new Map();
export function garmentUrl(key, color, fur = false, long = false) {
  const id = `${key}|${color}|${fur}|${long}`;
  if (!cache.has(id)) cache.set(id, paintGarment(key, color, { fur, long }).then(cv => cv.toDataURL('image/png')));
  return cache.get(id);
}

// ნივთის წარწერა (AI-მ ფოტოდან ზუსტად ამოიკითხა) იწერება ხატულაზე ჩვეულებრივი, მკაფიო შრიფტით.
// texts: [{ text, x, y, w, h, color }], ადგილი სურათის 0..1 ნაწილებში.
export async function drawTexts(src, texts) {
  const img = await loadImage(src);
  const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.drawImage(img, 0, 0);
  for (const t of texts) {
    if (t.logo) { // ლოგო: ფოტოდან ამოჭრილი, რბილად (პიქსელების გარეშე), ზუსტად თავის ადგილას
      const li = await loadImage(t.logo).catch(() => null); if (!li) continue;
      const bw = t.w * cv.width, bh = t.h * cv.height, s = Math.min(bw / li.width, bh / li.height);
      const lw = li.width * s, lh = li.height * s;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(li, t.x * cv.width + (bw - lw) / 2, t.y * cv.height + (bh - lh) / 2, lw, lh);
      ctx.imageSmoothingEnabled = false;
      continue;
    }
    const bw = t.w * cv.width, bh = t.h * cv.height, cx = (t.x + t.w / 2) * cv.width, cy = (t.y + t.h / 2) * cv.height;
    // ასოების ნამდვილი სიმაღლე ყუთს უნდა ავსებდეს (შრიფტის ზომა ასოზე დიდია)
    ctx.font = `800 100px system-ui, "Noto Sans Georgian", "Segoe UI", Arial, sans-serif`;
    const mm = ctx.measureText(t.text), glyphH = (mm.actualBoundingBoxAscent + mm.actualBoundingBoxDescent) || 72;
    let size = Math.max(8, bh * 100 / glyphH);
    const font = s => `800 ${s}px system-ui, "Noto Sans Georgian", "Segoe UI", Arial, sans-serif`;
    ctx.font = font(size);
    const tw = ctx.measureText(t.text).width;
    if (tw > bw * 1.05) { size = Math.max(7, size * bw * 1.05 / tw); ctx.font = font(size); }
    ctx.fillStyle = t.color || '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const m2 = ctx.measureText(t.text);
    ctx.fillText(t.text, cx, cy + (m2.actualBoundingBoxAscent - m2.actualBoundingBoxDescent) / 2);
  }
  return cv.toDataURL('image/png');
}

// გვერდზე ყველა <img data-tpl="hoodie" data-color="#hex"> თავისით იღებება, <img data-texts> კი წარწერას იღებს
function hydrate(root) {
  root.querySelectorAll?.('img[data-texts]:not([data-painted])').forEach(img => {
    img.dataset.painted = '1';
    let texts; try { texts = JSON.parse(img.dataset.texts); } catch { return; }
    // ლოგოიანი ხატულა პატარა ზომაზე რბილად მცირდება, რომ ლოგო არ დაიკბილოს
    drawTexts(img.getAttribute('src'), texts).then(url => { img.src = url; if (texts.some(t => t.logo)) img.classList.add('has-logo'); }).catch(() => {});
  });
  root.querySelectorAll?.('img[data-tpl]:not([data-painted])').forEach(img => {
    img.dataset.painted = '1';
    garmentUrl(img.dataset.tpl, img.dataset.color, img.dataset.fur === '1', img.dataset.long === '1' || +img.dataset.long || false).then(url => { img.src = url; img.classList.add('ready'); }).catch(() => {});
  });
}
export function watchGarments(root = document.body) {
  hydrate(root);
  new MutationObserver(muts => muts.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && hydrate(n.matches?.('img[data-tpl], img[data-texts]') ? n.parentNode : n))))
    .observe(root, { childList: true, subtree: true });
}
