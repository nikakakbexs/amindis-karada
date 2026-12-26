// მეორე და მესამე ვიდეოს საერთო ეფექტები: ერთნაირ კადრებს ერთნაირი ხმა აქვს (sound2.mjs, sound3.mjs).
// S: ეფექტების არხი, ES: მისი „დარბაზი“, fr(კადრი, f): წამი, bt(დარტყმა): წამი
import { rnd, noise, sine, kalimba, bell, block, thump, pop, whoosh, cloth, step, breath, spark, tick, gust, teeth } from './synth.mjs';
import { THINK, ICON, OPEN, HOUR, CARD, WEAR } from './timeline2.js';
import { LOGO_AT, CTA_AT, TAP_AT, BEAT } from './timeline.js';

export function shots({ S, ES, fr, bt }) {
  const wets = k => ({ send: [ES, k] });
  const words = (shot, list, vol = 0.1) => list.forEach((f, i) => pop(S, fr(shot, f), { n: ['A4', 'C5', 'D5', 'E5'][i % 4], vol })), whipS = (shot, f = 0) => whoosh(S, fr(shot, f - 5), 0.32, { f: [600, 3000], vol: 0.24, pan: -0.5, to: 0.5, peak: 0.45 });
  const buzz = t => { for (const d of [0, 0.16]) noise(S, t + d, 0.1, { f: [190, 180], q: 6, vol: 0.3, amp: q => 0.5 + 0.5 * Math.sin(q * 900) }); }, laughs = (t, p, hi = 1) => [0, 0.13, 0.26, 0.38].forEach((d, i) => sine(S, 300 * hi * (1 - i * 0.05), t + d, 0.07, { slide: -3, fm: 1.4, vol: 0.05 * (1 - i * 0.14), a: 0.012, d: 0.05, s: 0.3, r: 0.03, pan: p, ...wets(0.2) }));
  const door = shot => { noise(S, fr(shot, 1), 0.3, { f: [380, 800], q: 5, vol: 0.12, pan: -0.5, amp: t => Math.sin(Math.PI * Math.min(1, t / 0.3)) * (0.5 + 0.5 * Math.sin(t * 190)) }); bell(S, 'E6', fr(shot, 3), { vol: 0.06, len: 0.8, pan: -0.5, ...wets(0.5) }); bell(S, 'G6', fr(shot, 6), { vol: 0.05, len: 0.8, pan: -0.5, ...wets(0.5) }); [10, 19.5, 29, 38].forEach((f, i) => step(S, fr(shot, f), { vol: 0.2 + i * 0.045, pan: -0.4 + i * 0.12 })); [25, 35, 45].forEach((f, i) => step(S, fr(shot, f), { vol: 0.12, pan: i % 2 ? 0.5 : -0.5 })); };
  return { words, whipS, buzz, laughs, door,
    regret() { // ახლოდან
      gust(S, fr('regret', 0), bt(6), 0.075, 480); teeth(S, fr('regret', 0), fr('regret', THINK - 2), 0.12); teeth(S, fr('regret', 62), fr('regret', 82), 0.08); words('regret', [8, 12, 17]); pop(S, fr('regret', THINK), { n: 'C5', vol: 0.15 }); pop(S, fr('regret', THINK + 4), { n: 'G5', vol: 0.13 }); spark(S, fr('regret', THINK + 5), 0.8, [ES, 0.6]); for (let f = 58; f < 82; f += 5.4) cloth(S, fr('regret', f), 0.1, f % 2 ? 0.2 : -0.2); pop(S, fr('regret', 84), { n: 'E5', vol: 0.2 }); noise(S, fr('regret', 84), 0.12, { f: [3000, 900], q: 0.8, vol: 0.2, amp: t => Math.exp(-t * 40) }); breath(S, fr('regret', 87), 0.55, { vol: 0.24 });
    },
    ask() { // ტელეფონი და ხატულა
      whipS('ask'); words('ask', [1, 5, 35, 38]); block(S, 'E5', fr('ask', 9), { vol: 0.12 }); bell(S, 'E6', fr('ask', 11), { vol: 0.07, len: 0.6, ...wets(0.4) }); step(S, fr('ask', 19), { vol: 0.2, kind: 'room' }); cloth(S, fr('ask', 23), 0.14); whoosh(S, fr('ask', ICON - 3), 0.24, { f: [500, 2400], vol: 0.16, to: 0.4 }); spark(S, fr('ask', ICON), 1.3, [ES, 0.6]); tick(S, fr('ask', OPEN), { vol: 0.24, hi: false }); thump(S, fr('ask', OPEN), 0.2); bell(S, 'C6', fr('ask', OPEN + 1), { vol: 0.08, len: 0.8, ...wets(0.5) }); whoosh(S, fr('ask', 90), 0.42, { f: [400, 2600], vol: 0.2, peak: 0.85 });
    },
    forecast() { // ამინდი
      whoosh(S, fr('forecast', -1), 0.3, { f: [400, 1800], vol: 0.14, peak: 0.3 }); words('forecast', [8, 12, HOUR, HOUR + 3, HOUR + 7]); pop(S, fr('forecast', 14), { n: 'G5', vol: 0.13 }); tick(S, fr('forecast', HOUR), { vol: 0.22, hi: false }); thump(S, fr('forecast', HOUR), 0.16); ['E6', 'B5', 'G5'].forEach((n, i) => bell(S, n, fr('forecast', HOUR + i * 3), { vol: 0.085, len: 1, ...wets(0.6) })); gust(S, fr('forecast', HOUR + 4), 0.9, 0.07, 620);
    },
    tap() { // დაჭერა სიჩუმეში
      pop(S, fr('tap', 6), { vol: 0.1 }); pop(S, fr('tap', 10), { n: 'D5', vol: 0.1 }); thump(S, fr('tap', TAP_AT), 0.4); tick(S, fr('tap', TAP_AT), { vol: 0.3, hi: false }); noise(S, fr('tap', TAP_AT), 0.02, { f: [3600, 2500], q: 1, vol: 0.22, amp: t => Math.exp(-t * 170) }); bell(S, 'G5', fr('tap', TAP_AT + 1), { vol: 0.12, len: 1.2, ...wets(0.6) }); bell(S, 'D6', fr('tap', TAP_AT + 3), { vol: 0.09, len: 1.3, ...wets(0.6) }); whoosh(S, fr('tap', TAP_AT + 6), 0.4, { f: [500, 2400], vol: 0.12, peak: 0.95 });
    },
    advice() { // პიქსელები ცვივა, მერე ბარათი და ✓
      { const penta = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6', 'A6', 'C7']; for (let i = 0; i < 74; i++) { const k = i / 74; kalimba(S, penta[Math.min(10, Math.floor(k * 7 + rnd() * 4))], fr('advice', 3 + 42 * k ** 0.8), { vol: 0.022 + 0.036 * k, len: 0.18, pan: rnd() * 1.5 - 0.75, ...wets(0.2) }); } } words('advice', [4, 8, CARD, CARD + 5]); thump(S, fr('advice', 51), 0.26); spark(S, fr('advice', 51), 1.3, [ES, 0.6]); whoosh(S, fr('advice', 60), 0.6, { f: [500, 1500], vol: 0.12 }); pop(S, fr('advice', CARD), { n: 'G5', vol: 0.17 }); bell(S, 'G6', fr('advice', CARD), { vol: 0.09, len: 0.9, ...wets(0.4) }); bell(S, 'C7', fr('advice', CARD + 3), { vol: 0.07, len: 0.9, ...wets(0.4) }); pop(S, fr('advice', CARD + 17), { n: 'E5', vol: 0.12 });
    },
    ready(shot = 'ready', said = [WEAR, WEAR + 3, WEAR + 7]) { // მოსაცმელი მოფრინავს
      whoosh(S, fr(shot, -2), 0.28, { f: [600, 2400], vol: 0.12 }); bell(S, 4100, fr(shot, WEAR - 11), { vol: 0.04, len: 0.3, pan: -0.6 }); whoosh(S, fr(shot, WEAR - 11), 0.38, { f: [400, 1900], vol: 0.26, pan: -0.6, to: 0, peak: 0.85 }); cloth(S, fr(shot, WEAR), 0.36); thump(S, fr(shot, WEAR), 0.3); spark(S, fr(shot, WEAR + 1), 1.5, [ES, 0.6]); words(shot, said); step(S, fr(shot, WEAR + 21), { vol: 0.28, kind: 'room' }); bell(S, 'C7', fr(shot, WEAR + 31), { vol: 0.05, len: 0.7, ...wets(0.5) });
    },
    logo() { // ლოგო: ფანჯარა პატარავდება, სტუმრები, წარწერა და ღილაკი
      whoosh(S, fr('end', 34), 1.1, { f: [2400, 320], vol: 0.26, peak: 0.45 }); thump(S, fr('end', LOGO_AT), 0.2); spark(S, fr('end', LOGO_AT + 1), 1.2, [ES, 0.6]);
      [[14, -0.6, 'C5'], [18, 0.6, 'D5']].forEach(([d, p, n]) => { whoosh(S, fr('end', LOGO_AT + d), 0.22, { f: [700, 2000], vol: 0.1, pan: p }); pop(S, fr('end', LOGO_AT + d + 2), { n, vol: 0.1, pan: p }); thump(S, fr('end', LOGO_AT + d + 9), 0.18); }); pop(S, fr('end', LOGO_AT + 28), { n: 'E5', vol: 0.09 }); [15, 18, 20, 30, 33, 37].forEach((d, i) => tick(S, fr('end', LOGO_AT + d), { vol: 0.05, hi: i % 2 === 0 }));
      { const cta = LOGO_AT + CTA_AT; pop(S, fr('end', cta), { n: 'G5', vol: 0.16 }); thump(S, fr('end', cta + 3), 0.2); spark(S, fr('end', cta + 14), 0.7, [ES, 0.6]); [2, 3].forEach(b => pop(S, fr('end', cta + b * BEAT), { n: 'C6', vol: 0.05 })); }
    },
  };
}
