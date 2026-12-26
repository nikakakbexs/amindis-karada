// მეორე ვიდეოს დროის ბადე („მეგობრებთან“): იგივე წესი, რაც timeline.js-ში. 1 დარტყმა = 17 კადრი 30-იანში
export const FPS = 30, BEAT = 17;
const PLAN = [['invite', 7], ['stroll', 4], ['feast', 8], ['exit', 6], ['regret', 6], ['ask', 6], ['forecast', 6], ['tap', 3], ['advice', 8], ['ready', 4], ['evening', 11], ['end', 12]]; // [კადრი, რამდენი დარტყმა]
export const START = {}; let sum = 0; for (const [name, n] of PLAN) { START[name] = sum; sum += n; }
export const BEATS = sum, LEN = sum * BEAT;
// მთავარი წამები თითო კადრში (30-იანი კადრი კადრის დასაწყისიდან)
export const MSG = [5, 38], LOOK = 66, NO = 84; // მეგობრების მესიჯი და პასუხი, მოსაცმელს შეხედავს, უარს ამბობს
export const DAY_END = 118, GUST = 40, COLD = 51, THINK = 34; // დრო გარბის ამ კადრამდე; ქარი; აცივდა; ოცნებობს მოსაცმელზე
export const ICON = 34, OPEN = 85, HOUR = 43, CARD = 85, WEAR = 17, PALS = 68, PAL2 = 102, SAID = 136; // ხატულა, დაჭერა, საღამოს საათი, რჩევა, მოსაცმელი ეცმევა, მეგობრები ეკითხებიან (ერთი, მერე მეორე), კაცუნა პასუხობს
