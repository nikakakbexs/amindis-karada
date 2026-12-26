// მესამე ვიდეოს დროის ბადე („დეითი“): იგივე წესი, რაც timeline.js-ში. 1 დარტყმა = 17 კადრი 30-იანში
export const FPS = 30, BEAT = 17;
const PLAN = [['text', 5], ['her', 5], ['pick', 4], ['movie', 7], ['exit', 8], ['brave', 5], ['regret', 6], ['ask', 6], ['forecast', 6], ['where', 4], ['tap', 3], ['advice', 10], ['ready', 4], ['evening', 12], ['end', 12]]; // [კადრი, რამდენი დარტყმა]
export const START = {}; let sum = 0; for (const [name, n] of PLAN) { START[name] = sum; sum += n; }
export const BEATS = sum, LEN = sum * BEAT;
// მთავარი წამები თითო კადრში (30-იანი კადრი კადრის დასაწყისიდან)
export const SENT = 36, READ = 5, REPLY = 50; // ბიჭი აგზავნის, გოგო იღებს და პასუხობს
export const TOUCH = 40, DAY_END = 104; // ხელები პოპკორნში ერთმანეთს ეხება; ამ კადრამდე დრო გარბის
export const GUST = 40, COLD = 50, OFFER = 74, GIVE = 91, FLY = 11; // ქარი; გოგოს აცივდა; „ჩემი ჩაიცვი“; მოსაცმელი მიფრინავს
export const ASKS = 7, LIES = 41; // „შენ არ გცივა?“, „მ-მე? ა-არა!“
export const CHOOSE = 34, LEND = 122; // თითი „პაემანს“ აჭერს; რჩევა: „მოსაცმელს თუ ათხოვებ…“
export const GIVE2 = 74, ASKS2 = 119, SAID = 153; // მეორე დეითი: აძლევს, ეკითხება, პასუხობს
export { ICON, OPEN, HOUR, CARD, WEAR, THINK } from './timeline2.js'; // ეს კადრები მეორე ვიდეოსია
