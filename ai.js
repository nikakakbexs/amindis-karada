// ხელოვნური ინტელექტი: ტანსაცმლის ამოცნობა და ჩაცმულობის შერჩევა.
// ორი შესაძლო AI: Claude (ANTHROPIC_API_KEY) ან Google Gemini (GEMINI_API_KEY, აქვს უფასო ლიმიტი).
// არჩევა: AI_PROVIDER=claude|gemini; თუ არ არის მითითებული, გამოიყენება ის, რომლის გასაღებიც არსებობს.
// გასაღების გარეშე საიტი მაინც მუშაობს: ველებს მომხმარებელი ავსებს, ჩაცმულობას კი წესები არჩევს.
import { templateFor, fixSubtype } from './public/garments.js';

export const CATEGORIES = ['top', 'bottom', 'outer', 'dress', 'shoes', 'accessory'];
export const STYLES = ['casual', 'smart', 'sport', 'formal'];
export const COLORS = ['black', 'white', 'gray', 'beige', 'brown', 'navy', 'blue', 'lightblue',
  'green', 'olive', 'red', 'burgundy', 'pink', 'purple', 'yellow', 'orange', 'multicolor'];
const NEUTRALS = new Set(['black', 'white', 'gray', 'beige', 'brown', 'navy']);

const CLAUDE_MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-5';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';
// სწრაფი მოდელი ნაგულისხმევად; თუ ის გადატვირთულია, ვცდით მეორეს
const GEMINI_FALLBACK = process.env.GEMINI_FALLBACK_MODEL || 'gemini-flash-latest';
// ხატვა და ფოტოების შედარება მხოლოდ ძლიერ მოდელს გამოსდის: თუ პირველი გადატვირთულია ან დღის ლიმიტი ამოიწურა,
// ჯერ მეორე ძლიერ მოდელს ვცდით (იგივე ფასი, ცალკე ლიმიტი) და მხოლოდ ბოლოს სწრაფს
const GEMINI_STRONG_2 = process.env.GEMINI_STRONG_FALLBACK_MODEL || 'gemini-3.6-flash';
const LANG_NAMES = { ka: 'Georgian', en: 'English' };

export function aiProvider() {
  const want = (process.env.AI_PROVIDER || '').toLowerCase();
  const hasClaude = !!process.env.ANTHROPIC_API_KEY, hasGemini = !!process.env.GEMINI_API_KEY;
  if (want === 'claude') return hasClaude ? 'claude' : null;
  if (want === 'gemini') return hasGemini ? 'gemini' : null;
  return hasClaude ? 'claude' : hasGemini ? 'gemini' : null;
}
export const aiEnabled = () => !!aiProvider();

let claude = null, gemini = null;
// AI-ს ბიბლიოთეკები დიდია: იტვირთება მხოლოდ მაშინ, როცა AI მართლა გვჭირდება (სხვა მოთხოვნები სწრაფად იწყება)
const getGemini = async () => (gemini ??= new (await import('@google/genai')).GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: 'v1beta' }));
const getClaude = async () => (claude ??= new (await import('@anthropic-ai/sdk')).default({ timeout: 90000, maxRetries: 1 }));

// ერთიანი გამოძახება ორივე AI-სთვის. აბრუნებს პასუხის ტექსტს.
// image: { base64, mediaType } | null;  search: ინტერნეტში ძიება;  schema: JSON სქემა პასუხისთვის.
async function generate({ system, prompt, image = null, images = [], search = false, schema = null, effort = 'medium', model = null, lowRes = false, think = null, tryMs = 30000, strongOnly = false, trace = [] }) { // trace: რომელი მოდელი ვცადეთ და რა მოხდა (ლიმიტის დასათვლელად)
  const imgs = image ? [image, ...images] : images;
  const provider = aiProvider();
  if (provider === 'gemini') {
    await getGemini();
    const parts = [];
    for (const im of imgs) parts.push({ inlineData: { mimeType: im.mediaType, data: im.base64 } });
    parts.push({ text: prompt });
    // თითო მცდელობას 30 წამი; ჯამში ~90 წამზე მეტს არ ველოდებით (მომხმარებელი დიდხანს არ უნდა ელოდოს)
    const config = { httpOptions: { timeout: tryMs } };
    const started = Date.now();
    if (system) config.systemInstruction = system;
    // პატარა ესკიზებს სრული დეტალები არ სჭირდება: ფოტოზე 1120-ის ნაცვლად 280 ტოკენი
    if (lowRes) config.mediaResolution = 'MEDIA_RESOLUTION_LOW';
    // Google ძიება უფასო ლიმიტში ხშირად მიუწვდომელია (429): მაშინ ვცდით ძიების გარეშე
    let useSearch = search && process.env.GEMINI_SEARCH !== '0';
    if (useSearch) config.tools = [{ googleSearch: {} }];
    else if (schema) { config.responseMimeType = 'application/json'; config.responseJsonSchema = schema; }
    let res, lastErr;
    // strongOnly: სწრაფ (ნახატში სუსტ) მოდელზე არ გადავდივართ, ჯობია შეცდომა და მოგვიანებით ხელახლა ცდა
    const models = model ? [model, GEMINI_STRONG_2, ...(strongOnly ? [] : [GEMINI_MODEL])] : [GEMINI_MODEL, GEMINI_FALLBACK, GEMINI_MODEL];
    for (let i = 0; i < models.length; i++) {
      // „ფიქრის“ დონე მხოლოდ ძლიერ მოდელს ეხება (სწრაფი ისედაც მინიმალურად ფიქრობს); ფიქრიც ფასიანი ტოკენია
      if (think && models[i] !== GEMINI_MODEL) config.thinkingConfig = { thinkingLevel: think }; else delete config.thinkingConfig;
      try { res = await gemini.models.generateContent({ model: models[i], contents: [{ role: 'user', parts }], config }); trace.push(`${models[i]}:ok`); break; }
      catch (err) {
        lastErr = err; trace.push(`${models[i]}:${err.status || (/abort|timeout/i.test(`${err.name} ${err.message}`) ? 'timeout' : 'error')}`);
        // ძიება არ არის ხელმისაწვდომი: იგივე მოდელით ვცდით ძიების გარეშე
        if (useSearch && err.status === 429) { useSearch = false; delete config.tools; i--; continue; }
        const slow = !err.status && /abort|timeout/i.test(`${err.name} ${err.message}`); // ჩვენი 30 წამი გავიდა
        if ((!slow && ![429, 500, 503, 504].includes(err.status)) || Date.now() - started > tryMs * 2 + 5000) throw err;
        await new Promise(r => setTimeout(r, 1000));
      }
    }
    if (!res) throw lastErr;
    if (!res.text) throw new Error(`Gemini returned no text (${res.candidates?.[0]?.finishReason || 'unknown'})`);
    return res.text;
  }
  if (provider === 'claude') {
    await getClaude();
    const content = [];
    for (const im of imgs) content.push({ type: 'image', source: { type: 'base64', media_type: im.mediaType, data: im.base64 } });
    content.push({ type: 'text', text: prompt });
    let messages = [{ role: 'user', content }];
    for (let i = 0; i < 4; i++) {
      // fallbacks: თუ მოდელი უარს იტყვის, API თავად ცდის სხვა მოდელს.
      const res = await claude.beta.messages.create({
        model: CLAUDE_MODEL,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        max_tokens: 16000,
        thinking: { type: 'adaptive' },
        output_config: schema && !search ? { effort, format: { type: 'json_schema', schema } } : { effort },
        ...(system ? { system } : {}),
        ...(search ? { tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: 5 }] } : {}),
        messages,
      });
      if (res.stop_reason === 'refusal') throw new Error('AI declined the request');
      if (res.stop_reason !== 'pause_turn') return res.content.filter(b => b.type === 'text').map(b => b.text).join('\n');
      // ხანგრძლივი ვებ-ძიება: ვაგრძელებთ იქიდან, სადაც შეჩერდა
      messages = [...messages, { role: 'assistant', content: res.content }];
    }
    throw new Error('AI did not finish');
  }
  throw new Error('no AI configured');
}

function extractJson(text) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  return JSON.parse(body);
}

const ITEM_SCHEMA_TEXT = `{
  "found_online": boolean,            // label mode: did you find this exact product online?
  "name": string,                     // short item name, in ${'{LANG}'}, e.g. "თეთრი ბამბის მაისური"
  "brand": string | null,
  "category": one of ${JSON.stringify(CATEGORIES)},
  "subtype": string,                  // e.g. "t-shirt", "long-sleeve turtleneck", "half-zip turtleneck", "sweater", "jeans", "trousers", "hoodie", "sports trainers" (sporty shoe with a thick sole; in Georgian „ბოტასი“), "flat sneakers" (thin flat sole; in Georgian „კედი“)
                                      // bottoms: "shorts" ONLY if the legs clearly end above the knee; full-length legs are "trousers"/"jeans"
  "colors": array of 1-3 from ${JSON.stringify(COLORS)},
  "material": string | null,          // e.g. "100% cotton"
  "warmth": integer 1-5,              // 1 = very light summer, 2 = light, 3 = mid-season, 4 = warm, 5 = heavy winter.
                                      // Judge from the fabric composition and thickness when the label shows them (linen/thin cotton
                                      // tee 1-2, thin polyester fleece or cotton zip-up 3, wool knit 3-4, down/padded/sherpa-lined 4-5).
                                      // Without composition use the garment type: short-sleeve top 2, long-sleeve top 2-3,
                                      // sweater/hoodie/zip-up/fleece/light jacket 3, winter jacket/parka/coat 4, heavy down/fur 5
  "waterproof": boolean,
  "style": one of ${JSON.stringify(STYLES)},
  "product_url": string | null,       // page you found, label mode only
  "article_code": string | null,      // label mode: the article/style/model number printed on the label, exactly as written
  "barcode": string | null,           // label mode: EAN/UPC barcode digits (8, 12 or 13 digits) if a barcode or its number is visible
  "brand_domain": string | null,      // label mode: the brand's official online shop domain, e.g. "lcw.com", "giordano.com"
  "color_visible": boolean,           // true only if the garment fabric itself is clearly visible in the photo
  "search_query": string | null       // label mode: best web image-search query to find this exact product photo,
                                      // e.g. "Giordano 01026802 t-shirt" (brand + article code + garment type, in English)
}`;

export async function analyzeItem({ imageBase64, mediaType, mode, lang = 'ka' }) {
  const L = LANG_NAMES[lang] || 'Georgian';
  const schema = ITEM_SCHEMA_TEXT.replaceAll('{LANG}', L);
  const task = mode === 'label'
    ? `This photo shows the inside care/brand label of a clothing item (e.g. LC Waikiki, Giordano). Read the brand, article/model number, size, and fabric composition from the label. Then, if a web search tool is available, use it to find this exact product online (the brand's site or a shop) and learn what the garment is: type, color, fit. If you cannot search or cannot find it, infer what you reliably can from the label and your own knowledge of the brand and set found_online to false. Never invent a product URL. Read any barcode digits carefully, digit by digit. A care label usually does not show the garment's color: take colors only from fabric clearly visible around the label, and set color_visible to false if you cannot see it.`
    : `This photo shows a clothing item. Identify what it is and describe it.`;

  const text = await generate({
    image: { base64: imageBase64, mediaType },
    search: mode === 'label',
    effort: mode === 'label' ? 'medium' : 'low',
    prompt: `${task}\n\nReply with only a JSON object in a \`\`\`json block, with these fields:\n${schema}`,
  });
  return typeWarmth(normalizeItem(extractJson(text)));
}

// შემადგენლობა უცნობია (მხოლოდ ფოტო): სითბოს ტიპით ვსაზღვრავთ, რომ მაგ. მოსაცმელი „თბილ ქურთუკად“ არ ჩაითვალოს.
// შემადგენლობა თუ იარლიყიდან ვიცით, AI-ს შეფასება რჩება
const TYPE_WARMTH = { zipup: [3, 3], hoodie: [3, 3], sweater: [2, 3], turtleneck: [3, 3], zipneck: [3, 3], tshirt: [1, 2],
  jacket: [4, 5], hooded: [4, 5], parka: [4, 5], coat: [4, 5], sherpa: [4, 4], bomber: [3, 4], leather: [3, 4] };
export function typeWarmth(item) {
  if (item.material) return item;
  const range = TYPE_WARMTH[templateFor(item)];
  if (!range) return item;
  return { ...item, warmth: Math.min(range[1], Math.max(range[0], item.warmth)) };
}

export function normalizeItem(x = {}) {
  const clampInt = (v, lo, hi, d) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : d;
  const colors = (Array.isArray(x.colors) ? x.colors : []).filter(c => COLORS.includes(c)).slice(0, 3);
  const it = {
    name: String(x.name || '').slice(0, 120),
    brand: x.brand ? String(x.brand).slice(0, 80) : null,
    category: CATEGORIES.includes(x.category) ? x.category : 'top',
    subtype: x.subtype ? String(x.subtype).slice(0, 60) : null,
    colors: colors.length ? colors : ['multicolor'],
    material: x.material ? String(x.material).slice(0, 120) : null,
    warmth: clampInt(x.warmth, 1, 5, 3),
    waterproof: !!x.waterproof,
    style: STYLES.includes(x.style) ? x.style : 'casual',
    product_url: typeof x.product_url === 'string' && /^https?:\/\//.test(x.product_url) ? x.product_url : null,
    found_online: !!x.found_online,
    article_code: x.article_code ? String(x.article_code).slice(0, 60) : null,
    search_query: x.search_query ? String(x.search_query).slice(0, 150) : null,
    barcode: /^\d{8,14}$/.test(String(x.barcode || '').replace(/\s/g, '')) ? String(x.barcode).replace(/\s/g, '') : null,
    brand_domain: x.brand_domain ? String(x.brand_domain).slice(0, 80) : null,
    color_visible: x.color_visible !== false,
  };
  return { ...it, subtype: fixSubtype(it) };
}

// ---------- ჩაცმულობის შერჩევა ----------

const OUTFIT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['outfits', 'tip'],
  properties: {
    outfits: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'item_ids', 'reason'],
        properties: {
          title: { type: 'string' },
          item_ids: { type: 'array', items: { type: 'integer' } },
          reason: { type: 'string' },
        },
      },
    },
    tip: { type: 'string' },
  },
};

export async function suggestOutfits({ items, day, hours = [], occasion, lang = 'ka' }) {
  const L = LANG_NAMES[lang] || 'Georgian';
  const wardrobe = items.map(i => ({
    id: i.id, name: i.name, brand: i.brand, category: i.category, subtype: i.subtype,
    colors: i.colors, material: i.material, warmth: i.warmth, waterproof: i.waterproof,
    style: i.style,
  }));
  const text = await generate({
    schema: OUTFIT_SCHEMA,
    effort: 'medium',
    system: `You are a personal stylist with excellent, modern taste. You dress people only from the clothes they own. Rules:
- Dress for the next 24 hours first: feels-like temperature, rain chance, wind, and how much it changes over the day (suggest layers that can come off).
- Then taste: coherent color palette (neutrals anchor, at most one or two accent colors, no clashing), matching formality across pieces, sensible proportions and textures. Never just pile random items together.
- A complete outfit is either top + bottom, or a dress, plus shoes if any are owned, plus outerwear when it is cool or wet. Use only ids from the wardrobe, and each category at most once (layering a top under outerwear is fine).
- Give 1 to 3 distinct outfits, best first. If the wardrobe is missing something the weather needs (e.g. no waterproof jacket in rain), say so in the tip.
- Write title, reason and tip in ${L}. Keep reason to 1-2 warm, specific sentences that explain the color and weather logic.${occasionRule(occasion)}`,
    prompt: `Weather for the next 24 hours (summary): ${JSON.stringify(day)}
Every 3 hours: ${JSON.stringify(hours.filter((_, i) => i % 3 === 0).map(h => ({ time: h.time.slice(11, 16), temp: h.temp, feels: h.feels_like, rain: h.rain_chance, sky: h.condition })))}\nOccasion: ${occasion || 'everyday'}\nWardrobe: ${JSON.stringify(wardrobe)}`,
  });
  const parsed = extractJson(text);
  const ids = new Set(items.map(i => i.id));
  parsed.outfits = (parsed.outfits || [])
    .map(o => ({ ...o, item_ids: o.item_ids.filter(id => ids.has(id)) }))
    .filter(o => o.item_ids.length);
  return { ...parsed, by: 'ai' };
}

// „პაემანი“: ცოტა უფრო მოწესრიგებული ლუქი; საღამოს თუ აცივდება, მოსაცმელი ისე უნდა ათხოვოს, რომ თვითონ არ შესცივდეს
const DATE_RULE = `
- The occasion is a romantic date: make the outfit attractive and a little more polished than everyday, but relaxed and natural. If it will feel like 16 degrees or less at any time between 18:00 and midnight, include a light removable outer layer AND a warm enough top under it, so the user can lend the outer layer to their date and still not be cold; say exactly this in the reason. If it stays warm, do not mention lending.`;
const occasionRule = o => (o === 'date' ? DATE_RULE : '');

// ერთი ნივთი სარეცხშია: სეტში მხოლოდ ის იცვლება, ისე რომ სტილი და ფერები შეეხამოს დანარჩენს.
// თუ შესაფერისი შემცვლელი არ არის, AI ახალ, მთლიან სეტს აწყობს.
const REPLACE_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['item_ids', 'title', 'reason', 'replaced_only'],
  properties: {
    item_ids: { type: 'array', items: { type: 'integer' } },
    title: { type: 'string' }, reason: { type: 'string' }, replaced_only: { type: 'boolean' },
  },
};

export async function replaceInOutfit({ items, keep, removed, day, occasion, lang = 'ka' }) {
  const L = LANG_NAMES[lang] || 'Georgian';
  const slim = i => ({ id: i.id, name: i.name, brand: i.brand, category: i.category, subtype: i.subtype, colors: i.colors,
    material: i.material, warmth: i.warmth, waterproof: i.waterproof, style: i.style });
  const text = await generate({
    schema: REPLACE_SCHEMA,
    effort: 'low',
    system: `You are a personal stylist with excellent, modern taste. The user was wearing a chosen outfit, but one piece is in the laundry / not at hand right now.
- Prefer to replace ONLY that piece with an item from the available wardrobe that fills the same role (usually the same category) and keeps the outfit coherent: color palette, formality, textures, and the weather. Keep all the other pieces (replaced_only = true).
- If nothing available fits that role well enough, build a completely new, tasteful outfit from the available wardrobe instead (replaced_only = false). If the removed piece simply is not needed, you may drop it.
- Use only ids from the available wardrobe, each category at most once (a top under outerwear is fine).
- Write title and a 1-2 sentence reason (why this piece matches the rest) in ${L}.${occasionRule(occasion)}`,
    prompt: `Weather for the next 24 hours: ${JSON.stringify(day)}\nOccasion: ${occasion || 'everyday'}
Piece in the laundry: ${JSON.stringify(slim(removed))}\nPieces still in the outfit: ${JSON.stringify(keep.map(slim))}
Available wardrobe: ${JSON.stringify(items.map(slim))}`,
  });
  const parsed = extractJson(text);
  const ids = new Set(items.map(i => i.id));
  return { ...parsed, item_ids: [...new Set((parsed.item_ids || []).filter(id => ids.has(id)))], by: 'ai' };
}

// იგივე წესებით: იმავე კატეგორიის ყველაზე მსგავსი სითბოს და შეხამებული ფერის ნივთი
export function ruleReplace({ items, keep, removed, day }) {
  const tw = targetWarmth((day.feels_min + day.feels_max) / 2);
  const cands = items.filter(i => i.category === removed.category && !keep.some(k => k.id === i.id));
  const score = i => -Math.abs(i.warmth - (removed.warmth || tw)) - 1.5 * keep.reduce((s, k) => s + colorClash(i, k), 0)
    + (i.style === removed.style ? 0.5 : 0);
  const best = cands.sort((a, b) => score(b) - score(a))[0];
  return { item_ids: [...keep.map(k => k.id), ...(best ? [best.id] : [])], title: null, reason: null, replaced_only: true, by: 'rules' };
}

// წესებზე დაფუძნებული შერჩევა (AI-ს გარეშე ან შეცდომისას)
export function targetWarmth(feels) {
  if (feels >= 24) return 1;
  if (feels >= 18) return 2;
  if (feels >= 12) return 3;
  if (feels >= 5) return 4;
  return 5;
}

function colorClash(a, b) {
  const pa = a.colors.filter(c => !NEUTRALS.has(c));
  const pb = b.colors.filter(c => !NEUTRALS.has(c));
  if (!pa.length || !pb.length) return 0;
  return pa.some(c => pb.includes(c)) ? 0 : 1; // ორი სხვადასხვა კაშკაშა ფერი
}

export function ruleOutfits({ items, day, occasion }) {
  const feels = (day.feels_min + day.feels_max) / 2;
  const tw = targetWarmth(feels);
  const wet = day.rain_chance >= 50 || ['rain', 'heavy_rain', 'storm', 'sleet', 'snow', 'heavy_snow', 'drizzle'].includes(day.condition);
  const by = c => items.filter(i => i.category === c);
  const styleOk = i => !occasion || occasion === 'everyday' || i.style === occasion || i.style === 'smart';
  const fit = (i, w) => -Math.abs(i.warmth - w) + (styleOk(i) ? 0.5 : 0);

  const tops = by('top'), bottoms = by('bottom'), dresses = by('dress');
  const outers = by('outer'), shoes = by('shoes');
  const bases = [];
  for (const t of tops) for (const b of bottoms) {
    bases.push({ pieces: [t, b], score: fit(t, Math.min(tw, 4)) + fit(b, Math.min(tw, 4)) - 1.5 * colorClash(t, b) });
  }
  for (const d of dresses) bases.push({ pieces: [d], score: fit(d, Math.min(tw, 3)) + (tw >= 4 ? -1 : 0) });
  bases.sort((a, b) => b.score - a.score);

  const needOuter = tw >= 3 || wet;
  const outfits = [];
  const used = new Set();
  for (const base of bases) {
    if (outfits.length >= 3) break;
    const key = base.pieces.map(p => p.id).join('-');
    if (used.has(key)) continue;
    used.add(key);
    const pieces = [...base.pieces];
    if (needOuter && outers.length) {
      const o = [...outers].sort((a, b) =>
        (fit(b, tw) + (wet && b.waterproof ? 2.5 : 0) - colorClash(b, pieces[0])) -
        (fit(a, tw) + (wet && a.waterproof ? 2.5 : 0) - colorClash(a, pieces[0])))[0];
      pieces.push(o);
    }
    if (shoes.length) {
      const s = [...shoes].sort((a, b) => (fit(b, tw) + (wet && b.waterproof ? 1 : 0)) - (fit(a, tw) + (wet && a.waterproof ? 1 : 0)))[0];
      pieces.push(s);
    }
    outfits.push({ item_ids: pieces.map(p => p.id), title: null, reason: null });
  }
  return {
    outfits,
    by: 'rules',
    hints: {
      need_outer: needOuter && !outers.length,
      need_waterproof: wet && !outers.some(o => o.waterproof),
      empty: !bases.length,
    },
  };
}

// ძებნის შედეგების გაფილტვრა: რჩება მხოლოდ ის ფოტოები, სადაც იგივე ტიპის ტანსაცმელია.
// აბრუნებს დასატოვებელი ფოტოების ინდექსებს (images მასივში).
const KEEP_SCHEMA = { type: 'object', additionalProperties: false, required: ['keep', 'packshot'],
  properties: { keep: { type: 'array', items: { type: 'integer' } }, packshot: { type: 'array', items: { type: 'integer' } } } };

// აბრუნებს { keep, packshot }: keep — სწორი ტიპის ტანსაცმელი, packshot — მათგან ის, სადაც ნივთი მარტოა (ადამიანის გარეშე)
export async function filterGarmentImages({ images, category, subtype, color }) {
  const text = await generate({
    images,
    lowRes: true,
    schema: KEEP_SCHEMA,
    effort: 'low',
    prompt: `These ${images.length} images (numbered 0 to ${images.length - 1} in order) are web search results for a clothing item: `
      + `${subtype || category}${color ? `, color ${color}` : ''}. Keep an image only if its main subject is a garment of that same type `
      + `(${subtype || category}), shown as a product photo or worn by a model. Drop everything else: food, people without that garment, `
      + `accessories, bags, shoes (unless shoes are searched), logos, text, stores, other garment types, collages of several products. `
      + `Then list in "packshot" the kept images where the garment is shown ALONE: no person, no body parts, no mannequin, `
      + `flat lay, ghost mannequin or hanging, on a plain background. Reply as JSON {"keep": [indices], "packshot": [indices]}.`,
  });
  const r = extractJson(text);
  const ok = a => (Array.isArray(a) ? a.filter(i => Number.isInteger(i) && i >= 0 && i < images.length) : []);
  if (!Array.isArray(r.keep)) return null;
  const keep = ok(r.keep);
  return { keep, packshot: ok(r.packshot).filter(i => keep.includes(i)) };
}

const BOX_SCHEMA = { type: 'object', additionalProperties: false, required: ['found', 'worn', 'complete', 'fur', 'hood', 'seams', 'hem', 'plain', 'fabric', 'fur_color', 'fur_name', 'lining', 'kind', 'box_2d'],
  properties: { found: { type: 'boolean' }, worn: { type: 'boolean' }, complete: { type: 'boolean' }, fur: { type: 'boolean' }, hood: { type: 'boolean' }, seams: { type: 'integer' }, hem: { type: 'string', enum: ['', 'waist', 'hip', 'thigh', 'knee', 'calf', 'ankle'] }, plain: { type: 'boolean' }, fabric: { type: 'string' }, fur_color: { type: 'string' }, fur_name: { type: 'string', enum: ['', 'white', 'cream', 'beige', 'grey', 'brown', 'black', 'other'] }, lining: { type: 'string' }, kind: { type: 'string' }, side: { type: 'boolean' },
    box_2d: { type: 'array', items: { type: 'integer' } },
    texts: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['text', 'box_2d', 'color', 'sure'],
      properties: { text: { type: 'string' }, box_2d: { type: 'array', items: { type: 'integer' } }, color: { type: 'string' }, sure: { type: 'boolean' } } } },
    graphics: { type: 'array', items: { type: 'array', items: { type: 'integer' } } } } };

// ნივთის ადგილი ფოტოზე: { found, worn (აცვია ადამიანს), box: [ymin, xmin, ymax, xmax] 0..1000 }
export async function garmentBox({ image, category, subtype, color }) {
  const text = await generate({
    image,
    schema: BOX_SCHEMA,
    effort: 'low',
    prompt: `Find the ${color ? color + ' ' : ''}${subtype || category} in this image. "found": is it there. `
      + `"worn": is it worn by a person or shown on a body (true) or shown alone (false). `
      + `"complete": is the WHOLE garment visible, nothing cut off by the frame or hidden (by hair, arms, bags, other clothes)? `
      + `"box_2d": tight bounding box of only that garment as [ymin, xmin, ymax, xmax], each 0-1000. `
      + `"texts": every inscription printed or embroidered on the FRONT of that garment (words, brand name, numbers), `
      + `one entry per line of text: "text" exactly as written (same letters, case, language), "box_2d" its tight box `
      + `[ymin, xmin, ymax, xmax] 0-1000 in the image, "color" the text color as #rrggbb, "sure": true ONLY if every letter is clearly readable in the photo `
      + `(false if blurry, small, folded, partly hidden or you are guessing; never invent or complete words). Only text that is part of the garment's printed/embroidered design: `
      + `skip care labels, hang tags, size tags, stickers, sewn-in brand labels and logos without letters. Empty array if none. `
      + `"graphics": tight boxes [ymin, xmin, ymax, xmax] 0-1000 of every printed or embroidered picture, logo, emblem or pattern area `
      + `that is part of the garment's design on the FRONT (not tags, labels, stickers, price tags, reflections, wrinkles or shadows). Empty array if none. `
      + `"fur": true if the garment has visible fur, faux fur, sherpa or shearling (trim on the hood or collar, fur collar, fluffy lining showing at cuffs or collar), else false. `
      + `Only for a jacket or coat: "hood": true if it has a hood (also when folded back or lying flat; a fur-lined opening above the shoulders is a hood). `
      + `"seams": look closely at the front panels and sleeves and count the horizontal stitched quilting lines (puffy padded sections between them); 0 if the fabric is smooth. `
      + `"hem": where the jacket would end on a person: waist, hip, thigh or knee (compare the body length with the sleeves: hem about level with the cuffs = hip, clearly longer = thigh). `
      + `Also for a dress or skirt: where its hem ends on a person: thigh (mini), knee, calf (midi) or ankle (maxi); judge the length relative to the waist width. `
      + `"plain": true if the whole outer fabric is ONE single color (ignore fur, lining, zippers, buttons, tags, labels, small logos, shadows), false for color blocks, stripes, checks or patterns. `
      + `"fabric": the typical color of the outer fabric (not a highlight, not a shadow; correct the photo's color cast), "fur_color": the color of the visible fur ("" if none), `
      + `"fur_name": its everyday name, one of white (pure snow white), cream (off-white, ivory, natural sheep-wool white, also when shade makes it look greyish), beige, grey (clearly grey or silver), brown, black, other, "" if no fur, `
      + `"lining": the color of the smooth inner lining seen through the opening ("" if not visible), each as #rrggbb. `
      + `"kind": only for a jacket or coat, its style, one of: "puffer" (quilted or padded jacket, stitched horizontal seams, no hood), `
      + `"hooded" (padded or quilted winter jacket WITH a hood, with or without fur: puffy filling or at least two horizontal stitched seams across the body or sleeves; choose it even if it has big flap pockets), `
      + `"parka" (hooded winter jacket with SMOOTH outer fabric without horizontal quilting seams, usually reaching the thighs, often fur on the hood, big pockets), `
      + `"sherpa" (denim / trucker / corduroy / suede jacket, often with a fur or sherpa collar or lining), "bomber" (short, ribbed collar, cuffs and hem), `
      + `"leather" (leather or faux leather biker or moto jacket), "coat" (wool overcoat, trench or pea coat with lapels), `
      + `"zipup" (light thin zip-up jacket or cardigan without hood and without padding: zip sweatshirt, track jacket, fleece, knit cardigan, light cotton zip jacket), `
      + `"other" (blazer, vest, windbreaker, rain jacket, anything else). `
      + `For a top (not a jacket), "kind" is one of: "tee" (short-sleeve t-shirt or polo), "longsleeve" (long-sleeve crew or v-neck top, no high collar), `
      + `"sweater" (knit sweater or sweatshirt with a round neck), "hoodie" (has a hood), "turtleneck" (long sleeves, high folded or roll collar, no zipper), `
      + `"zipneck" (long sleeves, high stand-up collar with a zipper at the neck: half-zip, quarter-zip, zip mock neck), "zipup" (zipper all the way down the front, no hood), `
      + `"shirt" (long-sleeve button-up shirt with a turn-down collar and buttons all the way down the front: dress shirt, oxford, flannel, denim shirt), "other" (short-sleeve button shirt, blouse, tank top, anything else). `
      + `Look at the photo itself: sleeves length, collar height and whether there is a zipper. `
      + `For a bottom garment (trousers, jeans, shorts, skirt), "kind" is one of: "trousers" (the legs reach the ankles or close to them, full length; `
      + `also when the legs are folded, bunched or the photo is taken from an angle), "knee" (legs end around the knee or mid-calf: capri, bermuda), `
      + `"shorts" (legs end clearly above the knee), "pleated" (skirt with pressed pleats all around), "pencil" (narrow straight or tight skirt, also most denim and leather skirts), "flared" (any other skirt, wider at the hem), "other". Judge the leg length relative to the waistband width and the rise, not the photo's shape. `
      + `For shoes, "kind" is one of: "trainer" (sporty low-top shoe with a thick or layered sole: running, basketball, tennis or lifestyle trainers, e.g. Air Force, Air Max, New Balance), `
      + `"sneaker" (casual low-top with a thin flat sole: canvas shoes, plimsolls, skate shoes, slim retro sneakers like Samba), "hightop" (sneaker or trainer covering the ankle), `
      + `"laceboot" (boot with laces), "boot" (any boot without laces: chelsea, rain, tall), "loafer" (slip-on with a strap or tassel, moccasin), "oxford" (oxford, derby, brogue, ballet flat, other flat dress shoe), `
      + `"heel" (pumps and other high heels), "sandal" (straps, open), "slide" (slides, flip-flops, slippers), "other"; `
      + `and "side": true only if the photo shows exactly ONE shoe in a clean side profile (not a pair, not from above, not at an angle), else false. `
      + `For a dress, "kind" is one of: "sleeveless" (no sleeves, straps), "shortsleeve", "longsleeve" (also 3/4 sleeves), "jumpsuit" (has legs: jumpsuit, overalls, romper). `
      + `"" for other garments. `
      + `Reply as JSON {"found": bool, "worn": bool, "complete": bool, "fur": bool, "hood": bool, "seams": number, "hem": string, "plain": bool, "fabric": string, "fur_color": string, "fur_name": string, "lining": string, "kind": string, "side": bool, "box_2d": [..], "texts": [..], "graphics": [..]}.`,
  });
  const r = extractJson(text);
  const b = Array.isArray(r.box_2d) && r.box_2d.length === 4 && r.box_2d.every(Number.isFinite) ? r.box_2d.map(Number) : null;
  const valid = b && b[2] > b[0] && b[3] > b[1];
  // წარწერების ადგილი ნივთის ჩარჩოს მიმართ (0..1), რომ ნებისმიერ ნახატზე ზუსტად დაჯდეს
  const fx = v => Math.min(1, Math.max(0, (v - b[1]) / (b[3] - b[1]))), fy = v => Math.min(1, Math.max(0, (v - b[0]) / (b[2] - b[0])));
  const rel = tb => (Array.isArray(tb) && tb.length === 4 && tb.every(Number.isFinite) && tb[2] > tb[0] && tb[3] > tb[1])
    ? { x: fx(tb[1]), y: fy(tb[0]), w: fx(tb[3]) - fx(tb[1]), h: fy(tb[2]) - fy(tb[0]) } : null;
  // ნახატების/ლოგოების ადგილი: იქ ფოტოს ფერები ნამდვილია, სხვაგან პატარა ლაქები ნაგავია (cleanup.js)
  const graphics = !valid ? [] : (Array.isArray(r.graphics) ? r.graphics : []).map(g => rel(g?.map?.(Number)))
    .filter(g => g && g.w > 0.01 && g.h > 0.01 && g.w < 0.95).slice(0, 8);
  const texts = !valid ? [] : (Array.isArray(r.texts) ? r.texts : []).map(t => {
    const tb = Array.isArray(t?.box_2d) && t.box_2d.length === 4 ? t.box_2d.map(Number) : null;
    // ვერ ამოიკითხა ზუსტად: ტექსტი ცარიელია. ადგილი მაინც ვიცით და ბუნდოვან ასოებს ნახატიდან ვშლით
    const text = t?.sure === true ? String(t?.text || '').trim().slice(0, 40) : '';
    if (!tb || !tb.every(Number.isFinite) || tb[2] <= tb[0] || tb[3] <= tb[1]) return null;
    const box = { x: fx(tb[1]), y: fy(tb[0]), w: fx(tb[3]) - fx(tb[1]), h: fy(tb[2]) - fy(tb[0]) };
    if (box.w < 0.02 || box.h < 0.01) return null;
    return { text, ...box, color: /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : '#ffffff' };
  }).filter(Boolean).slice(0, 6);
  // ნივთის ნამდვილი ფერები: დახრილად ან რთულ ფონზე გადაღებულ ფოტოზე ბრაუზერი ადგილით ვერ ხვდება, სად არის ბეწვი და სარჩული
  const hexOk = v => (/^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : undefined);
  const look = hexOk(r.fabric) ? { plain: r.plain === true, fabric: hexOk(r.fabric), fur: hexOk(r.fur_color), furName: r.fur_name || undefined, lining: hexOk(r.lining) } : undefined;
  // კაპიუშონიანი დაბმული ქურთუკი: AI მას ხშირად „პარკას“ ეძახის, ამიტომ სახელს კი არა, სიგრძეს (თეძომდე) და ნაკერებს ვენდობით
  if (r.hood === true && (/^(puffer|hooded)$/i.test(r.kind) || (/^parka$/i.test(r.kind) && (r.hem === 'hip' || r.hem === 'waist' || (r.seams >= 2 && r.hem !== 'knee'))))) r.kind = 'hooded';
  return { found: !!r.found, worn: !!r.worn, hood: r.hood === true, seams: r.seams, hem: r.hem, look, complete: r.complete !== false, fur: typeof r.fur === 'boolean' ? r.fur : undefined, kind: typeof r.kind === 'string' ? r.kind.toLowerCase().trim() : '', side: typeof r.side === 'boolean' ? r.side : undefined, box: valid ? b : null, texts, graphics };
}

// ნივთის „კატალოგის ფოტო“ (მხოლოდ ნივთი, თეთრ ფონზე) Gemini-ს ფოტოს რედაქტირების მოდელით.
// უფასო ლიმიტში ეს მოდელი ხელმისაწვდომი არ არის (429): მაშინ null-ს ვაბრუნებთ და აღარ ვცდით.
const GEMINI_IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-lite-image';
let imageEditOff = process.env.IMAGE_EDIT === '0';
export async function packshotImage({ image, category, subtype, color }) {
  if (imageEditOff || aiProvider() !== 'gemini') return null;
  await getGemini();
  try {
    const res = await gemini.models.generateContent({
      model: GEMINI_IMAGE_MODEL,
      contents: [{ role: 'user', parts: [{ inlineData: { mimeType: image.mediaType, data: image.base64 } }, { text:
        `Create an e-commerce product packshot of only the ${color ? color + ' ' : ''}${subtype || category} from this photo: `
        + 'the garment alone, front view, centered, no person, no body, no mannequin, no hanger, pure white background. '
        + 'Keep its exact color, fabric, print, logo and details unchanged.' }] }],
      config: { responseModalities: ['IMAGE'], httpOptions: { timeout: 45000 } },
    });
    const part = res.candidates?.[0]?.content?.parts?.find(p => p.inlineData?.data);
    return part ? { mediaType: part.inlineData.mimeType || 'image/png', base64: part.inlineData.data } : null;
  } catch (err) {
    if (err.status === 429 || err.status === 403 || err.status === 404) imageEditOff = true; // ფასიანი ან მიუწვდომელი
    console.error('packshot image failed:', err.status || '', String(err.message).slice(0, 120));
    return null;
  }
}

// ---------- 2D ნახატი ----------
// AI ნივთის ფოტოს უყურებს და ხატავს ბრტყელ 2D ნახატს (SVG) ერთიან სტილში. ყველა ნახატი ერთ „სხეულზეა“
// დახატული (viewBox 0 0 300 660, იგივე კოორდინატები, რაც public/mannequin.svg-ს აქვს), ამიტომ
// ჩაცმულობა მანეკენზე უბრალოდ ფენებად ეწყობა და ყველაფერი თავის ადგილას ჯდება.
const GEMINI_DRAW_MODEL = process.env.GEMINI_DRAW_MODEL || 'gemini-flash-latest';
// სხეულის ვერსია: როცა პერსონაჟი იცვლება, ძველი ნახატები აღარ ერგება და თავიდან იხატება
export const BODY_VERSION = 2;
const BODY_MAP = `Canvas: viewBox="0 0 300 660". The wearer is a cute cartoon character (big round head, short soft body), standing, seen from the front. Body landmarks:
- the head is a big circle centered (150,108), radius ~80 (y 30 to 186). Never draw over the face, only hats go on the head.
- neck base center (150,202); shoulder points (105,208) and (195,208); armpits (106,250) and (194,250)
- short arms hang slightly outward: left arm x 74-102, right arm x 198-226; elbows y 285; wrists y 350; round hands y 350-375
- waist from (112,330) to (188,330); hips from (100,372) to (200,372); crotch (150,392)
- short legs: left leg x 104-148, right leg x 152-196; knees y 470; ankles y 555
- feet: y 555 to 588, left foot centered x 126 (52 wide), right foot centered x 174, toes pointing at the viewer
Typical lengths: crop top hem y 330, normal top/shirt hem y 385, hoodie/sweater hem y 395, jacket/blazer hem y 405,
short sleeves end at y 265, long sleeves end at the wrists y 350, coat hem at knee y 480, long coat y 535,
shorts hem y 440, knee skirt y 475, midi y 520, full-length trousers y 557, mini dress y 430.
Clothes are drawn slightly roomy and soft, with gently rounded corners, so they suit a cartoon character, and wide enough to fully cover the body under them.`;

const DRAW_ROLE = {
  top: 'Draw the garment on the upper body, around the torso and arms, as if worn.',
  outer: 'Draw the outer layer on the upper body as if worn. If it is normally worn open (blazer, denim jacket, coat, unzipped jacket), draw it open: leave the center front gap between the two front panels EMPTY (no fill) so the clothes under it show through.',
  bottom: 'Draw the garment on the lower body, from the waist down, as if worn.',
  dress: 'Draw the dress on the body as if worn, from the shoulders down.',
  shoes: 'Draw the pair of shoes on the feet, seen from the front at a slight 3/4 angle so the shape reads well.',
  accessory: 'Draw the accessory where it is worn (cap/beanie on top of the head y 22-95, scarf around the neck y 185-235, sunglasses over the eyes at y 120).',
};

export async function drawGarment({ image, item }) {
  const desc = [item.colors?.join('/'), item.subtype || item.category, item.brand && `by ${item.brand}`, item.material && `(${item.material})`]
    .filter(Boolean).join(' ');
  const text = await generate({
    image,
    model: GEMINI_DRAW_MODEL,
    effort: 'medium',
    prompt: `Look closely at this product photo of a ${desc}. Draw THIS exact garment as a clean flat 2D fashion illustration in SVG.

${BODY_MAP}

${DRAW_ROLE[item.category] || DRAW_ROLE.top}

Style (the same for every garment, so a whole outfit looks like one set):
- cute flat cartoon look (like a children's sticker book), clean and modern, front view, garment only: NO body, NO skin, NO head, NO face, NO hands, NO character, NO background, NO text.
- fill with the garment's real color as seen in the photo (exact hex). Use one slightly darker shade of the same color for folds, inner side and shadows, and one lighter shade for subtle highlights.
- outline every shape with stroke="#5a4636" stroke-width="2" stroke-linejoin="round" stroke-linecap="round".
- draw the details you can see: collar/neckline, placket and buttons, zips, pockets, cuffs, hems, seams, belt loops, drawstrings, laces, soles; stitching as thin dashed lines (stroke-dasharray="3 3", stroke-width 0.8).
- patterns (stripes, checks, flowers) as simplified repeated shapes in the right colors; a logo only as a small simple shape, never letters.
- keep the silhouette and proportions true to the photo (slim/loose fit, length, sleeve length).
- use only: svg, g, path, rect, circle, ellipse, line, polyline, polygon, defs, linearGradient, stop. No filters, images, text, scripts or styles. Keep it under about 120 shapes.

Reply with only the SVG in a \`\`\`svg block. The root must be <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 660">.`,
  });
  const m = text.match(/```(?:svg|xml)?\s*([\s\S]*?)```/);
  const svg = sanitizeSvg(m ? m[1] : text);
  if (!svg) throw new Error('AI returned no usable SVG');
  return svg;
}

// ნივთის სრული ნახატი ადამიანის გარეშე (როცა ფოტოზე ნივთი ადამიანს აცვია ან ბოლომდე არ ჩანს).
// შედეგი SVG-ია (400x400), რომელსაც pixel.js პიქსელურ ნახატად აქცევს. ფოტოს რედაქტირება უფასოდ არ გამოდის,
// ამიტომ AI ფოტოს უყურებს და ნივთს თავიდან ხატავს: ზუსტი ფერები, ლოგო, ნახატი, ღილაკები.
export async function drawProduct({ image, item, strongOnly = false, trace = [] }) {
  const desc = [item.colors?.join('/'), item.subtype || item.category, item.brand && `by ${item.brand}`, item.material && `(${item.material})`]
    .filter(Boolean).join(' ');
  const text = await generate({
    image,
    model: GEMINI_DRAW_MODEL,
    effort: 'medium',
    // შაბლონიანი ტიპი (ჰუდი, ქურთუკი...): ფორმას შაბლონი ხატავს, ნახატიდან მხოლოდ ფერი და ნახატი მოდის, ამიტომ ნაკლები
    // „ფიქრი“ საკმარისია (3-ჯერ სწრაფი და იაფი). უშაბლონო ნივთის დეტალები პირდაპირ ნახატიდან მოდის: სრული ფიქრი, მეტი დრო
    strongOnly, trace,
    // 30 წამი ძლიერ მოდელებს დატვირთულ საათებში არ ჰყოფნიდათ (504, 2026-12-23), ამიტომ დრო მეტია და ნახატი მოკლე
    ...(templateFor(item) ? { think: 'LOW', tryMs: 50000 } : { tryMs: 55000 }),
    prompt: `This photo shows a ${desc}, maybe worn by a person or partly hidden or cut off. Draw ONLY this exact garment as a complete
e-commerce product flat in SVG: front view, laid flat (shoes: side view of one shoe, toe pointing left), the WHOLE garment visible,
centered, filling about 85% of a viewBox="0 0 400 400". No person, no skin, no hair, no hanger, no background, no shadow.
Reconstruct any hidden or cut-off parts so they match the visible ones (symmetry, same fabric).
Be faithful to the photo: exact colors (hex), proportions, neckline, sleeves, length, pockets, buttons, zips, seams, cuffs.
The logo, print or embroidery is the most important detail: draw it at its real place, size and colors (use simple shapes for letters,
e.g. thick strokes), slightly darker or contrasting so it stays visible. Draw stripes, checks and patterns accurately.
Flat colors with one darker shade for folds and shadows. Outline shapes with stroke="#1b1b1b" stroke-width="3".
Use only: svg, g, defs, pattern, clipPath, path, rect, circle, ellipse, line, polyline, polygon. No text, images, filters or styles.
${templateFor(item) ? `Keep it compact: at most about 120 simple shapes and 9000 characters, integer coordinates. Skip stitching and tiny folds;
spend the shapes on the correct colors, color blocks, logo and pattern: every stripe, and enough flowers or dots to cover the whole garment as densely as in the photo.\n` : ''}Reply with only the SVG in a \`\`\`svg block, root <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">.`,
  });
  const m = text.match(/```(?:svg|xml)?\s*([\s\S]*?)```/);
  const svg = sanitizeSvg(m ? m[1] : text, '0 0 400 400');
  if (!svg) throw new Error('AI returned no usable SVG');
  return svg;
}

// SVG-ის გასუფთავება: რჩება მხოლოდ ნებადართული ელემენტები და ატრიბუტები (სკრიპტები, ბმულები, სტილები იშლება)
const SVG_TAGS = new Set(['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'defs',
  'lineargradient', 'radialgradient', 'stop', 'pattern', 'clippath']); // pattern: AI ზოლებს და უჯრას ხშირად ასე ხატავს
const SVG_ATTRS = new Set(['xmlns', 'viewbox', 'd', 'x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'ry', 'x1', 'y1', 'x2', 'y2',
  'points', 'fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'stroke-linecap', 'stroke-dasharray', 'stroke-miterlimit',
  'opacity', 'fill-opacity', 'stroke-opacity', 'fill-rule', 'clip-rule', 'transform', 'id', 'offset', 'stop-color',
  'stop-opacity', 'gradientunits', 'gradienttransform', 'fx', 'fy', 'patternunits', 'patterncontentunits', 'patterntransform', 'clip-path', 'clippathunits']);

export function sanitizeSvg(raw, viewBox = '0 0 300 660') {
  const src = String(raw || '').replace(/<!--[\s\S]*?-->/g, '');
  const start = src.search(/<svg[\s>]/i), end = src.toLowerCase().lastIndexOf('</svg>');
  if (start < 0 || end < start) return null;
  const out = [];
  for (const m of src.slice(start, end + 6).matchAll(/<(\/?)([a-zA-Z]+)([^<>]*?)(\/?)>/g)) {
    const [, close, tagRaw, attrs, self] = m;
    const tag = tagRaw.toLowerCase();
    if (!SVG_TAGS.has(tag)) continue;
    const name = tag === 'lineargradient' ? 'linearGradient' : tag === 'radialgradient' ? 'radialGradient' : tag === 'clippath' ? 'clipPath' : tag;
    if (close) { out.push(`</${name}>`); continue; }
    const kept = [];
    for (const a of attrs.matchAll(/([a-zA-Z:-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) {
      const key = a[1].toLowerCase(), val = a[3] ?? a[4];
      if (!SVG_ATTRS.has(key)) continue;
      if (/[<>&]|javascript|expression|url\((?!\s*#)/i.test(val)) continue;
      const k = key === 'viewbox' ? 'viewBox' : key === 'gradientunits' ? 'gradientUnits' : key === 'gradienttransform' ? 'gradientTransform'
        : { patternunits: 'patternUnits', patterncontentunits: 'patternContentUnits', patterntransform: 'patternTransform', clippathunits: 'clipPathUnits' }[key] || key;
      kept.push(`${k}="${val}"`);
    }
    if (name === 'svg') { // ფესვს ყოველთვის ერთნაირი ზომა
      out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">`); continue;
    }
    out.push(`<${name}${kept.length ? ' ' + kept.join(' ') : ''}${self ? '/' : ''}>`);
  }
  const svg = out.join('');
  return /<(path|rect|circle|ellipse|polygon|polyline)/.test(svg) && svg.length < 200000 ? svg : null;
}


// ორეტაპიანი ძიების მე-2 ნაბიჯი: იარლიყით ვერ მოიძებნა, მომხმარებელმა ნივთის ფოტოც დაამატა.
// AI აერთიანებს იარლიყის ინფორმაციას (ბრენდი, კოდი, მასალა) და ფოტოზე ხილულს (ტიპი, ფერი, ლოგო, წარწერები, დეტალები)
// და აბრუნებს უკეთეს საძიებო ფრაზებს + ფოტოდან დაზუსტებულ ველებს.
const COMBINE_SCHEMA = { type: 'object', additionalProperties: false,
  required: ['queries', 'category', 'subtype', 'colors'],
  properties: {
    queries: { type: 'array', items: { type: 'string' } },
    category: { type: 'string', enum: CATEGORIES },
    subtype: { type: 'string' },
    colors: { type: 'array', items: { type: 'string', enum: COLORS } },
    name: { type: 'string' },
    model_name: { type: 'string' },
  } };

export async function combineLabelPhoto({ photo, label = {}, lang = 'ka' }) {
  const L = LANG_NAMES[lang] || 'Georgian';
  const known = Object.entries({ brand: label.brand, article_code: label.article_code, barcode: label.barcode,
    type_from_label: label.subtype, material: label.material, name: label.name })
    .filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('; ') || 'nothing readable';
  const text = await generate({
    image: photo,
    schema: COMBINE_SCHEMA,
    effort: 'low',
    prompt: `We are trying to find the exact online product photo of a clothing item. Searching by its care label alone found nothing `
      + `(the item is probably older or discontinued). From the label we know: ${known}.\n`
      + `This photo shows the garment itself. Combine both sources. From the photo take: garment type, exact color(s), cut, `
      + `and every distinctive detail (visible logo or brand text, print, pattern, hood, fur, zips, pockets, quilting, collar). `
      + `If you recognise the product line or model name, give it in model_name.\n`
      + `Write 2-3 short English Google Images queries (4-8 words each) that would find this exact product, from most specific to broader, `
      + `e.g. "LC Waikiki black hooded puffer jacket fur hood", "LC Waikiki 2019 men quilted puffer coat black". `
      + `Use the brand and article code from the label where they help; do not invent codes. `
      + `Also give category, subtype (English, e.g. "puffer jacket"), colors, and a short item name in ${L}.\n`
      + `Reply as JSON: {"queries": [..], "category": .., "subtype": .., "colors": [..], "name": .., "model_name": ..}`,
  });
  const r = extractJson(text);
  const queries = (Array.isArray(r.queries) ? r.queries : []).map(s => String(s).replace(/\s+/g, ' ').trim().slice(0, 120)).filter(Boolean).slice(0, 3);
  return {
    queries,
    category: CATEGORIES.includes(r.category) ? r.category : null,
    subtype: r.subtype ? String(r.subtype).slice(0, 40) : null,
    colors: (Array.isArray(r.colors) ? r.colors : []).filter(c => COLORS.includes(c)).slice(0, 3),
    name: r.name ? String(r.name).slice(0, 80) : null,
    model_name: r.model_name ? String(r.model_name).slice(0, 80) : null,
  };
}

// ზუსტი დამთხვევის შემოწმება: მომხმარებლის ფოტო (პირველი სურათი) vs ნაპოვნი ფოტოები.
// აბრუნებს { same: [...], packshot: [...] }: same — ზუსტად იგივე მოდელი (არა მსგავსი), packshot — მათგან ნივთი მარტოა.
const SAME_SCHEMA = { type: 'object', additionalProperties: false, required: ['results'],
  properties: { results: { type: 'array', items: { type: 'object', additionalProperties: false,
    required: ['i', 'differences', 'same', 'alone'],
    properties: { i: { type: 'integer' }, differences: { type: 'string' }, same: { type: 'boolean' }, alone: { type: 'boolean' } } } } } };

export async function matchSameProduct({ photo, images, brand, subtype, think = null, trace = [] }) {
  const text = await generate({
    images: [photo, ...images],
    schema: SAME_SCHEMA,
    effort: 'medium',
    think, trace, tryMs: 45000, // 13 ფოტოს შედარებას დატვირთულ საათებში 30 წამი არ ჰყოფნიდა
    model: aiProvider() === 'gemini' ? GEMINI_FALLBACK : null, // უფრო ძლიერი მოდელი: დეტალების შედარება რთულია
    prompt: `The FIRST image is the owner's own photo of their garment${subtype ? ` (${subtype})` : ''}${brand ? `, brand ${brand}` : ''}. `
      + `The other ${images.length} images (numbered 0 to ${images.length - 1}, in order after the first) are web search results. `
      + `For EACH result decide if it is exactly the same product model as the owner's garment, not just a similar one. `
      + `First write in "differences" every visible difference: color shade, length (cropped/hip/thigh), men's vs women's vs kids' cut, `
      + `number/shape/position of pockets and flaps, zip vs buttons, placket, collar, hood and fur trim, quilting pattern, logo/patch, cuffs, hem. `
      + `Set "same" true ONLY if there is no real difference in design (lighting, angle, wrinkles, being worn or not do not count). `
      + `If the result is too small or unclear to compare the details, "same" is false. Set "alone" true if the garment is shown without a person on a plain background. `
      + `Reply as JSON {"results": [{"i": 0, "differences": "...", "same": false, "alone": true}, ...]} with one entry per result.`,
  });
  const r = extractJson(text);
  const list = (Array.isArray(r.results) ? r.results : []).filter(x => Number.isInteger(x.i) && x.i >= 0 && x.i < images.length);
  const same = [...new Set(list.filter(x => x.same === true).map(x => x.i))];
  return { same, packshot: [...new Set(list.filter(x => x.same === true && x.alone === true).map(x => x.i))], list };
}
