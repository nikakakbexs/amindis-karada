// ორი გადასმა ტელეფონზე: გვერდი ჯერ თითს მიჰყვება, მერე თავისით სრიალებს. f: დრო (30-იანი კადრები). ერთი და იგივე ფორმულა სჭირდება გადაღებასაც და თითსაც.
const DRAG = 207, GLIDE = 159, N = 7, AT = [3, 18]; // CSS პიქსელები, კადრები
const one = t => (t <= 0 ? 0 : t < N ? DRAG * (t / N) ** 2 : DRAG + GLIDE * (1 - Math.exp(-(t - N) * 2 * DRAG / N / GLIDE)));
export const FULL = 2 * (DRAG + GLIDE);
export const scrolled = f => one(f - AT[0]) + one(f - AT[1]);
// თითი: k = რამდენად ახლოსაა ეკრანთან (0..1), y = რამდენი CSS პიქსელით აწეულია
export function touch(f) {
  const t = f - (f < AT[1] - 4 ? AT[0] : AT[1]);
  return { k: t < 0 ? Math.max(0, 1 + t / 3) : t < N ? 1 : Math.max(0, 1 - (t - N) / 3), y: t < 0 ? 0 : t < N ? DRAG * (t / N) ** 2 : f < AT[1] - 4 ? DRAG * Math.max(0, 1 - (t - N) / 5) ** 2 : DRAG };
}
