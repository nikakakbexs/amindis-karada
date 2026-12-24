// კადრების რიგი: SHOTS = [[პირველი კადრი, ფუნქცია], ...] -> frame(G, F) ხატავს F კადრს G ტილოზე (F ნახევრებითაც მოდის).
// კადრები რიგრიგობით უნდა მოდიოდეს; გამოტოვებულზე მხოლოდ დრო გადის
import { W, H } from './cam.js';
export function player(SHOTS) {
  const made = new Map(), pos = {};
  return async (G, F) => {
    const n = SHOTS.findLastIndex(s => F >= s[0]), f = F - SHOTS[n][0], i = Math.round(f * 2);
    if (!made.has(n) || pos[n] > i + 1) { made.clear(); made.set(n, await SHOTS[n][1]()); pos[n] = 0; }
    const s = made.get(n); while (pos[n] <= i) { s.step(pos[n]); pos[n]++; }
    G.setTransform(1, 0, 0, 1, 0, 0); G.globalAlpha = 1; G.globalCompositeOperation = 'source-over'; G.imageSmoothingEnabled = false; G.fillStyle = '#000'; G.fillRect(0, 0, W, H); s.draw(G, f, F);
  };
}
