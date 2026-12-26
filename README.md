# ამინდის გარდერობი

საიტი, რომელიც ამინდის პროგნოზის მიხედვით გირჩევს, რა ჩაიცვა **შენივე გარდერობიდან**.

## რა შეუძლია (პირველი ვერსია)
- რეგისტრაცია / შესვლა, საკუთარი გარდერობის ნახვა, რედაქტირება და წაშლა.
- Google-ით შესვლა (`google.js`, `/api/auth/google`): ღილაკი ჩანს, როცა `GOOGLE_CLIENT_ID` და `GOOGLE_CLIENT_SECRET` ჩაწერილია. ახალი დომენი Google-ის კონსოლშიც უნდა დაემატოს (redirect URI). თუ ელფოსტა უკვე პაროლითაა დარეგისტრირებული, გვერდი `#/link` ანგარიშებს აერთებს.
- პერსონაჟი: ქალი ან კაცი (`users.figure`), ირჩევა რეგისტრაციაზე, იცვლება სცენის კუთხის ღილაკით. ნახატები: `tools/draw-man.py`, `tools/draw-woman.py`; ტანსაცმელი ქალს `public/pxman.js`-ის `fitWoman`-ით ერგება.
- ტუტორიალი ახალი მომხმარებლისთვის (`public/tour.js`): კაცუნას გაცნობა სატესტო მაისურის ატვირთვა და სატესტო ლუქის შერჩევა ამინდით (`public/tour-sample.js`); გამოტოვება შეიძლება, თავიდან ნახვა „?“ ღილაკით. AI-ს არ იყენებს.
- წესებისა და პირადი მონაცემების გვერდი (`#/rules`, ტექსტი `public/rules.js`) და ანგარიშის წაშლა პაროლით, Google-ის მომხმარებლისთვის ელფოსტით (`#/account`, `POST /api/account/delete`). თუ მონაცემს ახალი სერვისი იღებს, წესების ტექსტიც უნდა შეიცვალოს.
- ტანსაცმლის დამატება ორი გზით: **იარლიყის ფოტო** (AI კითხულობს ბრენდს და პოულობს ნივთს ინტერნეტში) ან **ჩვეულებრივი ფოტო**.
- ამინდი შემდეგი 24 საათისთვის, ბრაუზერის ლოკაციით (MET Norway / api.met.no, უფასო, კომერციულადაც; წყარო საიტზე წერია). ლოკაციის უარზე: ქალაქის არჩევა.
- იარლიყით დამატებისას იარლიყის ფოტო არ ინახება: საიტი ეძებს ნივთის ფოტოს ინტერნეტში (Google Images: Bright Data ან Serper.dev) და მომხმარებელი ირჩევს ზუსტად თავისას.
- AI სტილისტი არჩევს 1-3 კომპლექტს ამინდის, ფერების შეხამებისა და სტილის მიხედვით. AI-ს გასაღების გარეშე მუშაობს მარტივი წესებით.
- ინტერფეისი ქართულად; ახალი ენისთვის საკმარისია `public/i18n/en.json`-ის დამატება.

## გაშვება
საჭიროა Node.js 22.13 ან უფრო ახალი.

```bash
npm install
cp .env.example .env     # შემდეგ .env-ში ჩასვი გასაღები
npm start
```
AI-სთვის საჭიროა ერთ-ერთი გასაღები:
- **Google Gemini** (უფასო ლიმიტით): https://aistudio.google.com/apikey → `GEMINI_API_KEY`
- **Claude** (ფასიანი): https://console.anthropic.com → `ANTHROPIC_API_KEY`

თუ ორივე გაქვს, `AI_PROVIDER=gemini` ან `claude` ირჩევს რომელი გამოიყენოს. გასაღების გარეშეც მუშაობს, AI-ს გარეშე.
შემდეგ გახსენი http://localhost:3000

## ინტერნეტში განთავსება (Cloudflare Workers)
`wrangler.toml` + `worker.js`. საიტის ფაილები (`public/`) Cloudflare-ის Static Assets-ითაა, API worker-ით, ფოტოები R2-ში (`PHOTOS`), ბაზა D1-ში (`DB`).
საიტი: https://gardari.gardari.workers.dev. `main`-ზე ყოველი push Cloudflare-ზე თავისით იტვირთება (Workers Builds).
ატვირთვისას `tools/build.mjs` აერთიანებს და კუმშავს კოდს (`public/` → `dist/`); კომპიუტერზე `npm start` პირდაპირ `public/`-ს ხსნის.
1. `npx wrangler@4 r2 bucket create gardari-photos` და `npx wrangler@4 d1 create gardari --location weur` (ნომერი `wrangler.toml`-ში ჩაიწერება)
2. საიდუმლოები: `npx wrangler@4 secret put GEMINI_API_KEY`, `SERPER_API_KEY`, `BRIGHTDATA_API_KEY`, `PROXY_SECRET`
3. `npx wrangler@4 deploy`

ბაზა Cloudflare D1-ია (SQLite), ცხრილები `schema.js`-შია და თავისით იქმნება. კომპიუტერზე იგივე კოდი ჩვეულებრივ ფაილს იყენებს: `./data/gardari.db`.

სხვა პარამეტრები: `PORT` (ნაგულისხმევი 3000), `DATA_DIR` (ლოკალური ბაზა, ნაგულისხმევი `./data`),
`SECURE_COOKIE=1` (https-ზე), `CLAUDE_MODEL`, `GEMINI_MODEL` (ნაგულისხმევი `gemini-flash-lite-latest`).

## სარეკლამო ვიდეო
`node tools/promo/build.mjs` (სჭირდება ffmpeg და Playwright, დაახლოებით 5 წუთი) საიტის ნამდვილი ნახატებიდან აწყობს 40-წამიან ვერტიკალურ ვიდეოს (1080x1920, წამში 60 კადრი):
`tools/promo/out/gardari.mp4`. დროის ბადე (რა როდის ხდება) `timeline.js`-შია და საერთოა სურათისა და ხმისთვის; სცენარი `film.js`, მუსიკა და ხმები `sound.mjs`, საკრავები `synth.mjs`.
საიტის მისამართი ბოლო კადრის ღილაკზე: `film.js`, `SITE`. ცალკე კადრების ნახვა: `node tools/promo/render.mjs 0,120,204 sheet.png`; მხოლოდ ერთი სცენის თავიდან გადაღება: `render.mjs --only=dress`, მერე `build.mjs --encode`.

მეორე ვიდეო („მეგობრებთან“, 46 წამი): `node tools/promo/build.mjs --film=2`, შედეგი `tools/promo/out2/gardari-2.mp4`. სცენარი `film2.js`, დროის ბადე `timeline2.js`, ხმა `sound2.mjs`, ადგილები `street.js` და `tavern.js`; `render.mjs`-საც იგივე `--film=2` ემატება. საკრავების საერთო ნაწილი: `band.mjs`.

მესამე ვიდეო („დეითი“, 55 წამი): `node tools/promo/build.mjs --film=3`, შედეგი `tools/promo/out3/gardari-3.mp4`. სცენარი `film3.js`, დროის ბადე `timeline3.js`, ხმა `sound3.mjs` (საკრავები `soul.mjs`), კინოდარბაზი `cinema.js`; ქუჩა და საერთო კადრები მეორე ვიდეოდანაა, საერთო ეფექტები `shots.mjs`-ში.

## აგებულება
- `handler.js`: API (`/api/...`), ცალკეა ინტერფეისისგან, რომ მომავალში მობილურმა აპმაც გამოიყენოს (`Authorization: Bearer <token>`).
- `server.js`: ჩვეულებრივი სერვერი (კომპიუტერზე); `worker.js` + `wrangler.toml`: Cloudflare-ისთვის.
- `db.js`, `schema.js`: ბაზა (Cloudflare D1, კომპიუტერზე SQLite ფაილი) და პაროლების დაშიფვრა.
- `store.js`: ფოტოები და ხატულები: Cloudflare-ზე R2, სხვაგან ბაზაში.
- `public/pix/`: ფოტოს დამუშავება ბრაუზერში (შემცირება, ამოჭრა, პიქსელური ხატულა შაბლონზე). სერვერზე პიქსელებთან მუშაობა აღარ ხდება.
- `public/landscape.js`, `public/landscape-art.js`: ცოცხალი ფონი კაცუნას უკან (პიქსელ-არტი): ყველა ამინდი, ყინვა, სიცხე, ქარი, დღე-ღამე, სეზონი. `-art` უძრავ ნახატს ხატავს, `landscape.js` ამოძრავებს.
- `weather.js`: ამინდის პროგნოზი (24 საათი, MET Norway, ქეში ბაზაში), მზის ამოსვლა/ჩასვლა.
- `search.js`: საძიებო სერვისები (Bright Data, Serper), თვიური მრიცხველი და ერთიდან მეორეზე გადასვლა.
- `images.js`: ნივთის ფოტოს ძებნა და უსაფრთხო ჩამოტვირთვა.
- `ai.js`: ტანსაცმლის ამოცნობა და ჩაცმულობის შერჩევა (Gemini ან Claude) + სათადარიგო წესები.
- `public/`: საიტის გვერდები, სტილი და ენები.
