// ვიდეოს დროის ბადე: ერთი და იგივე აქვს სურათს (film.js) და ხმას (sound.mjs). 1 დარტყმა = 17 კადრი 30-იანში (106 დარტყმა წუთში)
export const FPS = 30, BEAT = 17;
const PLAN = [['wake', 4], ['cold', 4], ['dress', 6], ['walk', 4], ['noon', 6], ['regret', 6], ['run', 2], ['ask', 6], ['weather', 4], ['clothes', 4], ['tap', 3], ['ready', 5], ['days', 8], ['end', 12]]; // [კადრი, რამდენი დარტყმა]
export const START = {}; let sum = 0; for (const [name, n] of PLAN) { START[name] = sum; sum += n; } // საწყისი დარტყმა
export const BEATS = sum, LEN = sum * BEAT;
// მთავარი წამები თითო კადრში (30-იანი კადრი კადრის დასაწყისიდან)
export const DRESS = [17, 26.5, 34, 51, 60.5, 68]; // რა დროს ეცმევა: ჯინსი, სვიტერი, ჩექმა, ქურთუკი, ქუდი, შარფი
export const SUN_AT = 51, ICON_AT = 34, OPEN_AT = 85, TICKS = [34, 38.5, 43.5, 51], TAP_AT = 34, HIT_AT = 34, LOGO_AT = 68, CTA_AT = 68; // CTA_AT: ღილაკი ბოლო კადრზე, ლოგოდან ამდენ კადრში
