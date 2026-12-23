// ბაზის ცხრილები (SQLite: Cloudflare D1 ან კომპიუტერზე ფაილი). დრო ყველგან მილიწამებია (Date.now()), true/false = 1/0.
// AUTOINCREMENT: წაშლილი ნივთის ნომერი მეორედ აღარ გამოიყენება (ფოტოები R2-ში და ბრაუზერის ქეშში ნომრითაა).
const NOW = `(CAST(unixepoch('subsec') * 1000 AS INTEGER))`;

// სვეტები, რომლებიც უკვე არსებულ ცხრილებს მოგვიანებით დაემატა: [ცხრილი, სვეტი, ტიპი]
export const ADDED = [['users', 'figure', 'TEXT'], ['users', 'google_sub', 'TEXT']];
// ინდექსები დამატებულ სვეტებზე: იქმნება სვეტების დამატების შემდეგ
export const ADDED_INDEXES = ['CREATE UNIQUE INDEX IF NOT EXISTS users_google ON users (google_sub)'];

export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,         -- '' = პაროლი არ აქვს (მხოლოდ Google-ით შედის)
    lang TEXT NOT NULL DEFAULT 'ka',
    tutorial INTEGER NOT NULL DEFAULT 0, -- 1 = ტუტორიალი ჯერ არ გაუვლია (ახალი ანგარიში)
    created_at INTEGER NOT NULL DEFAULT ${NOW},
    figure TEXT,                         -- პერსონაჟი: 'man', 'woman' ან NULL (ჯერ არ აურჩევია)
    google_sub TEXT)`,                   // Google-ის ანგარიშის ნომერი ან NULL
  `CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL DEFAULT ${NOW})`,
  `CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source TEXT NOT NULL,              -- 'label' (იარლიყი), 'photo' (ფოტო) ან 'tutorial' (ტუტორიალის სატესტო მაისური)
    name TEXT NOT NULL,
    brand TEXT,
    category TEXT NOT NULL,            -- top, bottom, outer, dress, shoes, accessory
    subtype TEXT,
    colors TEXT NOT NULL DEFAULT '[]',
    material TEXT,
    warmth INTEGER NOT NULL DEFAULT 3, -- 1 (ძალიან თხელი) .. 5 (ძალიან თბილი)
    waterproof INTEGER NOT NULL DEFAULT 0,
    style TEXT,                        -- casual, smart, sport, formal
    product_url TEXT,
    laundry_at INTEGER,                -- „სარეცხშია“: როდიდან (შერჩევაში არ მონაწილეობს)
    created_at INTEGER NOT NULL DEFAULT ${NOW})`,
  `CREATE INDEX IF NOT EXISTS items_user ON items (user_id)`,
  // data: base64, ან '' = ფაილი R2-შია (store.js)
  `CREATE TABLE IF NOT EXISTS item_images (
    item_id INTEGER PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
    media_type TEXT NOT NULL,
    data TEXT NOT NULL)`,
  // ნივთის 2D ნახატი (SVG), AI-ით დახატული ფოტოდან
  `CREATE TABLE IF NOT EXISTS item_drawings (
    item_id INTEGER PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
    svg TEXT NOT NULL,
    body INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL DEFAULT ${NOW})`,
  // ნივთის პიქსელური ხატულა (PNG). texts: წარწერები და ლოგოები (JSON, ადგილი ხატულის 0..1 ნაწილებში)
  `CREATE TABLE IF NOT EXISTS item_icons (
    item_id INTEGER PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
    data TEXT NOT NULL,
    ver INTEGER NOT NULL DEFAULT 1,
    texts TEXT,
    created_at INTEGER NOT NULL DEFAULT ${NOW})`,
  // დროებითი ფოტო Google Lens-ით ძიებისთვის (მხოლოდ R2-ის გარეშე; 1 საათში იშლება)
  `CREATE TABLE IF NOT EXISTS tmp_images (
    token TEXT PRIMARY KEY,
    media_type TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at INTEGER NOT NULL DEFAULT ${NOW})`,
  // მოთხოვნების მრიცხველი (ratelimit.js): ვინ, რა ტიპის და როდის. 2 დღეზე ძველი იშლება.
  `CREATE TABLE IF NOT EXISTS rate_events (
    id INTEGER PRIMARY KEY,
    bucket TEXT NOT NULL,
    key TEXT NOT NULL,
    at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS rate_events_key ON rate_events (bucket, key, at)`,
  // მთელი საიტის ჯამი საათობით: დღიური ლიმიტისთვის 24 სტრიქონი იკითხება და არა ათასობით
  `CREATE TABLE IF NOT EXISTS rate_totals (
    bucket TEXT NOT NULL,
    hour INTEGER NOT NULL,
    n INTEGER NOT NULL,
    PRIMARY KEY (bucket, hour)) WITHOUT ROWID`,
  // საძიებო სერვისის თვიური მრიცხველი (search.js): Bright Data-ს უფასო ლიმიტს რომ არ გადავაჭარბოთ
  `CREATE TABLE IF NOT EXISTS search_usage (
    provider TEXT NOT NULL,
    month TEXT NOT NULL,               -- '2026-12'
    n INTEGER NOT NULL,
    PRIMARY KEY (provider, month)) WITHOUT ROWID`,
  // ამინდის ქეში (weather.js): MET Norway-ს პასუხი თითო ადგილზე, expires-მდე
  `CREATE TABLE IF NOT EXISTS weather_cache (
    key TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    last_modified TEXT,
    expires INTEGER NOT NULL)`,
];
