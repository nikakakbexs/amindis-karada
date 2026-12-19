# ამინდის გარდერობი

საიტი, რომელიც ამინდის პროგნოზის მიხედვით გირჩევს, რა ჩაიცვა **შენივე გარდერობიდან**.

## რა შეუძლია (პირველი ვერსია)
- რეგისტრაცია / შესვლა, საკუთარი გარდერობის ნახვა, რედაქტირება და წაშლა.
- ტანსაცმლის დამატება ორი გზით: **იარლიყის ფოტო** (AI კითხულობს ბრენდს და პოულობს ნივთს ინტერნეტში) ან **ჩვეულებრივი ფოტო**.
- ამინდი შემდეგი 24 საათისთვის, ბრაუზერის ლოკაციით (MET Norway / api.met.no, უფასო, კომერციულადაც; წყარო საიტზე წერია). ლოკაციის უარზე: ქალაქის არჩევა.
- იარლიყით დამატებისას იარლიყის ფოტო არ ინახება: საიტი ეძებს ნივთის ფოტოს ინტერნეტში (Serper.dev / Google Images) და მომხმარებელი ირჩევს ზუსტად თავისას.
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

## ინტერნეტში განთავსება (Vercel)
1. Vercel-ში: **Add New → Project** → აირჩიე ეს GitHub რეპოზიტორია → **Deploy**.
2. პროექტში: **Storage → Create Database → Neon (Postgres)** → Free → Connect. Vercel თვითონ დაამატებს `DATABASE_URL`-ს.
3. **Settings → Environment Variables**: დაამატე `GEMINI_API_KEY`, `SERPER_API_KEY` (ნივთის ფოტოს ძებნა, serper.dev) და სურვილისამებრ `AI_PROVIDER=gemini`.
4. **Deployments → Redeploy**.

## ინტერნეტში განთავსება (Cloudflare Workers)
`wrangler.toml` + `worker.js`. საიტის ფაილები (`public/`) Cloudflare-ის Static Assets-ითაა, API worker-ით, ფოტოები R2-ში (`PHOTOS`).
საიტი: https://gardari.gardari.workers.dev. ძველი Vercel-ის მისამართი მხოლოდ აქ გადამისამართებს (`vercel.json`, redirects). `main`-ზე ყოველი push Cloudflare-ზე თავისით იტვირთება (Workers Builds).
1. `npx wrangler@4 r2 bucket create gardari-photos`
2. საიდუმლოები: `npx wrangler@4 secret put DATABASE_URL` (იგივე Neon), `GEMINI_API_KEY`, `SERPER_API_KEY`, `PROXY_SECRET`, `ADMIN_TOKEN`
3. `npx wrangler@4 deploy`
4. ძველი ფოტოები ბაზიდან R2-ში: `POST /api/admin/move-files` (თავსართი `x-admin-token`), რამდენჯერმე, სანამ `moved` 0 არ გახდება.

ბაზის გარეშე (კომპიუტერზე) ავტომატურად გამოიყენება ჩაშენებული Postgres ფაილში `./data/pg`.

სხვა პარამეტრები: `DATABASE_URL` (Postgres, მაგ. Neon), `PORT` (ნაგულისხმევი 3000), `DATA_DIR` (ლოკალური ბაზა, ნაგულისხმევი `./data`),
`SECURE_COOKIE=1` (https-ზე), `CLAUDE_MODEL`, `GEMINI_MODEL` (ნაგულისხმევი `gemini-flash-lite-latest`).

## აგებულება
- `handler.js`: API (`/api/...`), ცალკეა ინტერფეისისგან, რომ მომავალში მობილურმა აპმაც გამოიყენოს (`Authorization: Bearer <token>`).
- `server.js`: ჩვეულებრივი სერვერი (კომპიუტერზე); `api/index.js` + `vercel.json`: Vercel-ისთვის; `worker.js` + `wrangler.toml`: Cloudflare-ისთვის.
- `db.js`: PostgreSQL ბაზა (Neon ან ჩაშენებული PGlite) და პაროლების დაშიფვრა.
- `store.js`: ფოტოები და ხატულები: Cloudflare-ზე R2, სხვაგან ბაზაში.
- `public/pix/`: ფოტოს დამუშავება ბრაუზერში (შემცირება, ამოჭრა, პიქსელური ხატულა შაბლონზე). სერვერზე პიქსელებთან მუშაობა აღარ ხდება.
- `weather.js`: ამინდის პროგნოზი (24 საათი, MET Norway, ქეში ბაზაში), მზის ამოსვლა/ჩასვლა.
- `images.js`: ნივთის ფოტოს ძებნა და უსაფრთხო ჩამოტვირთვა.
- `ai.js`: ტანსაცმლის ამოცნობა და ჩაცმულობის შერჩევა (Gemini ან Claude) + სათადარიგო წესები.
- `public/`: საიტის გვერდები, სტილი და ენები.
